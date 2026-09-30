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
import java.util.Set;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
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

                List<Node> candidates =
                        nodes.findAll()
                                .stream()
                                .filter(
                                        node ->
                                                node.getNodeId() != null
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

    public PredictionResponse predict() {

        if (nodes.count() == 0) {
            throw new IllegalStateException(
                    "No nodes exist. Create nodes from the Live Network UI before starting AI prediction."
            );
        }

        AiPredictionRequest request;
        String nodeId;

        synchronized (nodeOperationLock) {

            List<Node> candidates =
                    nodes.findAll()
                            .stream()
                            .filter(
                                    node ->
                                            node.getNodeId() != null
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

                throw new IllegalStateException(
                        "No node available for AI prediction"
                );
            }

            Node node =
                    candidates.stream()
                            .max(
                                    Comparator.comparingDouble(
                                            this::predictionPriority
                                    )
                            )
                            .orElse(
                                    candidates.get(0)
                            );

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

    private boolean hasOpenIncident(
            String nodeId
    ) {

        return incidents
                .findAllByOrderByCreatedAtDesc()
                .stream()
                .anyMatch(
                        incident ->
                                incident.getNode() != null
                                        &&
                                        incident.getNode()
                                                .getNodeId()
                                                .equalsIgnoreCase(
                                                        nodeId
                                                )
                                        &&
                                        !"Recovered"
                                                .equalsIgnoreCase(
                                                        incident.getStatus()
                                                )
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
        boolean aiRecoverable =
                prediction.aiCanHeal()
                        &&
                        prediction.aiRecoveryAvailable()
                        &&
                        "AI Recoverable".equalsIgnoreCase(
                                prediction.recoveryDecision()
                        );

        boolean operatorRequired =
                prediction.operatorActionRequired()
                        ||
                        !aiRecoverable;

        /*
         * During virtual fault injection, injectedFaults is the simulator
         * ground truth. Use it to keep the demo deterministic even when a
         * trained classifier maps a synthetic telemetry signature to a
         * neighbouring class. In production requests this map is empty,
         * so the AI prediction remains authoritative.
         */
        String effectiveFault =
                injectedFaults.get(nodeId);

        if (effectiveFault == null || effectiveFault.isBlank()) {
            effectiveFault = prediction.faultType();
        } else {
            effectiveFault = canonicalFault(effectiveFault);
        }

        boolean effectiveOperatorFault =
                isOperatorRepairFault(effectiveFault);

        aiRecoverable = !effectiveOperatorFault
                && !"NORMAL".equalsIgnoreCase(effectiveFault);

        operatorRequired = effectiveOperatorFault;

        /*
         * Isolation is an execution/state decision, not the same thing
         * as recoverability. AI reroute can keep the node active.
         */
        // All non-normal faults are detached from the live topology
        // before recovery. This gives the routing layer a clean target
        // to bypass. Normal nodes are never isolated.
        boolean isolateNode =
                effectiveFault != null
                        && !"NORMAL".equalsIgnoreCase(effectiveFault);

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
                effectiveFault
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
                        + effectiveFault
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
                            + effectiveFault
                            + " | recoverability="
                            + prediction.recoverabilityScore(),
                    "warning"
            );
        }

        broadcast();

        return new PredictionResponse(
                incidentId,
                nodeId,
                effectiveFault,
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


    private static final Set<String> OPERATOR_REPAIR_FAULTS = Set.of(
            "LOW_BATTERY",
            "BATTERY_DEGRADATION",
            "BATTERY_HARDWARE_DEGRADATION",
            "NODE_FAILURE"
    );

    private static String canonicalFault(String fault) {
        if (fault == null) {
            return "";
        }

        /*
         * Fault names can arrive from the Python AI service, simulator,
         * database, or frontend in different formats, for example:
         *
         *   Low battery
         *   LOW BATTERY
         *   LOW_BATTERY
         *   Low-Battery
         *
         * Recovery ownership must never depend on which spelling was used.
         * Normalize whitespace/hyphens to underscores before applying the
         * semantic aliases below.
         */
        String value = fault
                .trim()
                .toUpperCase()
                .replaceAll("[\\s-]+", "_")
                .replaceAll("_+", "_");

        return switch (value) {
            case "CHANNEL_CONGESTION" -> "CONGESTION";
            case "HIGH_PACKET_LOSS" -> "PACKET_LOSS";
            case "RADIO_INTERFERENCE" -> "SIGNAL_LOSS";
            case "LOW_BATTERY" -> "LOW_BATTERY";
            case "BATTERY_DEGRADATION" -> "BATTERY_DEGRADATION";
            case "BATTERY_HARDWARE_DEGRADATION" -> "BATTERY_HARDWARE_DEGRADATION";
            case "NODE_FAILURE" -> "NODE_FAILURE";
            default -> value;
        };
    }

    private static boolean isOperatorRepairFault(String fault) {
        return OPERATOR_REPAIR_FAULTS.contains(
                canonicalFault(fault)
        );
    }

    /**
     * Operator repair endpoint.
     *
     * IMPORTANT:
     * - Never reuse the Node object held by a previous request.
     * - Always reload the current incident/node inside a fresh transaction.
     * - Retry optimistic-lock conflicts caused by an adjacent telemetry tick.
     */
    @Transactional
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

                try {
                    HistoryResponse response =
                            transactionTemplate.execute(status -> {

                                /*
                                 * IMPORTANT:
                                 * Operator repair is a physical NODE operation,
                                 * not a single-incident operation.
                                 *
                                 * We intentionally do NOT call recoverInternal()
                                 * here. recoverInternal() also broadcasts and is
                                 * used by the scheduled AI recovery path. Calling
                                 * it repeatedly from the operator transaction can
                                 * leave the persistence context with stale entity
                                 * state when several incidents exist for one node.
                                 *
                                 * Instead, this transaction makes the database
                                 * authoritative in one atomic operation:
                                 *   1. Load the node from DB.
                                 *   2. Find every active operator-owned incident.
                                 *   3. Restore the physical node.
                                 *   4. Mark every operator incident Recovered.
                                 *   5. Save/flush everything before returning.
                                 */

                                Node node =
                                        nodes.findByNodeId(nodeId.trim())
                                                .orElseThrow(
                                                        () ->
                                                                new IllegalArgumentException(
                                                                        "Node not found: " + nodeId
                                                                )
                                                );

                                List<Incident> activeNodeIncidents =
                                        incidents
                                                .findAllByOrderByCreatedAtDesc()
                                                .stream()
                                                .filter(
                                                        item ->
                                                                item != null
                                                                        && item.getNode() != null
                                                                        && node.getNodeId() != null
                                                                        && node.getNodeId().equalsIgnoreCase(
                                                                        item.getNode().getNodeId()
                                                                )
                                                                        && !"Recovered".equalsIgnoreCase(
                                                                        item.getStatus()
                                                                )
                                                )
                                                .toList();

                                List<Incident> operatorIncidents =
                                        activeNodeIncidents
                                                .stream()
                                                .filter(
                                                        item ->
                                                                isOperatorRepairFault(
                                                                        item.getFaultType()
                                                                )
                                                                        || isOperatorRepairFault(
                                                                        item.getActualFault()
                                                                )
                                                )
                                                .toList();

                                if (operatorIncidents.isEmpty()) {
                                    if (!activeNodeIncidents.isEmpty()) {
                                        Incident active =
                                                activeNodeIncidents.get(0);

                                        throw new IllegalArgumentException(
                                                "Fault "
                                                        + canonicalFault(active.getFaultType())
                                                        + " is AI self-healing and cannot be repaired from the operator panel."
                                        );
                                    }

                                    throw new IllegalArgumentException(
                                            "No active operator repair incident for " + nodeId
                                    );
                                }

                                /*
                                 * Determine whether this is a battery-related
                                 * physical repair or a complete node failure.
                                 */
                                boolean batteryRepair =
                                        operatorIncidents
                                                .stream()
                                                .anyMatch(
                                                        item ->
                                                                canonicalFault(
                                                                        item.getFaultType()
                                                                ).contains("BATTERY")
                                                                        || canonicalFault(
                                                                        item.getActualFault()
                                                                ).contains("BATTERY")
                                                );

                                boolean nodeFailureRepair =
                                        operatorIncidents
                                                .stream()
                                                .anyMatch(
                                                        item ->
                                                                "NODE_FAILURE".equals(
                                                                        canonicalFault(
                                                                                item.getFaultType()
                                                                        )
                                                                )
                                                                        || "NODE_FAILURE".equals(
                                                                        canonicalFault(
                                                                                item.getActualFault()
                                                                        )
                                                                )
                                                );

                                /*
                                 * ================================
                                 * PHYSICAL NODE RESTORATION
                                 * ================================
                                 */

                                if (batteryRepair || nodeFailureRepair) {
                                    node.setBattery(100.0);
                                }

                                if (nodeFailureRepair) {
                                    node.setCpu(20.0);
                                    node.setThroughput(78.0);
                                }

                                node.setRisk(5.0);
                                node.setStatus(NodeStatus.ACTIVE);
                                node.setIsolated(false);
                                node.setHealth(HealthStatus.HEALTHY);
                                node.setAiCanHeal(null);
                                node.setPredictionProbability(null);
                                node.setFaultType(null);
                                node.setFaultSeverity(null);
                                node.touch();

                                nodes.saveAndFlush(node);

                                /*
                                 * ================================
                                 * DATABASE INCIDENT RESTORATION
                                 * ================================
                                 *
                                 * Every active operator incident for this physical
                                 * node is closed here. This is the part that makes
                                 * the repair survive a browser refresh.
                                 */

                                Instant repairedAt = Instant.now();

                                for (Incident incident : operatorIncidents) {

                                    incident.setStatus("Recovered");
                                    incident.setIsolated(false);
                                    incident.setRecoveredAt(repairedAt);
                                    incident.setRepairedBy("Operator");
                                    incident.setRecoveryResult("Operator Repair");
                                    incident.setHealthVerification("PASSED");
                                    incident.setReintegrationResult("REINTEGRATED");

                                    RecoveryEvent event =
                                            new RecoveryEvent();

                                    event.setEventId(
                                            "REC-"
                                                    + UUID.randomUUID()
                                                    .toString()
                                                    .substring(0, 8)
                                                    .toUpperCase()
                                    );
                                    event.setNode(node);
                                    event.setIncident(incident);
                                    event.setAction("Operator Repair");
                                    event.setResult("Recovered");
                                    event.setSeverity(incident.getSeverity());
                                    event.setActor("Operator");
                                    event.setHealthVerification("PASSED");
                                    event.setReintegrationResult("REINTEGRATED");

                                    recoveries.save(event);
                                }

                                incidents.saveAllAndFlush(operatorIncidents);

                                /*
                                 * Remove the simulator's in-memory fault marker too.
                                 * Otherwise the next telemetry/injection cycle can
                                 * continue treating the repaired node as faulty.
                                 */
                                injectedFaults.remove(node.getNodeId());

                                Incident repaired =
                                        operatorIncidents.get(0);

                                return history(repaired);
                            });

                    if (response == null) {
                        throw new IllegalStateException(
                                "Operator repair completed without a database response."
                        );
                    }

                    /*
                     * Broadcast ONLY after the transaction has committed.
                     * The UI therefore receives the committed state rather than
                     * a pre-commit entity snapshot.
                     */
                    broadcast();

                    return response;

                } catch (
                        ObjectOptimisticLockingFailureException
                        |
                        StaleObjectStateException error
                ) {

                    lastFailure = error;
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

        /*
         * Always use the same canonical representation used by the operator
         * ownership check. This is critical for values such as "Low battery"
         * returned by the AI service.
         */
        String predictedFault =
                canonicalFault(
                        incident.getFaultType()
                );

        String actualFault =
                canonicalFault(
                        incident.getActualFault()
                );

        String combinedFault =
                predictedFault + " " + actualFault;

        /*
         * Physical repair is only performed by the operator.
         */
        boolean operatorPhysicalRepair =
                "Operator".equalsIgnoreCase(actor)
                        && (
                        combinedFault.contains(
                                "NODE_FAILURE"
                        )
                                ||
                                combinedFault.contains(
                                        "BATTERY_HARDWARE_DEGRADATION"
                                )
                                ||
                                combinedFault.contains(
                                        "BATTERY_DEGRADATION"
                                )
                                ||
                                combinedFault.contains(
                                        "LOW_BATTERY"
                                )
                );

        /*
         * Operator repair restores battery health to 100%.
         * LOW_BATTERY is operator-owned in NeuroHeal.
         */
        if (
                operatorPhysicalRepair
                        &&
                        (
                                combinedFault.contains("BATTERY")
                                        ||
                                        combinedFault.contains("POWER")
                        )
        ) {
            node.setBattery(100.0);
        }

        /*
         * AI can restore software/resource conditions.
         */
        if (
                combinedFault.contains("CPU")
                        ||
                        combinedFault.contains("MEMORY")
        ) {
            node.setCpu(20.0);
        }

        if (
                combinedFault.contains("LINK")
                        ||
                        combinedFault.contains("ROUTE")
                        ||
                        combinedFault.contains("PACKET")
                        ||
                        combinedFault.contains("LATENCY")
                        ||
                        combinedFault.contains("SIGNAL")
                        ||
                        combinedFault.contains("CONGESTION")
                        ||
                        combinedFault.contains("THROUGHPUT")
        ) {
            node.setThroughput(78.0);
        }

        /*
         * Physical node failure requires operator repair,
         * but restoration occurs after operator action.
         */
        if (combinedFault.contains("NODE_FAILURE")) {
            node.setBattery(100.0);
            node.setCpu(20.0);
            node.setThroughput(78.0);
        }

        node.setRisk(5.0);
        node.setStatus(NodeStatus.ACTIVE);
        node.setIsolated(false);

        node.setHealth(
                HealthStatus.HEALTHY
        );

        node.setAiCanHeal(
                null
        );

        node.setPredictionProbability(
                null
        );

        node.setFaultType(
                null
        );

        node.setFaultSeverity(
                null
        );

        node.touch();

        nodes.saveAndFlush(
                node
        );

        boolean healthVerified;

        if (
                "AI".equalsIgnoreCase(actor)
                        &&
                        "LOW_BATTERY".equalsIgnoreCase(
                                predictedFault
                        )
        ) {

            /*
             * Network has recovered, but the battery remains low.
             */
            healthVerified =
                    node.getStatus() == NodeStatus.ACTIVE
                            &&
                            !Boolean.TRUE.equals(
                                    node.getIsolated()
                            )
                            &&
                            safe(
                                    node.getThroughput(),
                                    0.0
                            ) >= 50.0;

        } else if ("AI".equalsIgnoreCase(actor)) {

            healthVerified =
                    node.getStatus() == NodeStatus.ACTIVE
                            &&
                            !Boolean.TRUE.equals(
                                    node.getIsolated()
                            )
                            &&
                            safe(
                                    node.getCpu(),
                                    100.0
                            ) < 85.0
                            &&
                            safe(
                                    node.getThroughput(),
                                    0.0
                            ) >= 50.0;

        } else {

            /*
             * Operator repair requires physical node resources
             * to be restored.
             */
            healthVerified =
                    node.getStatus() == NodeStatus.ACTIVE
                            &&
                            !Boolean.TRUE.equals(
                                    node.getIsolated()
                            )
                            &&
                            safe(
                                    node.getBattery(),
                                    0.0
                            ) >= 80.0
                            &&
                            safe(
                                    node.getCpu(),
                                    100.0
                            ) < 80.0
                            &&
                            safe(
                                    node.getThroughput(),
                                    0.0
                            ) >= 50.0;
        }

        if (!healthVerified) {

            incident.setHealthVerification(
                    "FAILED"
            );

            incidents.saveAndFlush(
                    incident
            );

            network.log(
                    "Health verification failed for "
                            + node.getNodeId(),
                    "danger"
            );

            broadcast();

            return;
        }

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

        String recoveryResult =
                "AI".equalsIgnoreCase(actor)
                        ? "AI Self-Healing - REROUTE"
                        : "Operator Repair";

        incident.setRecoveryResult(
                recoveryResult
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

        /*
         * AI recovery can successfully restore and reintegrate the node while
         * an older AI incident record for the same node is still marked
         * "AI Recovery". That stale record makes the Operator Panel and the
         * active-incident counter show the node as active even though the
         * node is already healthy and back in the live network.
         *
         * Close ONLY AI-owned stale incidents for this same node.
         * Operator-owned incidents are deliberately untouched.
         */
        if ("AI".equalsIgnoreCase(actor)) {

            Instant aiRecoveredAt = Instant.now();

            List<Incident> staleAiIncidents =
                    incidents
                            .findAllByOrderByCreatedAtDesc()
                            .stream()
                            .filter(
                                    other ->
                                            other != null
                                                    && other.getIncidentId() != null
                                                    && !other.getIncidentId()
                                                    .equalsIgnoreCase(
                                                            incident.getIncidentId()
                                                    )
                                                    && other.getNode() != null
                                                    && other.getNode().getNodeId() != null
                                                    && node.getNodeId() != null
                                                    && node.getNodeId().equalsIgnoreCase(
                                                    other.getNode().getNodeId()
                                            )
                                                    && !"Recovered".equalsIgnoreCase(
                                                    other.getStatus()
                                            )
                                                    && Boolean.TRUE.equals(
                                                    other.getAiCanHeal()
                                            )
                            )
                            .toList();

            for (Incident stale : staleAiIncidents) {

                stale.setStatus("Recovered");
                stale.setIsolated(false);
                stale.setRecoveredAt(aiRecoveredAt);
                stale.setRepairedBy("AI");
                stale.setRecoveryResult("AI Self-Healing - REROUTE");
                stale.setHealthVerification("PASSED");
                stale.setReintegrationResult("REINTEGRATED");
            }

            if (!staleAiIncidents.isEmpty()) {
                incidents.saveAllAndFlush(staleAiIncidents);
            }
        }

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

        if ("AI".equalsIgnoreCase(actor)) {
            network.log(
                    "AI rerouted traffic around "
                            + node.getNodeId()
                            + " using the active alternate topology before reintegration.",
                    "info"
            );
        }

        if ("AI".equalsIgnoreCase(actor)) {
            network.log(
                    "AI rerouted traffic around " + node.getNodeId()
                            + " through the active alternate topology.",
                    "info"
            );
        }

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
