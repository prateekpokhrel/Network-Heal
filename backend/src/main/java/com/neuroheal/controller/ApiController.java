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
import com.neuroheal.repository.ActivityLogRepository;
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
    private final ActivityLogRepository activityLogs;

    public ApiController(
            NetworkService network,
            SimulationService simulation,
            ActivityLogRepository activityLogs
    ) {
        this.network = network;
        this.simulation = simulation;
        this.activityLogs = activityLogs;
    }


    // ============================================================
    // HEALTH
    // ============================================================

    @GetMapping("/health")
    public Map<String, Object> health() {

        return Map.of(
                "status",
                "UP",

                "service",
                "neuroheal-backend"
        );
    }


    // ============================================================
    // NETWORK
    // ============================================================

    @GetMapping("/network")
    public Map<String, Object> network() {

        /*
         * seed() is now a no-op.
         * Nodes are created only through POST /api/nodes.
         */
        network.seed();


        List<Node> nodes =
                network.all();


        List<Map<String, String>> links =
                new ArrayList<>();


        for (
                int a = 0;
                a < nodes.size();
                a++
        ) {

            for (
                    int b = a + 1;
                    b < nodes.size();
                    b++
            ) {

                Node source =
                        nodes.get(a);


                Node target =
                        nodes.get(b);


                if (
                        source.getX() == null
                                ||
                                source.getY() == null
                                ||
                                target.getX() == null
                                ||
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


    // ============================================================
    // NODES
    // ============================================================

    @GetMapping("/nodes")
    public List<Node> nodes() {

        /*
         * seed() intentionally does nothing.
         */
        network.seed();

        return network.all();
    }


    @PostMapping("/nodes")
    public ResponseEntity<Node> add(
            @Valid @RequestBody NodeRequest request
    ) {

        Node created =
                network.add(
                        request
                );


        return ResponseEntity
                .status(
                        HttpStatus.CREATED
                )
                .body(
                        created
                );
    }


    /*
     * ============================================================
     * DELETE NODE
     *
     * DELETE /api/nodes/{nodeId}
     * ============================================================
     */
    @DeleteMapping("/nodes/{nodeId}")
    public ResponseEntity<Map<String, Object>> deleteNode(
            @PathVariable String nodeId
    ) {

        if (
                nodeId == null
                        ||
                        nodeId.isBlank()
        ) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Node ID is required"
            );
        }


        String normalizedNodeId =
                nodeId.trim();


        Map<String, Object> result =
                network.delete(
                        normalizedNodeId
                );


        return ResponseEntity.ok(
                result
        );
    }


    // ============================================================
    // AI PREDICTION
    // ============================================================

    @PostMapping("/ai/predict")
    public PredictionResponse predict() {

        return simulation.predict();
    }


    // ============================================================
    // ACTIVITY
    // ============================================================

    @GetMapping("/activity")
    public List<ActivityLog> activity() {

        return activityLogs.findTop10ByOrderByTimeDesc();
    }


    // ============================================================
    // DASHBOARD
    // ============================================================

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard() {

        Map<String, Object> response =
                new LinkedHashMap<>();

        response.put(
                "recentActivity",
                activityLogs.findTop10ByOrderByTimeDesc()
        );

        return response;
    }


    // ============================================================
    // HISTORY
    // ============================================================

    @GetMapping("/history")
    public List<HistoryResponse> history() {

        return simulation.history();
    }


    // ============================================================
    // INCIDENTS
    // ============================================================

    @GetMapping("/incidents")
    public List<Incident> incidents() {

        return simulation.incidents();
    }


    // ============================================================
    // RECOVERY
    // ============================================================

    @GetMapping("/recovery")
    public List<RecoveryEvent> recovery() {

        return simulation.recoveries();
    }


    // ============================================================
    // OPERATOR REPAIR
    // ============================================================

    @PostMapping(
            "/operator/repair/{nodeId}"
    )
    public HistoryResponse repair(
            @PathVariable String nodeId
    ) {

        if (nodeId == null || nodeId.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Node ID is required"
            );
        }

        try {
            // Always use the transactional/retry-safe service path.
            // It also validates that the active incident is one of the
            // four operator-owned fault classes.
            return simulation.repair(nodeId.trim());
        } catch (IllegalArgumentException error) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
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
}