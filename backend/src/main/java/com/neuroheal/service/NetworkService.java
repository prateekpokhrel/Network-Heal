package com.neuroheal.service;

import com.neuroheal.dto.NodeRequest;
import com.neuroheal.entity.ActivityLog;
import com.neuroheal.entity.HealthStatus;
import com.neuroheal.entity.Node;
import com.neuroheal.entity.NodeStatus;
import com.neuroheal.entity.NodeType;
import com.neuroheal.entity.Telemetry;
import com.neuroheal.repository.ActivityLogRepository;
import com.neuroheal.repository.NodeRepository;
import com.neuroheal.repository.TelemetryRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.hibernate.StaleObjectStateException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class NetworkService {

    private final NodeRepository nodes;
    private final TelemetryRepository telemetry;
    private final ActivityLogRepository logs;

    @PersistenceContext
    private EntityManager entityManager;


    public NetworkService(
            NodeRepository nodes,
            TelemetryRepository telemetry,
            ActivityLogRepository logs
    ) {
        this.nodes = nodes;
        this.telemetry = telemetry;
        this.logs = logs;
    }


    // ============================================================
    // SEED NETWORK
    // ============================================================

    /**
     * Automatic node seeding is intentionally disabled.
     *
     * Nodes are created only through:
     *
     * UI -> POST /api/nodes -> NetworkService.add(...)
     *
     * This method remains only for backward compatibility with
     * existing callers. It NEVER inserts a node.
     */
    @Deprecated
    public synchronized void seed() {

        // UI-controlled node creation only.
    }


    // ============================================================
    // TELEMETRY TICK
    // ============================================================

    public void telemetryTick() {

        List<Long> nodeIds =
                nodes.findAll()
                        .stream()
                        .map(
                                Node::getId
                        )
                        .filter(
                                id -> id != null
                        )
                        .toList();


        for (Long nodeId : nodeIds) {

            boolean updated =
                    false;


            for (
                    int attempt = 0;
                    attempt < 3 && !updated;
                    attempt++
            ) {

                try {

                    updated =
                            updateNodeTelemetry(
                                    nodeId
                            );


                } catch (
                        ObjectOptimisticLockingFailureException
                        |
                        StaleObjectStateException error
                ) {

                    Thread.yield();


                } catch (RuntimeException error) {

                    if (attempt == 2) {

                        log(
                                "Telemetry update failed for node "
                                        + nodeId
                                        + ": "
                                        + safeMessage(
                                        error,
                                        "unknown error"
                                ),
                                "danger"
                        );


                        updated =
                                true;

                    } else {

                        Thread.yield();
                    }
                }
            }
        }
    }


    // ============================================================
    // UPDATE TELEMETRY
    // ============================================================

    @Transactional
    protected boolean updateNodeTelemetry(
            Long nodeId
    ) {

        Optional<Node> optionalNode =
                nodes.findById(
                        nodeId
                );


        if (optionalNode.isEmpty()) {
            return true;
        }


        Node node =
                optionalNode.get();


        double battery =
                safe(
                        node.getBattery(),
                        50.0
                );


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


        double risk =
                safe(
                        node.getRisk(),
                        5.0
                );


        // ========================================================
        // NODE STATE
        // ========================================================

        if (
                node.getStatus()
                        == NodeStatus.ACTIVE

                        &&

                        !Boolean.TRUE.equals(
                                node.getIsolated()
                        )
        ) {

            /*
             * Normal battery consumption.
             */
            battery -=
                    ThreadLocalRandom.current()
                            .nextDouble(
                                    0.02,
                                    0.12
                            );


            battery =
                    clamp(
                            battery,
                            0.0,
                            100.0
                    );


            /*
             * Normal CPU fluctuation.
             */
            cpu +=
                    ThreadLocalRandom.current()
                            .nextDouble(
                                    -1.5,
                                    1.5
                            );


            cpu =
                    clamp(
                            cpu,
                            5.0,
                            95.0
                    );


            /*
             * Normal throughput fluctuation.
             */
            throughput +=
                    ThreadLocalRandom.current()
                            .nextDouble(
                                    -2.0,
                                    2.0
                            );


            throughput =
                    clamp(
                            throughput,
                            5.0,
                            99.0
                    );


            /*
             * Small natural risk fluctuation.
             */
            risk +=
                    ThreadLocalRandom.current()
                            .nextDouble(
                                    -0.8,
                                    0.8
                            );


            risk =
                    clamp(
                            risk,
                            1.0,
                            99.0
                    );


            node.setBattery(
                    battery
            );


            node.setCpu(
                    cpu
            );


            node.setThroughput(
                    throughput
            );


            node.setRisk(
                    risk
            );


        } else {

            /*
             * Failed / isolated node does not transmit.
             */
            node.setThroughput(
                    0.0
            );
        }


        node.touch();


        Node saved =
                nodes.saveAndFlush(
                        node
                );


        // ========================================================
        // COMPLETE TELEMETRY
        // ========================================================

        double x =
                safe(
                        saved.getX(),
                        50.0
                );


        double y =
                safe(
                        saved.getY(),
                        50.0
                );


        double nodeDistance =
                Math.hypot(
                        x - 50.0,
                        y - 50.0
                );


        /*
         * Signal is affected by distance and current network risk.
         */
        double signalStrength =
                clamp(
                        100.0
                                - nodeDistance * 1.1
                                - risk * 0.55
                                + ThreadLocalRandom.current()
                                .nextDouble(
                                        -2.0,
                                        2.0
                                ),
                        5.0,
                        100.0
                );


        /*
         * RSSI representation.
         */
        double rssi =
                clamp(
                        -100.0
                                + signalStrength * 0.80,
                        -100.0,
                        -20.0
                );


        /*
         * Memory utilization.
         */
        double memoryUsage =
                clamp(
                        15.0
                                + cpu * 0.48
                                + ThreadLocalRandom.current()
                                .nextDouble(
                                        -2.0,
                                        2.0
                                ),
                        5.0,
                        98.0
                );


        /*
         * Packet loss.
         */
        double packetLoss =
                clamp(
                        risk * 0.28

                                +

                                Math.max(
                                        0.0,
                                        60.0 - throughput
                                ) * 0.65

                                +

                                Math.max(
                                        0.0,
                                        55.0 - signalStrength
                                ) * 0.50

                                +

                                ThreadLocalRandom.current()
                                        .nextDouble(
                                                -0.8,
                                                0.8
                                        ),

                        0.0,
                        100.0
                );


        /*
         * Failed or isolated node means complete packet loss.
         */
        if (
                saved.getStatus()
                        != NodeStatus.ACTIVE

                        ||

                        Boolean.TRUE.equals(
                                saved.getIsolated()
                        )
        ) {

            packetLoss =
                    100.0;
        }


        /*
         * Queue size.
         */
        double queueSize =
                clamp(
                        cpu * 0.40
                                +
                                packetLoss * 0.30
                                +
                                Math.max(
                                        0.0,
                                        65.0 - throughput
                                ) * 0.55,
                        0.0,
                        100.0
                );


        /*
         * Traffic load.
         */
        double trafficLoad =
                clamp(
                        20.0
                                + cpu * 0.42
                                + queueSize * 0.25
                                + Math.max(
                                0.0,
                                80.0 - throughput
                        ) * 0.18,
                        0.0,
                        100.0
                );


        /*
         * Latency.
         */
        double latency =
                clamp(
                        8.0
                                + packetLoss * 1.8
                                + queueSize * 0.7
                                + nodeDistance * 0.12,
                        1.0,
                        500.0
                );


        /*
         * Link quality percentage.
         */
        double linkQuality =
                calculateLinkQuality(
                        signalStrength,
                        packetLoss,
                        throughput
                );


        /*
         * Mobile nodes are currently stationary.
         */
        double mobilitySpeed =
                0.0;


        /*
         * Persist complete telemetry sample.
         */
        Telemetry record =
                new Telemetry();


        record.setNode(
                saved
        );


        record.setTime(
                Instant.now()
        );


        record.setX(
                x
        );


        record.setY(
                y
        );


        record.setMobilitySpeed(
                mobilitySpeed
        );


        record.setNodeDistance(
                nodeDistance
        );


        record.setBattery(
                battery
        );


        record.setCpu(
                cpu
        );


        record.setMemoryUsage(
                memoryUsage
        );


        record.setThroughput(
                throughput
        );


        record.setRssi(
                rssi
        );


        record.setSignalStrength(
                signalStrength
        );


        /*
         * Retain legacy field.
         */
        record.setSignalQuality(
                signalStrength
        );


        record.setPacketLoss(
                packetLoss
        );


        record.setLatency(
                latency
        );


        record.setQueueSize(
                queueSize
        );


        record.setTrafficLoad(
                trafficLoad
        );


        record.setLinkQuality(
                linkQuality
        );


        record.setRisk(
                risk
        );


        telemetry.save(
                record
        );


        return true;
    }


    // ============================================================
    // LINK QUALITY
    // ============================================================

    private double calculateLinkQuality(
            double signalStrength,
            double packetLoss,
            double throughput
    ) {

        double signalFactor =
                clamp(
                        signalStrength / 100.0,
                        0.0,
                        1.0
                );


        double lossFactor =
                clamp(
                        1.0 -
                                packetLoss / 100.0,
                        0.0,
                        1.0
                );


        double throughputFactor =
                clamp(
                        throughput / 100.0,
                        0.0,
                        1.0
                );


        return clamp(
                (
                        signalFactor * 0.45
                                +
                                lossFactor * 0.35
                                +
                                throughputFactor * 0.20
                ) * 100.0,

                0.0,
                100.0
        );
    }


    // ============================================================
    // LOG
    // ============================================================

    public void log(
            String text,
            String type
    ) {

        ActivityLog entry =
                new ActivityLog();


        entry.setText(
                text
        );


        entry.setType(
                type
        );


        logs.save(
                entry
        );
    }


    // ============================================================
    // ALL NODES
    // ============================================================

    public List<Node> all() {

        return nodes.findAll();
    }


    // ============================================================
    // FIND NODE
    // ============================================================

    public Optional<Node> find(
            String nodeId
    ) {

        return nodes.findByNodeId(
                nodeId
        );
    }


    // ============================================================
    // ADD NODE
    // ============================================================

    @Transactional
    public Node add(
            NodeRequest request
    ) {

        if (
                nodes.existsByNodeId(
                        request.nodeId()
                )
        ) {

            throw new IllegalArgumentException(
                    "Node ID already exists"
            );
        }


        Node node =
                new Node();


        node.setNodeId(
                request.nodeId()
        );


        node.setType(
                NodeType.valueOf(
                        request.type()
                                .trim()
                                .toUpperCase()
                                .replace(
                                        ' ',
                                        '_'
                                )
                )
        );


        NodeStatus status =
                "FAILED".equalsIgnoreCase(
                        request.status()
                )
                        ? NodeStatus.FAILED
                        : NodeStatus.ACTIVE;


        node.setStatus(
                status
        );


        node.setHealth(
                status == NodeStatus.FAILED
                        ? HealthStatus.CRITICAL
                        : HealthStatus.HEALTHY
        );


        node.setBattery(
                request.battery()
        );


        node.setCpu(
                request.cpu()
        );


        node.setX(
                request.x()
        );


        node.setY(
                request.y()
        );


        node.setThroughput(
                status == NodeStatus.FAILED
                        ? 0.0
                        : 75.0
        );


        node.setRisk(
                status == NodeStatus.FAILED
                        ? 90.0
                        : 5.0
        );


        node.setIsolated(
                status == NodeStatus.FAILED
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


        Node saved =
                nodes.saveAndFlush(
                        node
                );


        /*
         * Create initial complete telemetry sample.
         */
        createInitialTelemetry(
                saved
        );


        log(
                "Node "
                        + saved.getNodeId()
                        + " added to the virtual network",
                "info"
        );


        return saved;
    }


    // ============================================================
    // DELETE NODE
    // ============================================================

    /**
     * Permanently removes a node created from the UI.
     *
     * The dependent records are removed first to satisfy foreign-key
     * constraints:
     *
     * recovery_events
     * incidents
     * telemetry
     * nodes
     */
    @Transactional
    public Map<String, Object> delete(
            String nodeId
    ) {

        if (
                nodeId == null
                        ||
                        nodeId.isBlank()
        ) {

            throw new IllegalArgumentException(
                    "Node ID is required"
            );
        }


        String normalizedNodeId =
                nodeId.trim();


        /*
         * Find the node before any delete operation.
         */
        Node node =
                nodes.findByNodeId(
                                normalizedNodeId
                        )
                        .orElseThrow(
                                () ->
                                        new IllegalArgumentException(
                                                "Node not found: "
                                                        + normalizedNodeId
                                        )
                        );


        Long internalNodeId =
                node.getId();


        if (
                internalNodeId == null
        ) {

            throw new IllegalStateException(
                    "Node has no database ID: "
                            + normalizedNodeId
            );
        }


        /*
         * Flush pending JPA changes before native DELETE statements.
         */
        entityManager.flush();


        /*
         * 1. Delete recovery events.
         */
        entityManager
                .createNativeQuery(
                        "DELETE FROM recovery_events " +
                                "WHERE node_id = :nodeId"
                )
                .setParameter(
                        "nodeId",
                        internalNodeId
                )
                .executeUpdate();


        /*
         * 2. Delete incidents.
         */
        entityManager
                .createNativeQuery(
                        "DELETE FROM incidents " +
                                "WHERE node_id = :nodeId"
                )
                .setParameter(
                        "nodeId",
                        internalNodeId
                )
                .executeUpdate();


        /*
         * 3. Delete telemetry.
         */
        entityManager
                .createNativeQuery(
                        "DELETE FROM telemetry " +
                                "WHERE node_id = :nodeId"
                )
                .setParameter(
                        "nodeId",
                        internalNodeId
                )
                .executeUpdate();


        /*
         * 4. Finally delete the node.
         */
        entityManager
                .createNativeQuery(
                        "DELETE FROM nodes " +
                                "WHERE id = :nodeId"
                )
                .setParameter(
                        "nodeId",
                        internalNodeId
                )
                .executeUpdate();


        /*
         * Native SQL bypasses the JPA persistence context.
         * Clear it so no deleted Node remains managed in this
         * transaction.
         */
        entityManager.clear();


        log(
                "Node "
                        + normalizedNodeId
                        + " deleted from the virtual network",
                "warning"
        );


        Map<String, Object> result =
                new LinkedHashMap<>();


        result.put(
                "success",
                true
        );


        result.put(
                "nodeId",
                normalizedNodeId
        );


        result.put(
                "message",
                "Node deleted successfully"
        );


        return result;
    }


    // ============================================================
    // INITIAL TELEMETRY FOR NEW NODE
    // ============================================================

    private void createInitialTelemetry(
            Node node
    ) {

        double x =
                safe(
                        node.getX(),
                        50.0
                );


        double y =
                safe(
                        node.getY(),
                        50.0
                );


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


        double distance =
                Math.hypot(
                        x - 50.0,
                        y - 50.0
                );


        double signal =
                clamp(
                        100.0
                                - distance * 1.1
                                - risk * 0.55,
                        5.0,
                        100.0
                );


        double rssi =
                clamp(
                        -100.0
                                + signal * 0.80,
                        -100.0,
                        -20.0
                );


        double memory =
                clamp(
                        15.0
                                + cpu * 0.48,
                        5.0,
                        98.0
                );


        double packetLoss =
                clamp(
                        risk * 0.28,
                        0.0,
                        100.0
                );


        double queue =
                clamp(
                        cpu * 0.40
                                +
                                packetLoss * 0.30,
                        0.0,
                        100.0
                );


        double traffic =
                clamp(
                        20.0
                                + cpu * 0.42
                                + queue * 0.25,
                        0.0,
                        100.0
                );


        double latency =
                clamp(
                        8.0
                                + packetLoss * 1.8
                                + queue * 0.7
                                + distance * 0.12,
                        1.0,
                        500.0
                );


        double linkQuality =
                calculateLinkQuality(
                        signal,
                        packetLoss,
                        throughput
                );


        Telemetry record =
                new Telemetry();


        record.setNode(
                node
        );


        record.setTime(
                Instant.now()
        );


        record.setX(
                x
        );


        record.setY(
                y
        );


        record.setMobilitySpeed(
                0.0
        );


        record.setNodeDistance(
                distance
        );


        record.setBattery(
                battery
        );


        record.setCpu(
                cpu
        );


        record.setMemoryUsage(
                memory
        );


        record.setThroughput(
                throughput
        );


        record.setRssi(
                rssi
        );


        record.setSignalStrength(
                signal
        );


        record.setSignalQuality(
                signal
        );


        record.setPacketLoss(
                packetLoss
        );


        record.setLatency(
                latency
        );


        record.setQueueSize(
                queue
        );


        record.setTrafficLoad(
                traffic
        );


        record.setLinkQuality(
                linkQuality
        );


        record.setRisk(
                risk
        );


        telemetry.save(
                record
        );
    }


    // ============================================================
    // NETWORK SNAPSHOT
    // ============================================================

    public Map<String, Object> snapshot() {

        List<Node> networkNodes =
                nodes.findAll();


        long active =
                networkNodes.stream()
                        .filter(
                                node ->
                                        node.getStatus()
                                                == NodeStatus.ACTIVE
                                                &&
                                                !Boolean.TRUE.equals(
                                                        node.getIsolated()
                                                )
                        )
                        .count();


        long isolated =
                networkNodes.stream()
                        .filter(
                                node ->
                                        Boolean.TRUE.equals(
                                                node.getIsolated()
                                        )
                        )
                        .count();


        double avgBattery =
                networkNodes.stream()
                        .map(
                                Node::getBattery
                        )
                        .filter(
                                value ->
                                        value != null
                        )
                        .mapToDouble(
                                Double::doubleValue
                        )
                        .average()
                        .orElse(
                                0.0
                        );


        double avgCpu =
                networkNodes.stream()
                        .map(
                                Node::getCpu
                        )
                        .filter(
                                value ->
                                        value != null
                        )
                        .mapToDouble(
                                Double::doubleValue
                        )
                        .average()
                        .orElse(
                                0.0
                        );


        double avgThroughput =
                networkNodes.stream()
                        .map(
                                Node::getThroughput
                        )
                        .filter(
                                value ->
                                        value != null
                        )
                        .mapToDouble(
                                Double::doubleValue
                        )
                        .average()
                        .orElse(
                                0.0
                        );


        /*
         * Extended telemetry averages.
         */
        List<Telemetry> telemetryRecords =
                telemetry.findAll();


        double avgMemory =
                telemetryRecords.stream()
                        .map(
                                Telemetry::getMemoryUsage
                        )
                        .filter(
                                value ->
                                        value != null
                        )
                        .mapToDouble(
                                Double::doubleValue
                        )
                        .average()
                        .orElse(
                                0.0
                        );


        double avgPacketLoss =
                telemetryRecords.stream()
                        .map(
                                Telemetry::getPacketLoss
                        )
                        .filter(
                                value ->
                                        value != null
                        )
                        .mapToDouble(
                                Double::doubleValue
                        )
                        .average()
                        .orElse(
                                0.0
                        );


        double avgLatency =
                telemetryRecords.stream()
                        .map(
                                Telemetry::getLatency
                        )
                        .filter(
                                value ->
                                        value != null
                        )
                        .mapToDouble(
                                Double::doubleValue
                        )
                        .average()
                        .orElse(
                                0.0
                        );


        double avgLinkQuality =
                telemetryRecords.stream()
                        .map(
                                Telemetry::getLinkQuality
                        )
                        .filter(
                                value ->
                                        value != null
                        )
                        .mapToDouble(
                                Double::doubleValue
                        )
                        .average()
                        .orElse(
                                0.0
                        );


        double avgTrafficLoad =
                telemetryRecords.stream()
                        .map(
                                Telemetry::getTrafficLoad
                        )
                        .filter(
                                value ->
                                        value != null
                        )
                        .mapToDouble(
                                Double::doubleValue
                        )
                        .average()
                        .orElse(
                                0.0
                        );


        double packetsPerMinute =
                Math.round(
                        active * 37.0
                );


        /*
         * Map.of() supports only up to ten key/value pairs.
         */
        Map<String, Object> result =
                new LinkedHashMap<>();


        result.put(
                "running",
                true
        );


        result.put(
                "activeNodes",
                active
        );


        result.put(
                "isolatedNodes",
                isolated
        );


        result.put(
                "totalNodes",
                networkNodes.size()
        );


        result.put(
                "avgBattery",
                avgBattery
        );


        result.put(
                "avgCpu",
                avgCpu
        );


        result.put(
                "avgThroughput",
                avgThroughput
        );


        result.put(
                "avgMemory",
                avgMemory
        );


        result.put(
                "avgPacketLoss",
                avgPacketLoss
        );


        result.put(
                "avgLatency",
                avgLatency
        );


        result.put(
                "avgLinkQuality",
                avgLinkQuality
        );


        result.put(
                "avgTrafficLoad",
                avgTrafficLoad
        );


        result.put(
                "packetsPerMinute",
                packetsPerMinute
        );


        return result;
    }


    // ============================================================
    // ACTIVITY
    // ============================================================

    public List<ActivityLog> activities() {

        return logs.findTop10ByOrderByTimeDesc();
    }


    // ============================================================
    // SAFE VALUE
    // ============================================================

    private double safe(
            Double value,
            double fallback
    ) {

        if (
                value == null
                        ||
                        value.isNaN()
                        ||
                        value.isInfinite()
        ) {

            return fallback;
        }


        return value;
    }


    // ============================================================
    // CLAMP
    // ============================================================

    private double clamp(
            double value,
            double minimum,
            double maximum
    ) {

        return Math.max(
                minimum,
                Math.min(
                        maximum,
                        value
                )
        );
    }


    // ============================================================
    // ERROR MESSAGE
    // ============================================================

    private String safeMessage(
            Exception error,
            String fallback
    ) {

        if (
                error == null
                        ||
                        error.getMessage() == null
                        ||
                        error.getMessage().isBlank()
        ) {

            return fallback;
        }


        return error.getMessage();
    }
}