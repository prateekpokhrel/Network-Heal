package com.neuroheal.controller;

import com.neuroheal.dto.HistoryResponse;
import com.neuroheal.dto.NodeRequest;
import com.neuroheal.dto.PredictionResponse;
import com.neuroheal.entity.ActivityLog;
import com.neuroheal.entity.HealthStatus;
import com.neuroheal.entity.Incident;
import com.neuroheal.entity.Node;
import com.neuroheal.entity.NodeStatus;
import com.neuroheal.entity.RecoveryEvent;
import com.neuroheal.service.NetworkService;
import com.neuroheal.service.SimulationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ApiController {

    private final NetworkService network;
    private final SimulationService simulation;

    public ApiController(
            NetworkService network,
            SimulationService simulation
    ) {
        this.network = network;
        this.simulation = simulation;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "status",
                "UP",
                "service",
                "neuroheal-backend"
        );
    }

    @GetMapping("/network")
    public Map<String, Object> network() {

        network.seed();

        List<Node> nodes =
                network.all();

        List<Map<String, String>> links =
                new ArrayList<>();

        for (int a = 0; a < nodes.size(); a++) {

            for (int b = a + 1; b < nodes.size(); b++) {

                Node source =
                        nodes.get(a);

                Node target =
                        nodes.get(b);

                if (
                        source.getX() == null ||
                                source.getY() == null ||
                                target.getX() == null ||
                                target.getY() == null
                ) {
                    continue;
                }

                double distance =
                        Math.hypot(
                                source.getX() -
                                        target.getX(),
                                source.getY() -
                                        target.getY()
                        );

                boolean sourceAvailable =
                        source.getStatus() ==
                                NodeStatus.ACTIVE
                                &&
                                !Boolean.TRUE.equals(
                                        source.getIsolated()
                                );

                boolean targetAvailable =
                        target.getStatus() ==
                                NodeStatus.ACTIVE
                                &&
                                !Boolean.TRUE.equals(
                                        target.getIsolated()
                                );

                if (
                        distance <= 38.0
                                &&
                                sourceAvailable
                                &&
                                targetAvailable
                ) {

                    links.add(
                            Map.of(
                                    "source",
                                    source.getNodeId(),
                                    "target",
                                    target.getNodeId(),
                                    "status",
                                    "ACTIVE"
                            )
                    );
                }
            }
        }

        Map<String, Object> response =
                new LinkedHashMap<>(
                        network.snapshot()
                );

        response.put(
                "nodes",
                nodes
        );

        response.put(
                "links",
                links
        );

        return response;
    }

    @GetMapping("/nodes")
    public List<Node> nodes() {

        network.seed();

        return network.all();
    }

    @PostMapping("/nodes")
    public ResponseEntity<Node> add(
            @Valid @RequestBody NodeRequest request
    ) {

        Node created =
                network.add(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(created);
    }


    @DeleteMapping("/nodes/{nodeId}")
    public ResponseEntity<Map<String, Object>> deleteNode(
            @PathVariable String nodeId
    ) {

        if (
                nodeId == null ||
                        nodeId.isBlank()
        ) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Node ID is required"
            );
        }


        try {
            Map<String, Object> result = network.delete(nodeId.trim());
            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException error) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    error.getMessage(),
                    error
            );
        } catch (IllegalStateException error) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    error.getMessage(),
                    error
            );
        }
    }


    @PostMapping("/ai/predict")
    public PredictionResponse predict() {

        try {
            return simulation.predict();
        } catch (IllegalStateException error) {

            String message = error.getMessage();

            /*
             * No eligible node is a valid simulation state, not a server
             * crash. Return 409 so the frontend can show a useful message.
             * Do not mask unrelated AI/database failures as conflicts.
             */
            if (message != null
                    && message.startsWith(
                    "No eligible node available for AI prediction"
            )) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        message,
                        error
                );
            }

            throw error;
        }
    }

    @GetMapping("/history")
    public List<HistoryResponse> history() {

        return simulation.history();
    }

    @GetMapping("/incidents")
    public List<Incident> incidents() {

        return simulation.incidents();
    }

    @GetMapping("/recovery")
    public List<RecoveryEvent> recovery() {

        return simulation.recoveries();
    }

    @PostMapping("/operator/repair/{nodeId}")
    public ResponseEntity<HistoryResponse> repair(
            @PathVariable String nodeId
    ) {
        if (nodeId == null || nodeId.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Node ID is required"
            );
        }

        try {
            /*
             * IMPORTANT:
             * Delegate to SimulationService.repair(). That method reloads
             * the current incident and Node in a fresh transaction, serializes
             * repair against this service's telemetry/recovery jobs, retries
             * optimistic-lock conflicts, and verifies the committed outcome.
             *
             * Do not call recoverInternal() directly from the controller:
             * doing so bypasses the transaction/retry protection.
             */
            HistoryResponse result = simulation.repair(nodeId.trim());
            return ResponseEntity.ok(result);

        } catch (IllegalArgumentException error) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    error.getMessage(),
                    error
            );
        } catch (IllegalStateException error) {
            String message = error.getMessage() == null
                    ? "Operator repair could not be completed."
                    : error.getMessage();

            HttpStatus status = message.toLowerCase().contains("not permitted")
                    ? HttpStatus.FORBIDDEN
                    : HttpStatus.CONFLICT;

            throw new ResponseStatusException(status, message, error);
        }
    }

    @GetMapping("/activity")
    public List<ActivityLog> activity() {

        return network.activities();
    }

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard() {

        Map<String, Object> response =
                new LinkedHashMap<>(
                        network.snapshot()
                );

        long activeIncidents =
                simulation
                        .incidents()
                        .stream()
                        .filter(
                                incident ->
                                        !"Recovered"
                                                .equalsIgnoreCase(
                                                        incident.getStatus()
                                                )
                        )
                        .count();

        response.put(
                "activeIncidents",
                activeIncidents
        );

        response.put(
                "recentActivity",
                network.activities()
        );

        response.put(
                "recentHistory",
                simulation
                        .history()
                        .stream()
                        .limit(10)
                        .toList()
        );

        return response;
    }

    @GetMapping("/analytics")
    public Map<String, Object> analytics() {

        List<Node> nodes =
                network.all();

        List<Incident> incidents =
                simulation.incidents();

        long recovered =
                incidents
                        .stream()
                        .filter(
                                incident ->
                                        "Recovered"
                                                .equalsIgnoreCase(
                                                        incident.getStatus()
                                                )
                        )
                        .count();

        long aiSelfHealing =
                incidents
                        .stream()
                        .filter(
                                incident ->
                                        "AI Self-Healing"
                                                .equals(
                                                        incident.getRecoveryResult()
                                                )
                        )
                        .count();

        long operatorRepair =
                incidents
                        .stream()
                        .filter(
                                incident ->
                                        "Operator Repair"
                                                .equals(
                                                        incident.getRecoveryResult()
                                                )
                        )
                        .count();

        long healthy =
                nodes
                        .stream()
                        .filter(
                                node ->
                                        node.getHealth()
                                                == HealthStatus.HEALTHY
                        )
                        .count();

        long atRisk =
                nodes
                        .stream()
                        .filter(
                                node ->
                                        node.getHealth()
                                                == HealthStatus.AT_RISK
                        )
                        .count();

        long critical =
                nodes
                        .stream()
                        .filter(
                                node ->
                                        node.getHealth()
                                                == HealthStatus.CRITICAL
                        )
                        .count();

        long mediumFaults =
                incidents
                        .stream()
                        .filter(
                                incident ->
                                        "Medium"
                                                .equalsIgnoreCase(
                                                        incident.getSeverity()
                                                )
                        )
                        .count();

        long criticalFaults =
                incidents
                        .stream()
                        .filter(
                                incident ->
                                        "Critical"
                                                .equalsIgnoreCase(
                                                        incident.getSeverity()
                                                )
                        )
                        .count();

        double averageProbability =
                incidents
                        .stream()
                        .filter(
                                incident ->
                                        incident
                                                .getPredictionProbability()
                                                != null
                        )
                        .mapToDouble(
                                Incident::getPredictionProbability
                        )
                        .average()
                        .orElse(0.0);

        double successRate =
                incidents.isEmpty()
                        ? 0.0
                        : recovered * 100.0 /
                        incidents.size();

        return Map.of(
                "network",
                network.snapshot(),

                "nodes",
                Map.of(
                        "total",
                        nodes.size(),

                        "healthy",
                        healthy,

                        "atRisk",
                        atRisk,

                        "critical",
                        critical
                ),

                "faults",
                Map.of(
                        "total",
                        incidents.size(),

                        "medium",
                        mediumFaults,

                        "critical",
                        criticalFaults
                ),

                "aiPrediction",
                Map.of(
                        "predictions",
                        incidents.size(),

                        "averageProbability",
                        averageProbability
                ),

                "recovery",
                Map.of(
                        "recovered",
                        recovered,

                        "pending",
                        incidents.size() -
                                recovered,

                        "aiSelfHealing",
                        aiSelfHealing,

                        "operatorRepair",
                        operatorRepair,

                        "successRate",
                        successRate
                )
        );
    }
}