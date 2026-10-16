package com.neuroheal.service;

import com.neuroheal.dto.AiPredictionRequest;
import com.neuroheal.dto.AiPredictionResult;
import com.neuroheal.dto.HistoryResponse;
import com.neuroheal.dto.PredictionResponse;
import com.neuroheal.entity.HealthStatus;
import com.neuroheal.entity.Incident;
import com.neuroheal.entity.Node;
import com.neuroheal.entity.NodeStatus;
import com.neuroheal.entity.RecoveryEvent;
import com.neuroheal.repository.IncidentRepository;
import com.neuroheal.repository.NodeRepository;
import com.neuroheal.repository.RecoveryEventRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.hibernate.StaleObjectStateException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class SimulationService {

    private final NetworkService network;
    private final NodeRepository nodes;
    private final IncidentRepository incidents;
    private final RecoveryEventRepository recoveries;
    private final AiServiceClient ai;
    private final SimpMessagingTemplate ws;
    private final TransactionTemplate transactionTemplate;

    private final ScheduledExecutorService executor =
            Executors.newScheduledThreadPool(2);

    private final Object nodeOperationLock =
            new Object();

    private final AtomicInteger faultSequence =
            new AtomicInteger(0);

    /*
     * Select a different eligible node on successive prediction requests.
     * This prevents a high-risk node from monopolizing every prediction cycle.
     */
    private final AtomicInteger predictionCursor =
            new AtomicInteger(0);

    /*
     * Ground-truth fault injected by the virtual simulator.
     * This value is never sent to the AI model as an input.
     * It is only stored as evaluation ground truth for the incident.
     */
    private final Map<String, String> injectedFaults =
            new ConcurrentHashMap<>();

    public SimulationService(
            NetworkService network,
            NodeRepository nodes,
            IncidentRepository incidents,
            RecoveryEventRepository recoveries,
            AiServiceClient ai,
            SimpMessagingTemplate ws,
            PlatformTransactionManager transactionManager
    ) {
        this.network = network;
        this.nodes = nodes;
        this.incidents = incidents;
        this.recoveries = recoveries;
        this.ai = ai;
        this.ws = ws;
        this.transactionTemplate =
                new TransactionTemplate(
                        transactionManager
                );
    }

    @Scheduled(
            fixedDelayString =
                    "${app.simulation.telemetry-ms:2000}"
    )
    public void telemetry() {

        synchronized (nodeOperationLock) {

            try {

                network.seed();

                network.telemetryTick();

                broadcast();

            } catch (Exception error) {

                network.log(
                        "Telemetry tick failed: "
                                + (
                                error.getMessage() != null
                                        ? error.getMessage()
                                        : "unknown error"
                        ),
                        "danger"
                );
            }
        }
    }

    @Scheduled(
            fixedDelayString =
                    "${app.simulation.fault-injection-ms:18000}"
    )
    public void latentFaultInjection() {

        synchronized (nodeOperationLock) {

            try {

                network.seed();

                List<Node> candidates =
                        nodes.findAll()
                                .stream()
                                .filter(
                                        node ->
                                                node.getNodeId() != null
                                                        &&
                                                        !"N01".equalsIgnoreCase(
                                                                node.getNodeId()
                                                        )
                                                        &&
                                                        node.getStatus()
                                                                == NodeStatus.ACTIVE
                                                        &&
                                                        !Boolean.TRUE.equals(
                                                                node.getIsolated()
                                                        )
                                )
                                .filter(
                                        node ->
                                                !hasOpenIncident(
                                                        node.getNodeId()
                                                )
                                )
                                .toList();

                if (candidates.isEmpty()) {
                    return;
                }

                Node node =
                        selectFaultTarget(
                                candidates
                        );

                int sequence =
                        faultSequence
                                .getAndIncrement();

                /*
                 * The simulator cycles through distinct fault signatures.
                 * Only telemetry is changed; the actual fault label is
                 * retained separately as ground truth.
                 */
                int faultIndex =
                        Math.floorMod(
                                sequence,
                                8
                        );

                String actualFault;

                if (faultIndex == 0) {

                    actualFault =
                            injectBatteryFault(node);

                } else if (faultIndex == 1) {

                    actualFault =
                            injectCpuFault(node);

                } else if (faultIndex == 2) {

                    actualFault =
                            injectHighLatencyFault(node);

                } else if (faultIndex == 3) {

                    actualFault =
                            injectHighPacketLossFault(node);

                } else if (faultIndex == 4) {

                    actualFault =
                            injectLinkFailureFault(node);

                } else if (faultIndex == 5) {

                    actualFault =
                            injectChannelCongestionFault(node);

                } else if (faultIndex == 6) {

                    actualFault =
                            injectRadioInterferenceFault(node);

                } else {

                    actualFault =
                            injectNodeFailureFault(node);
                }

                injectedFaults.put(
                        node.getNodeId(),
                        actualFault
                );

                increaseRisk(
                        node,
                        actualFault
                );

                node.touch();

                nodes.saveAndFlush(
                        node
                );

                network.log(
                        "Fault condition injected: "
                                + actualFault
                                + " on "
                                + node.getNodeId(),
                        "warning"
                );

                broadcast();

            } catch (Exception error) {

                network.log(
                        "Fault injection failed: "
                                + (
                                error.getMessage() != null
                                        ? error.getMessage()
                                        : "unknown error"
                        ),
                        "danger"
                );

                broadcast();
            }
        }
    }

    @Scheduled(
            fixedDelayString = "${app.recovery.retry-ms:15000}",
            initialDelayString = "${app.recovery.retry-initial-ms:10000}"
    )
    public void retryFailedAiRecoveries() {
        /*
         * Recover every still-open AI-owned incident, not only incidents whose
         * healthVerification happens to equal FAILED. Older records can have a
         * null verification field or a legacy status, leaving an isolated node
         * such as N5 stuck forever. Fault ownership is decided from both the
         * predicted and simulator ground-truth fault so physical failures are
         * never auto-repaired by this retry job.
         */
        List<String> retryableIncidentIds =
                incidents.findAllByOrderByCreatedAtDesc()
                        .stream()
                        .filter(incident -> incident != null)
                        .filter(incident -> incident.getIncidentId() != null
                                && !incident.getIncidentId().isBlank())
                        .filter(incident -> !"Recovered".equalsIgnoreCase(incident.getStatus()))
                        .filter(incident ->
                                !requiresOperatorRepair(incident.getFaultType())
                                        && !requiresOperatorRepair(incident.getActualFault()))
                        .filter(incident -> {
                            Node node = incident.getNode();
                            boolean incidentFailed = "FAILED".equalsIgnoreCase(
                                    incident.getHealthVerification());
                            boolean legacyOrStuckStatus =
                                    !"AI Recovery".equalsIgnoreCase(incident.getStatus());
                            boolean nodeNotReintegrated = node != null && (
                                    node.getStatus() != NodeStatus.ACTIVE
                                            || Boolean.TRUE.equals(node.getIsolated())
                                            || node.getHealth() != HealthStatus.HEALTHY);
                            return incidentFailed || legacyOrStuckStatus || nodeNotReintegrated;
                        })
                        .map(Incident::getIncidentId)
                        .distinct()
                        .limit(10)
                        .toList();

        for (String incidentId : retryableIncidentIds) {
            safeRecover(incidentId, "AI");
        }
    }

    private Node selectFaultTarget(
            List<Node> candidates
    ) {

        return candidates.stream()
                .min(
                        Comparator.comparingDouble(
                                node ->
                                        safe(
                                                node.getRisk(),
                                                5.0
                                        )
                        )
                )
                .orElse(
                        candidates.get(0)
                );
    }

    private String injectBatteryFault(
            Node node
    ) {

        double battery =
                safe(
                        node.getBattery(),
                        75.0
                );

        node.setBattery(
                Math.max(
                        8.0,
                        battery - 30.0
                )
        );

        return "LOW_BATTERY";
    }

    private String injectCpuFault(
            Node node
    ) {

        double cpu =
                safe(
                        node.getCpu(),
                        30.0
                );

        node.setCpu(
                Math.min(
                        98.0,
                        cpu + 38.0
                )
        );

        return "HIGH_CPU";
    }

    private String injectHighLatencyFault(
            Node node
    ) {

        double throughput =
                safe(
                        node.getThroughput(),
                        75.0
                );

        node.setThroughput(
                Math.max(
                        15.0,
                        throughput - 20.0
                )
        );

        return "HIGH_LATENCY";
    }

    private String injectHighPacketLossFault(
            Node node
    ) {

        double throughput =
                safe(
                        node.getThroughput(),
                        75.0
                );

        node.setThroughput(
                Math.max(
                        10.0,
                        throughput - 30.0
                )
        );

        return "HIGH_PACKET_LOSS";
    }

    private String injectLinkFailureFault(
            Node node
    ) {

        node.setThroughput(
                5.0
        );

        return "LINK_FAILURE";
    }

    private String injectChannelCongestionFault(
            Node node
    ) {

        double cpu =
                safe(
                        node.getCpu(),
                        30.0
                );

        double throughput =
                safe(
                        node.getThroughput(),
                        75.0
                );

        node.setCpu(
                Math.min(
                        98.0,
                        cpu + 25.0
                )
        );

        node.setThroughput(
                Math.max(
                        12.0,
                        throughput - 15.0
                )
        );

        return "CHANNEL_CONGESTION";
    }

    private String injectRadioInterferenceFault(
            Node node
    ) {

        double throughput =
                safe(
                        node.getThroughput(),
                        75.0
                );

        node.setThroughput(
                Math.max(
                        10.0,
                        throughput - 30.0
                )
        );

        return "RADIO_INTERFERENCE";
    }

    private String injectNodeFailureFault(
            Node node
    ) {

        node.setBattery(
                5.0
        );

        node.setThroughput(
                5.0
        );

        node.setRisk(
                95.0
        );

        /*
         * Keep the node ACTIVE until prediction. The AI must receive the
         * fault-affected telemetry before Spring Boot changes the node
         * into FAILED/isolated state.
         */
        return "NODE_FAILURE";
    }

    private void increaseRisk(
            Node node,
            String faultType
    ) {

        double risk =
                safe(
                        node.getRisk(),
                        5.0
                );

        double increment;

        switch (faultType) {

            case "LOW_BATTERY" ->
                    increment = 30.0;

            case "HIGH_CPU" ->
                    increment = 30.0;

            case "HIGH_LATENCY" ->
                    increment = 25.0;

            case "HIGH_PACKET_LOSS" ->
                    increment = 35.0;

            case "LINK_FAILURE" ->
                    increment = 40.0;

            case "CHANNEL_CONGESTION" ->
                    increment = 30.0;

            case "RADIO_INTERFERENCE" ->
                    increment = 35.0;

            case "NODE_FAILURE" ->
                    increment = 80.0;

            default ->
                    increment = 20.0;
        }

        node.setRisk(
                Math.min(
                        99.0,
                        risk + increment
                )
        );
    }

    /*
     * Recovery ownership policy:
     * only these physical/battery faults require operator intervention.
     * NORMAL and every other software-recoverable network fault use AI
     * self-healing, regardless of contradictory model decision metadata.
     */
    private static final Set<String> OPERATOR_REPAIR_FAULTS = Set.of(
            "LOW_BATTERY",
            "BATTERY_DEGRADATION",
            "BATTERY_HARDWARE_DEGRADATION",
            "NODE_FAILURE"
    );

    private String canonicalFault(String faultType) {
        return faultType == null
                ? "NORMAL"
                : faultType.trim()
                  .toUpperCase()
                  .replaceAll("[\\s-]+", "_");
    }

    private boolean requiresOperatorRepair(String faultType) {
        return OPERATOR_REPAIR_FAULTS.contains(
                canonicalFault(faultType)
        );
    }

    private PredictionResponse responseFromIncident(Incident incident) {
        Node incidentNode = incident.getNode();

        if (incidentNode == null || incidentNode.getNodeId() == null) {
            throw new IllegalStateException(
                    "Existing incident has no associated node ID."
            );
        }

        return new PredictionResponse(
                incident.getIncidentId(),
                incidentNode.getNodeId(),
                incident.getFaultType(),
                incident.getSeverity(),
                Boolean.TRUE.equals(incident.getAiCanHeal()),
                incident.getPriority(),
                incident.getPredictionProbability(),
                incident.getStatus()
        );
    }

    public PredictionResponse predict() {

        AiPredictionRequest request;
        String nodeId;

        synchronized (nodeOperationLock) {

            network.seed();

            List<Node> candidates =
                    nodes.findAll()
                            .stream()
                            .filter(
                                    node ->
                                            node.getNodeId() != null
                                                    &&
                                                    !"N01".equalsIgnoreCase(
                                                            node.getNodeId()
                                                    )
                            )
                            .filter(
                                    node ->
                                            node.getStatus()
                                                    == NodeStatus.ACTIVE
                                                    &&
                                                    !Boolean.TRUE.equals(
                                                            node.getIsolated()
                                                    )
                            )
                            .filter(
                                    node ->
                                            !hasOpenIncident(
                                                    node.getNodeId()
                                            )
                            )
                            .toList();

            if (candidates.isEmpty()) {
                /*
                 * Do not return an old incident as if it were a fresh
                 * prediction. That made the UI appear stuck on the same node
                 * when every other node was ineligible or already recovering.
                 * The controller should translate this condition to HTTP 409.
                 */
                long registeredNodes = nodes.count();
                long activeNodes = nodes.findAll().stream()
                        .filter(node -> node.getStatus() == NodeStatus.ACTIVE)
                        .count();

                throw new IllegalStateException(
                        "No eligible node available for AI prediction. " +
                                "Registered nodes=" + registeredNodes +
                                ", active nodes=" + activeNodes +
                                ". Nodes with open incidents, isolated nodes, inactive " +
                                "nodes, and gateway N01 are excluded."
                );
            }

            /*
             * Stable sort + round-robin cursor: each request advances to the
             * next eligible database node rather than always selecting the
             * highest-risk node. Eligibility still excludes nodes with an
             * unresolved incident to prevent duplicate incident creation.
             */
            List<Node> orderedCandidates =
                    candidates.stream()
                            .sorted(
                                    Comparator.comparing(
                                            (Node candidate) -> candidate.getNodeId().toUpperCase()
                                    )
                            )
                            .toList();

            int candidateIndex =
                    Math.floorMod(
                            predictionCursor.getAndIncrement(),
                            orderedCandidates.size()
                    );

            Node node = orderedCandidates.get(candidateIndex);

            nodeId =
                    node.getNodeId();

            double battery =
                    safe(
                            node.getBattery(),
                            100.0
                    );

            double cpu =
                    safe(
                            node.getCpu(),
                            20.0
                    );

            double throughput =
                    safe(
                            node.getThroughput(),
                            75.0
                    );

            double risk =
                    safe(
                            node.getRisk(),
                            5.0
                    );

            /*
             * The current Node entity stores the core telemetry fields.
             * The remaining AI features are deterministic projections of
             * the live simulator state, not hard-coded fault labels.
             *
             * These projections keep the Java/Python contract complete
             * until richer link-level telemetry is persisted on Node.
             */
            double memory =
                    clamp(
                            18.0
                                    + cpu * 0.60
                                    + risk * 0.18,
                            0.0,
                            100.0
                    );

            double signalStrength =
                    clamp(
                            100.0
                                    - risk * 0.90
                                    - Math.max(
                                    0.0,
                                    50.0 - throughput
                            ) * 0.15,
                            5.0,
                            100.0
                    );

            double packetLoss =
                    clamp(
                            risk * 0.55
                                    + Math.max(
                                    0.0,
                                    50.0 - throughput
                            ) * 0.90,
                            0.0,
                            100.0
                    );

            double latency =
                    clamp(
                            10.0
                                    + risk * 1.60
                                    + Math.max(
                                    0.0,
                                    60.0 - throughput
                            ) * 2.20,
                            1.0,
                            500.0
                    );

            double queueSize =
                    clamp(
                            cpu * 0.50
                                    + Math.max(
                                    0.0,
                                    55.0 - throughput
                            ) * 0.75,
                            0.0,
                            100.0
                    );

            double trafficLoad =
                    clamp(
                            25.0
                                    + cpu * 0.40
                                    + Math.max(
                                    0.0,
                                    100.0 - throughput
                            ) * 0.30,
                            0.0,
                            100.0
                    );

            double linkQuality =
                    clamp(
                            (
                                    0.65
                                            * (
                                            100.0 - risk
                                    ) / 100.0
                            )
                                    +
                                    (
                                            0.35
                                                    * throughput
                                                    / 100.0
                                    ),
                            0.0,
                            1.0
                    );

            int neighborCount =
                    (int)
                            nodes.findAll()
                                    .stream()
                                    .filter(
                                            other ->
                                                    other.getNodeId() != null
                                                            &&
                                                            !other.getNodeId()
                                                                    .equalsIgnoreCase(
                                                                            nodeId
                                                                    )
                                                            &&
                                                            other.getStatus()
                                                                    == NodeStatus.ACTIVE
                                                            &&
                                                            !Boolean.TRUE.equals(
                                                                    other.getIsolated()
                                                            )
                                    )
                                    .count();

            int alternativeRoutes =
                    Math.min(
                            3,
                            neighborCount / 2
                    );

            double alternativeRouteQuality =
                    calculateAlternativeRouteQuality(
                            nodeId
                    );

            int previousRecoveryHistory =
                    (int)
                            recoveries.findAllByOrderByTimeDesc()
                                    .stream()
                                    .filter(
                                            event ->
                                                    event.getNode() != null
                                                            &&
                                                            event.getNode()
                                                                    .getNodeId() != null
                                                            &&
                                                            event.getNode()
                                                                    .getNodeId()
                                                                    .equalsIgnoreCase(
                                                                            nodeId
                                                                    )
                                    )
                                    .count();

            request =
                    new AiPredictionRequest(
                            node.getNodeId(),
                            node.getType() == null
                                    ? "ROUTER"
                                    : node.getType().name(),

                            safe(
                                    node.getX(),
                                    50.0
                            ),

                            safe(
                                    node.getY(),
                                    50.0
                            ),

                            0.0,

                            battery,
                            cpu,
                            memory,
                            signalStrength,
                            packetLoss,
                            latency,

                            throughput,
                            queueSize,
                            trafficLoad,
                            linkQuality * 100.0,
                            0.0,

                            Math.hypot(
                                    safe(
                                            node.getX(),
                                            50.0
                                    ) - 50.0,
                                    safe(
                                            node.getY(),
                                            50.0
                                    ) - 50.0
                            ),

                            risk,

                            neighborCount,
                            alternativeRoutes,
                            alternativeRouteQuality,
                            trafficLoad,
                            previousRecoveryHistory,

                            true,
                            node.getStatus() == null
                                    ? "ACTIVE"
                                    : node.getStatus().name(),
                            Instant.now().toString(),

                            List.of(),

                            true
                    );
        }

        AiPredictionResult prediction =
                ai.predict(
                        request
                );

        synchronized (nodeOperationLock) {

            return transactionTemplate.execute(
                    status ->
                            applyPrediction(
                                    nodeId,
                                    prediction
                            )
            );
        }
    }

    private double calculateAlternativeRouteQuality(
            String targetNodeId
    ) {

        List<Node> alternatives =
                nodes.findAll()
                        .stream()
                        .filter(
                                node ->
                                        node.getNodeId() != null
                                                &&
                                                !node.getNodeId()
                                                        .equalsIgnoreCase(
                                                                targetNodeId
                                                        )
                                                &&
                                                !"N01".equalsIgnoreCase(
                                                        node.getNodeId()
                                                )
                                                &&
                                                node.getStatus()
                                                        == NodeStatus.ACTIVE
                                                &&
                                                !Boolean.TRUE.equals(
                                                        node.getIsolated()
                                                )
                        )
                        .toList();

        if (alternatives.isEmpty()) {
            return 0.0;
        }

        double average =
                alternatives.stream()
                        .mapToDouble(
                                node -> {

                                    double nodeQuality =
                                            clamp(
                                                    (
                                                            0.65
                                                                    * (
                                                                    100.0
                                                                            - safe(
                                                                            node.getRisk(),
                                                                            5.0
                                                                    )
                                                            ) / 100.0
                                                    )
                                                            +
                                                            (
                                                                    0.35
                                                                            * safe(
                                                                            node.getThroughput(),
                                                                            75.0
                                                                    ) / 100.0
                                                            ),
                                                    0.0,
                                                    1.0
                                            );

                                    return nodeQuality;
                                }
                        )
                        .average()
                        .orElse(0.0);

        return round(
                average,
                4
        );
    }

    private double predictionPriority(
            Node node
    ) {

        double battery =
                safe(
                        node.getBattery(),
                        100.0
                );

        double cpu =
                safe(
                        node.getCpu(),
                        20.0
                );

        double throughput =
                safe(
                        node.getThroughput(),
                        75.0
                );

        double risk =
                safe(
                        node.getRisk(),
                        5.0
                );

        double batterySignal =
                Math.max(
                        0.0,
                        45.0 - battery
                );

        double cpuSignal =
                Math.max(
                        0.0,
                        cpu - 65.0
                );

        double throughputSignal =
                Math.max(
                        0.0,
                        55.0 - throughput
                );

        return
                risk * 2.0
                        +
                        batterySignal * 1.8
                        +
                        cpuSignal * 1.7
                        +
                        throughputSignal * 1.7;
    }

    private boolean hasOpenIncident(String nodeId) {
        if (nodeId == null || nodeId.isBlank()) {
            return false;
        }

        return incidents
                .existsByNode_NodeIdIgnoreCaseAndStatusNotIgnoreCase(
                        nodeId,
                        "Recovered"
                );
    }

    @Transactional
    protected PredictionResponse applyPrediction(
            String nodeId,
            AiPredictionResult prediction
    ) {

        Node node =
                nodes.findByNodeId(
                                nodeId
                        )
                        .orElseThrow(
                                () ->
                                        new IllegalStateException(
                                                "Node no longer exists: "
                                                        + nodeId
                                        )
                        );

        if (hasOpenIncident(nodeId)) {

            throw new IllegalStateException(
                    "Node already has an active incident: "
                            + nodeId
            );
        }

        String incidentId =
                "INC-"
                        + UUID.randomUUID()
                        .toString()
                        .substring(
                                0,
                                8
                        )
                        .toUpperCase();

        boolean critical =
                "Critical".equalsIgnoreCase(
                        prediction.severity()
                );

        /*
         * IMPORTANT:
         * Severity describes how serious the fault is.
         * Recovery decision describes who should handle it.
         */
        String normalizedFault =
                canonicalFault(prediction.faultType());

        /*
         * Recovery ownership is an explicit application policy.
         * NORMAL is AI-only. Only the four listed hardware/battery faults
         * are assigned to the operator. Do not let conflicting model flags
         * turn NORMAL or software faults into manual-repair incidents.
         */
        boolean operatorRequired =
                requiresOperatorRepair(normalizedFault);

        boolean aiRecoverable =
                !operatorRequired;

        /*
         * Isolation is an execution/state decision, not the same thing
         * as recoverability. AI reroute can keep the node active.
         */
        // Critical faults are visibly isolated while recovery runs; ownership
        // still follows the explicit fault policy, so critical AI faults remain
        // scheduled for AI recovery rather than operator repair.
        boolean isolateNode =
                critical
                        || "NODE_FAILURE".equals(normalizedFault)
                        || "ISOLATE_NODE".equalsIgnoreCase(
                        prediction.recommendedAction()
                );

        Incident incident =
                new Incident();

        incident.setIncidentId(
                incidentId
        );

        incident.setNode(
                node
        );

        incident.setSeverity(
                prediction.severity()
        );

        incident.setFaultType(
                prediction.faultType()
        );

        incident.setAiCanHeal(
                aiRecoverable
        );

        incident.setPriority(
                critical
                        ? "High"
                        : operatorRequired
                          ? "High"
                          : "Normal"
        );

        incident.setPredictionProbability(
                Math.round(
                        prediction.probability()
                                * 10000.0
                ) / 100.0
        );

        incident.setIsolated(
                isolateNode
        );

        incident.setStatus(
                aiRecoverable
                        ? "AI Recovery"
                        : "Operator Action"
        );

        /*
         * Actual simulator fault is ground truth.
         * It is intentionally kept separate from the AI prediction.
         */
        incident.setActualFault(
                injectedFaults.get(nodeId)
        );

        incidents.saveAndFlush(
                incident
        );

        /*
         * Update live node visualization/state.
         */
        node.setFaultType(
                prediction.faultType()
        );

        node.setFaultSeverity(
                prediction.severity()
        );

        node.setPredictionProbability(
                incident.getPredictionProbability()
        );

        node.setPredictedAt(
                Instant.now()
        );

        node.setAiCanHeal(
                aiRecoverable
        );

        if (isolateNode) {

            node.setRisk(
                    critical
                            ? 92.0
                            : Math.max(
                            safe(
                                    node.getRisk(),
                                    68.0
                            ),
                            68.0
                    )
            );

            node.setStatus(
                    NodeStatus.FAILED
            );

            node.setHealth(
                    HealthStatus.CRITICAL
            );

            node.setIsolated(
                    true
            );

            node.setThroughput(
                    0.0
            );

        } else if (aiRecoverable) {

            /*
             * An AI-recoverable fault remains active while the backend
             * performs rerouting/recovery.
             */
            node.setRisk(
                    critical
                            ? 80.0
                            : 68.0
            );

            node.setStatus(
                    NodeStatus.ACTIVE
            );

            node.setHealth(
                    HealthStatus.AT_RISK
            );

            node.setIsolated(
                    false
            );

        } else {

            node.setRisk(
                    critical
                            ? 85.0
                            : 68.0
            );

            node.setStatus(
                    NodeStatus.ACTIVE
            );

            node.setHealth(
                    HealthStatus.AT_RISK
            );

            node.setIsolated(
                    false
            );
        }

        node.touch();

        nodes.saveAndFlush(
                node
        );

        network.log(
                prediction.severity()
                        + " fault predicted on "
                        + nodeId
                        + " as "
                        + prediction.faultType()
                        + " | "
                        + prediction.recoveryDecision(),
                critical
                        ? "danger"
                        : "warning"
        );

        if (aiRecoverable) {

            network.log(
                    "AI recovery initiated for "
                            + nodeId
                            + " | action="
                            + prediction.recommendedAction()
                            + " | recoverability="
                            + prediction.recoverabilityScore(),
                    "info"
            );

            executor.schedule(
                    () ->
                            safeRecover(
                                    incidentId,
                                    "AI"
                            ),
                    3500,
                    TimeUnit.MILLISECONDS
            );

        } else {

            network.log(
                    "Operator intervention required for "
                            + nodeId
                            + " | fault="
                            + prediction.faultType()
                            + " | recoverability="
                            + prediction.recoverabilityScore(),
                    "warning"
            );
        }

        broadcast();

        return new PredictionResponse(
                incidentId,
                nodeId,
                prediction.faultType(),
                prediction.severity(),
                aiRecoverable,
                incident.getPriority(),
                incident.getPredictionProbability(),
                incident.getStatus()
        );
    }

    private void safeRecover(
            String incidentId,
            String actor
    ) {

        synchronized (nodeOperationLock) {

            try {

                transactionTemplate.executeWithoutResult(
                        status ->
                                recoverInternal(
                                        incidentId,
                                        actor
                                )
                );

            } catch (Exception error) {

                network.log(
                        error.getMessage() != null
                                ? error.getMessage()
                                : "Recovery execution failed",
                        "danger"
                );

                broadcast();
            }
        }
    }


    /**
     * Operator repair endpoint.
     *
     * IMPORTANT:
     * - Never reuse the Node object held by a previous request.
     * - Always reload the current incident/node inside a fresh transaction.
     * - Retry optimistic-lock conflicts caused by an adjacent telemetry tick.
     */
    public HistoryResponse repair(
            String nodeId
    ) {

        if (nodeId == null || nodeId.isBlank()) {
            throw new IllegalArgumentException(
                    "Node ID is required for operator repair."
            );
        }

        synchronized (nodeOperationLock) {

            RuntimeException lastFailure = null;

            for (int attempt = 1; attempt <= 3; attempt++) {
                AtomicBoolean repairVerified = new AtomicBoolean(false);

                try {

                    HistoryResponse response =
                            transactionTemplate.execute(
                                    status -> {

                                        Incident incident =
                                                incidents
                                                        .findAllByOrderByCreatedAtDesc()
                                                        .stream()
                                                        .filter(
                                                                item ->
                                                                        item != null
                                                                                &&
                                                                                item.getNode() != null
                                                                                &&
                                                                                nodeId.equalsIgnoreCase(
                                                                                        item.getNode()
                                                                                                .getNodeId()
                                                                                )
                                                                                &&
                                                                                !"Recovered"
                                                                                        .equalsIgnoreCase(
                                                                                                item.getStatus()
                                                                                        )
                                                        )
                                                        .findFirst()
                                                        .orElseThrow(
                                                                () ->
                                                                        new IllegalArgumentException(
                                                                                "No active repair incident for "
                                                                                        + nodeId
                                                                        )
                                                        );

                                        String incidentId =
                                                incident.getIncidentId();

                                        if (incidentId == null
                                                || incidentId.isBlank()) {

                                            throw new IllegalStateException(
                                                    "Active incident has no incident ID."
                                            );
                                        }

                                        String predictedFault = canonicalFault(incident.getFaultType());
                                        String actualFault = canonicalFault(incident.getActualFault());

                                        if (!requiresOperatorRepair(predictedFault)
                                                && !requiresOperatorRepair(actualFault)) {
                                            throw new IllegalStateException(
                                                    "Operator repair is not permitted for fault "
                                                            + predictedFault
                                                            + ". AI self-healing is required."
                                            );
                                        }

                                        /*
                                         * recoverInternal reloads the incident
                                         * inside this same fresh transaction.
                                         */
                                        /*
                                         * Run recovery inside this transaction after
                                         * reloading the incident. recoverInternal()
                                         * must not be invoked directly by controllers.
                                         */
                                        recoverInternal(
                                                incidentId,
                                                "Operator"
                                        );

                                        Incident refreshed =
                                                incidents
                                                        .findByIncidentId(
                                                                incidentId
                                                        )
                                                        .orElseThrow(
                                                                () ->
                                                                        new IllegalStateException(
                                                                                "Repaired incident could not be reloaded."
                                                                        )
                                                        );

                                        /*
                                         * Return the persisted outcome from this
                                         * transaction. If verification failed,
                                         * commit the explicit failed/open incident
                                         * state rather than rolling back the physical
                                         * repair attempt; the caller checks the result
                                         * after the transaction has committed.
                                         */
                                        repairVerified.set(
                                                "Recovered".equalsIgnoreCase(refreshed.getStatus())
                                                        && "PASSED".equalsIgnoreCase(refreshed.getHealthVerification())
                                                        && "REINTEGRATED".equalsIgnoreCase(refreshed.getReintegrationResult())
                                        );
                                        return history(refreshed);
                                    }
                            );

                    if (response == null) {
                        throw new IllegalStateException(
                                "Operator repair completed without a response."
                        );
                    }

                    /*
                     * Check the committed result outside the transaction. This
                     * preserves the persisted verification result while ensuring
                     * the frontend never treats an unverified repair as success.
                     */
                    if (!repairVerified.get()) {
                        broadcast();
                        throw new IllegalStateException(
                                "Repair verification failed for " + nodeId
                                        + ". The incident remains open; check battery, CPU, throughput, and node state."
                        );
                    }

                    broadcast();

                    return response;

                } catch (
                        ObjectOptimisticLockingFailureException
                        |
                        StaleObjectStateException error
                ) {

                    lastFailure = error;

                    /*
                     * The transaction has already been rolled back by
                     * TransactionTemplate. The shared node lock also
                     * prevents our own scheduled telemetry/recovery work
                     * from running concurrently.
                     */
                    Thread.yield();
                }
            }

            throw new IllegalStateException(
                    "Operator repair could not be committed for "
                            + nodeId
                            + " after 3 attempts.",
                    lastFailure
            );
        }
    }


    public void recoverInternal(
            String incidentId,
            String actor
    ) {

        Incident incident =
                incidents.findByIncidentId(
                                incidentId
                        )
                        .orElse(null);

        if (incident == null) {
            return;
        }

        if (
                "Recovered".equalsIgnoreCase(
                        incident.getStatus()
                )
        ) {
            return;
        }

        Node node =
                incident.getNode();

        if (node == null) {

            throw new IllegalStateException(
                    "Incident has no associated node."
            );
        }

        // Normalize both labels before applying recovery rules. Model labels
        // can arrive as "NODE FAILURE", "Node-Failure", or "NODE_FAILURE".
        // All must map to the same deterministic recovery policy.
        String predictedFault = canonicalFault(incident.getFaultType());
        String actualFault = canonicalFault(incident.getActualFault());
        String combinedFault = predictedFault + " " + actualFault;

        /*
         * Physical repair is only performed by the operator.
         */
        boolean operatorPhysicalRepair =
                "Operator".equalsIgnoreCase(actor)
                        && (
                        requiresOperatorRepair(predictedFault)
                                || requiresOperatorRepair(actualFault)
                );

        /*
         * Deterministic operator repair for physical/battery incidents.
         *
         * The UI screenshots showed LOW_BATTERY incidents with battery already
         * at 100% but CPU still at 87-91%. The old code only reset CPU when the
         * fault label itself contained CPU/MEMORY, so verification (<80% CPU)
         * failed even after the battery was restored. An operator-confirmed
         * physical repair must restore the simulated node's operating values
         * before verification, independent of which metric was also degraded.
         *
         * AI recovery never receives this physical reset.
         */
        if (operatorPhysicalRepair) {
            if (combinedFault.contains("BATTERY")
                    || combinedFault.contains("POWER")
                    || combinedFault.contains("NODE_FAILURE")) {
                node.setBattery(100.0);
            }

            // Release the simulated workload/failed-node condition after
            // the operator confirms physical repair.
            node.setCpu(20.0);
            node.setThroughput(78.0);
        } else {
            // AI recovery is limited to software/network remediation.
            if (combinedFault.contains("CPU")
                    || combinedFault.contains("MEMORY")
                    || combinedFault.contains("NORMAL")) {
                node.setCpu(20.0);
                node.setThroughput(78.0);
            }

            if (combinedFault.contains("LINK")
                    || combinedFault.contains("ROUTE")
                    || combinedFault.contains("PACKET")
                    || combinedFault.contains("LATENCY")
                    || combinedFault.contains("SIGNAL")
                    || combinedFault.contains("CONGESTION")
                    || combinedFault.contains("THROUGHPUT")) {
                node.setThroughput(78.0);
            }
        }

        /*
         * Persist repaired resource values before verification.
         * Keep a previously isolated node isolated until verification passes.
         */
        node.setRisk(5.0);
        node.touch();
        nodes.saveAndFlush(node);

        boolean healthVerified;

        if ("AI".equalsIgnoreCase(actor)) {
            healthVerified =
                    safe(node.getCpu(), 100.0) < 85.0
                            && safe(node.getThroughput(), 0.0) >= 50.0;
        } else {
            healthVerified =
                    safe(node.getBattery(), 0.0) >= 80.0
                            && safe(node.getCpu(), 100.0) < 80.0
                            && safe(node.getThroughput(), 0.0) >= 50.0;
        }

        if (!healthVerified) {
            incident.setHealthVerification("FAILED");
            incident.setStatus(
                    "Operator".equalsIgnoreCase(actor)
                            ? "Operator Action"
                            : "AI Recovery"
            );
            incidents.saveAndFlush(incident);

            network.log(
                    "Health verification failed for "
                            + node.getNodeId()
                            + " (actor=" + actor
                            + ", fault=" + combinedFault
                            + ", battery=" + safe(node.getBattery(), 0.0)
                            + ", cpu=" + safe(node.getCpu(), 100.0)
                            + ", throughput=" + safe(node.getThroughput(), 0.0)
                            + "); incident remains open and the node is not reintegrated.",
                    "danger"
            );

            broadcast();
            return;
        }

        /*
         * Reintegrate only after health verification succeeds.
         */
        node.setStatus(NodeStatus.ACTIVE);
        node.setIsolated(false);
        node.setHealth(HealthStatus.HEALTHY);
        node.setAiCanHeal(null);
        node.setPredictionProbability(null);
        node.setFaultType(null);
        node.setFaultSeverity(null);
        node.touch();
        nodes.saveAndFlush(node);

        incident.setStatus(
                "Recovered"
        );

        incident.setIsolated(
                false
        );

        incident.setRecoveredAt(
                Instant.now()
        );

        incident.setRepairedBy(
                actor
        );

        incident.setRecoveryResult(
                "AI".equalsIgnoreCase(actor)
                        ? "AI Self-Healing"
                        : "Operator Repair"
        );

        incident.setHealthVerification(
                "PASSED"
        );

        incident.setReintegrationResult(
                "REINTEGRATED"
        );

        incidents.saveAndFlush(
                incident
        );

        RecoveryEvent event =
                new RecoveryEvent();

        event.setEventId(
                "REC-"
                        + UUID.randomUUID()
                        .toString()
                        .substring(
                                0,
                                8
                        )
                        .toUpperCase()
        );

        event.setNode(
                node
        );

        event.setIncident(
                incident
        );

        event.setAction(
                incident.getRecoveryResult()
        );

        event.setResult(
                "Recovered"
        );

        event.setSeverity(
                incident.getSeverity()
        );

        event.setActor(
                actor
        );

        event.setHealthVerification(
                "PASSED"
        );

        event.setReintegrationResult(
                "REINTEGRATED"
        );

        recoveries.save(
                event
        );

        network.log(
                (
                        "AI".equalsIgnoreCase(actor)
                                ? "AI"
                                : "Operator"
                )
                        + " recovery completed for "
                        + node.getNodeId(),
                "success"
        );

        injectedFaults.remove(
                node.getNodeId()
        );

        broadcast();
    }

    @Transactional(readOnly = true)
    public List<Incident> incidents() {

        List<Incident> result =
                incidents.findAllByOrderByCreatedAtDesc();

        result.forEach(
                incident -> {

                    if (incident == null) {
                        return;
                    }

                    Node node =
                            incident.getNode();

                    if (node != null) {
                        node.getNodeId();
                    }
                }
        );

        return result;
    }

    public List<RecoveryEvent> recoveries() {

        return recoveries
                .findAllByOrderByTimeDesc();
    }

    public List<HistoryResponse> history() {

        return incidents
                .findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::history)
                .toList();
    }

    private HistoryResponse history(
            Incident incident
    ) {

        return new HistoryResponse(
                incident.getIncidentId(),
                incident.getNode().getNodeId(),
                incident.getSeverity(),
                incident.getFaultType(),
                incident.getStatus(),
                incident.getRecoveryResult(),
                incident.getRepairedBy(),
                incident.getCreatedAt(),
                incident.getRecoveredAt(),
                incident.getHealthVerification(),
                incident.getReintegrationResult(),
                incident.getPredictionProbability()
        );
    }

    private double clamp(
            double value,
            double lower,
            double upper
    ) {

        return Math.max(
                lower,
                Math.min(
                        upper,
                        value
                )
        );
    }

    private double round(
            double value,
            int decimals
    ) {

        double scale =
                Math.pow(
                        10.0,
                        decimals
                );

        return Math.round(
                value * scale
        ) / scale;
    }

    private double safe(
            Double value,
            double fallback
    ) {

        if (
                value == null ||
                        value.isNaN() ||
                        value.isInfinite()
        ) {
            return fallback;
        }

        return value;
    }

    private void broadcast() {

        try {

            Map<String, Object> payload =
                    transactionTemplate.execute(
                            status -> {

                                /*
                                 * ------------------------------------------------
                                 * NODE SNAPSHOTS
                                 *
                                 * Never send JPA Node entities through WebSocket.
                                 * Convert them into plain maps while the Hibernate
                                 * session is active.
                                 * ------------------------------------------------
                                 */
                                List<Map<String, Object>> nodeSnapshots =
                                        nodes.findAll()
                                                .stream()
                                                .map(
                                                        node -> {

                                                            Map<String, Object> snapshot =
                                                                    new java.util.LinkedHashMap<>();

                                                            snapshot.put(
                                                                    "id",
                                                                    node.getId()
                                                            );

                                                            snapshot.put(
                                                                    "nodeId",
                                                                    node.getNodeId()
                                                            );

                                                            snapshot.put(
                                                                    "type",
                                                                    node.getType() == null
                                                                            ? null
                                                                            : node.getType().name()
                                                            );

                                                            snapshot.put(
                                                                    "status",
                                                                    node.getStatus() == null
                                                                            ? null
                                                                            : node.getStatus().name()
                                                            );

                                                            snapshot.put(
                                                                    "health",
                                                                    node.getHealth() == null
                                                                            ? null
                                                                            : node.getHealth().name()
                                                            );

                                                            snapshot.put(
                                                                    "battery",
                                                                    node.getBattery()
                                                            );

                                                            snapshot.put(
                                                                    "cpu",
                                                                    node.getCpu()
                                                            );

                                                            snapshot.put(
                                                                    "x",
                                                                    node.getX()
                                                            );

                                                            snapshot.put(
                                                                    "y",
                                                                    node.getY()
                                                            );

                                                            snapshot.put(
                                                                    "throughput",
                                                                    node.getThroughput()
                                                            );

                                                            snapshot.put(
                                                                    "risk",
                                                                    node.getRisk()
                                                            );

                                                            snapshot.put(
                                                                    "isolated",
                                                                    node.getIsolated()
                                                            );

                                                            snapshot.put(
                                                                    "aiCanHeal",
                                                                    node.getAiCanHeal()
                                                            );

                                                            snapshot.put(
                                                                    "predictionProbability",
                                                                    node.getPredictionProbability()
                                                            );

                                                            snapshot.put(
                                                                    "faultType",
                                                                    node.getFaultType()
                                                            );

                                                            snapshot.put(
                                                                    "faultSeverity",
                                                                    node.getFaultSeverity()
                                                            );

                                                            snapshot.put(
                                                                    "predictedAt",
                                                                    node.getPredictedAt()
                                                            );

                                                            return snapshot;
                                                        }
                                                )
                                                .toList();


                                /*
                                 * ------------------------------------------------
                                 * INCIDENT SNAPSHOTS
                                 *
                                 * The Node relationship is accessed ONLY while
                                 * the transaction is active.
                                 *
                                 * We then send nodeId as a plain String.
                                 * ------------------------------------------------
                                 */
                                List<Map<String, Object>> incidentSnapshots =
                                        incidents
                                                .findAllByOrderByCreatedAtDesc()
                                                .stream()
                                                .map(
                                                        incident -> {

                                                            Map<String, Object> snapshot =
                                                                    new java.util.LinkedHashMap<>();

                                                            snapshot.put(
                                                                    "incidentId",
                                                                    incident.getIncidentId()
                                                            );

                                                            Node node =
                                                                    incident.getNode();

                                                            snapshot.put(
                                                                    "nodeId",
                                                                    node == null
                                                                            ? null
                                                                            : node.getNodeId()
                                                            );

                                                            snapshot.put(
                                                                    "faultType",
                                                                    incident.getFaultType()
                                                            );

                                                            snapshot.put(
                                                                    "severity",
                                                                    incident.getSeverity()
                                                            );

                                                            snapshot.put(
                                                                    "status",
                                                                    incident.getStatus()
                                                            );

                                                            snapshot.put(
                                                                    "aiCanHeal",
                                                                    incident.getAiCanHeal()
                                                            );

                                                            snapshot.put(
                                                                    "priority",
                                                                    incident.getPriority()
                                                            );

                                                            snapshot.put(
                                                                    "predictionProbability",
                                                                    incident.getPredictionProbability()
                                                            );

                                                            snapshot.put(
                                                                    "isolated",
                                                                    incident.getIsolated()
                                                            );

                                                            snapshot.put(
                                                                    "actualFault",
                                                                    incident.getActualFault()
                                                            );

                                                            snapshot.put(
                                                                    "recoveryResult",
                                                                    incident.getRecoveryResult()
                                                            );

                                                            snapshot.put(
                                                                    "repairedBy",
                                                                    incident.getRepairedBy()
                                                            );

                                                            snapshot.put(
                                                                    "createdAt",
                                                                    incident.getCreatedAt()
                                                            );

                                                            snapshot.put(
                                                                    "recoveredAt",
                                                                    incident.getRecoveredAt()
                                                            );

                                                            snapshot.put(
                                                                    "healthVerification",
                                                                    incident.getHealthVerification()
                                                            );

                                                            snapshot.put(
                                                                    "reintegrationResult",
                                                                    incident.getReintegrationResult()
                                                            );

                                                            return snapshot;
                                                        }
                                                )
                                                .toList();


                                /*
                                 * ------------------------------------------------
                                 * NETWORK SNAPSHOT
                                 * ------------------------------------------------
                                 */
                                Map<String, Object> networkSnapshot =
                                        network.snapshot();


                                /*
                                 * ------------------------------------------------
                                 * FINAL WEBSOCKET PAYLOAD
                                 * ------------------------------------------------
                                 */
                                Map<String, Object> output =
                                        new java.util.LinkedHashMap<>();

                                output.put(
                                        "type",
                                        "NETWORK_UPDATE"
                                );

                                output.put(
                                        "nodes",
                                        nodeSnapshots
                                );

                                output.put(
                                        "network",
                                        networkSnapshot
                                );

                                output.put(
                                        "incidents",
                                        incidentSnapshots
                                );

                                return output;
                            }
                    );


            /*
             * Send ONLY plain Java objects after the transaction has
             * completed. There are no Hibernate entities/proxies here.
             */
            if (payload != null) {

                ws.convertAndSend(
                        "/topic/network",
                        payload
                );
            }


        } catch (Exception error) {

            /*
             * Never allow WebSocket serialization to break prediction,
             * recovery, or the simulation scheduler.
             */
            network.log(
                    "WebSocket broadcast failed: "
                            + (
                            error.getMessage() == null
                                    ? "unknown error"
                                    : error.getMessage()
                    ),
                    "danger"
            );
        }
    }
}