package com.neuroheal.dto;

import java.util.Map;

/**
 * Complete Python -> Java AI inference result.
 *
 * Severity and recoverability are intentionally separate:
 *   severity          = how serious the detected fault is
 *   recoveryDecision  = AI Recoverable OR Human Intervention Required
 */
public record AiPredictionResult(

        String faultType,
        String severity,

        // Overall prediction/confidence exposed by the AI pipeline.
        double probability,

        // RF output.
        double failureProbability,

        // Recoverability Engine output.
        double recoverabilityScore,
        String recoveryDecision,
        String recommendedAction,

        // Explicit branch flags.
        boolean aiCanHeal,
        boolean aiRecoveryAvailable,
        boolean operatorActionRequired,

        // Human-readable explanation.
        String rationale,

        // Model/version metadata.
        String model,
        String modelVersion,

        // Raw Recovery Engine output when available.
        Map<String, Object> recovery,

        // Full model outputs when available.
        Map<String, Object> models
) {
}
