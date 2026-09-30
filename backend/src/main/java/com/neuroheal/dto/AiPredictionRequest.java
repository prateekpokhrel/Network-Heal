package com.neuroheal.dto;

import java.util.List;
import java.util.Map;

/**
 * Complete Java -> Python AI inference contract.
 *
 * The backend sends live simulator telemetry plus topology/recovery
 * context. The actual injected fault label is NOT included as a model
 * feature; it is retained separately in SimulationService as ground truth.
 */
public record AiPredictionRequest(

        String nodeId,
        String nodeType,

        // Position/mobility.
        double x,
        double y,
        double speed,

        // Core telemetry.
        double batteryLevel,
        double cpuUsage,
        double memoryUsage,
        double signalStrength,
        double packetLoss,
        double latency,
        double throughput,
        double queueSize,
        double trafficLoad,
        // Link quality is sent on the telemetry/dashboard 0-100 scale.
        double linkQuality,
        double mobilitySpeed,
        double nodeDistance,
        double risk,

        // Recovery-engine topology context.
        int neighborCount,
        int alternativeRoutes,
        double alternativeRouteQuality,
        double currentTrafficLoad,
        double previousRecoveryHistory,

        boolean active,
        String status,
        String timestamp,

        // Optional historical link states for LSTM.
        List<Map<String, Object>> history,

        // Simulator metadata. Never used as a trained feature.
        boolean latentFault
) {
}
