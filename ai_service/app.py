from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from config import CORS_ORIGINS, HOST, PORT

from schemas.prediction import (
    FailurePredictionRequest,
    HealingVerificationRequest,
    IsolationRequest,
    LSTMRequest,
    PredictAllRequest,
    PredictionRequest,
    RecoveryRequest,
    ReintegrationRequest,
    RepairResultRequest,
)

from services.isolation_service import detect_anomaly
from services.lstm_service import predict_link_quality
from services.orchestrator import (
    evaluate_node,
    reintegration_plan,
    verify_healing,
)
from services.random_forest_service import predict_failure
from services.recovery_service import predict_recovery
from services.retraining_service import retrain_models
from services.xgboost_service import predict_fault


app = FastAPI(
    title="AI-Powered Self-Healing Mesh Network AI Service",
    version="3.1.0",
    description=(
        "Integrated MANET AI inference service: failure prediction, "
        "fault classification, anomaly detection, future link prediction, "
        "recoverability assessment, autonomous recovery decision and "
        "operator escalation."
    ),
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "service": "MANET AI Service",
        "version": "3.1.0",
        "status": "running",
        "architecture": "FastAPI + trained ML inference",
        "models": [
            "Random Forest",
            "XGBoost",
            "Isolation Forest",
            "LSTM",
            "Recoverability Engine",
        ],
        "workflow": [
            "live telemetry",
            "failure prediction",
            "fault classification",
            "anomaly detection",
            "future link prediction",
            "recoverability assessment",
            "AI Recoverable",
            "Human Intervention Required",
            "backend recovery execution",
        ],
        "recovery_branches": {
            "ai": [
                "REROUTE",
                "ISOLATE_NODE",
                "RESTART_SERVICE",
                "ROLLBACK_CONFIGURATION",
            ],
            "operator": [
                "NOTIFY_OPERATOR",
            ],
        },
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "MANET AI Service",
        "timestamp": datetime.now(
            timezone.utc
        ).isoformat(),
    }


@app.get("/ready")
def ready():
    return {
        "ready": True,
        "models_loaded": True,
        "fault_prediction": True,
        "fault_classification": True,
        "anomaly_detection": True,
        "link_prediction": True,
        "recoverability_decision": True,
        "ai_recovery_branch": True,
        "operator_branch": True,
        "health_verification": True,
        "reintegration": True,
    }


@app.post("/api/v1/predictions/evaluate")
def evaluate(
        request: PredictionRequest,
):
    try:
        return evaluate_node(request)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"AI evaluation failed: {error}",
        ) from error


@app.post("/api/v1/ai/predict")
def predict(
        request: PredictionRequest,
):
    """
    Primary endpoint used by Spring Boot.

    Returns BOTH possible recovery branches:
      - AI Recoverable
      - Human Intervention Required
    """

    try:
        result = evaluate_node(request)

        return {
            "nodeId": result["node_id"],

            "faultType":
                result["fault_type"],

            "faultTypeForEngine":
                result.get(
                    "fault_type_for_engine",
                    "NORMAL",
                ),

            "severity":
                result["severity"],

            "probability":
                result["prediction_probability"],

            "failureProbability":
                result["failure_probability"],

            "recoverabilityScore":
                result.get(
                    "recoverability_score",
                    100.0,
                ),

            "aiCanHeal":
                result["ai_recovery_available"],

            "aiRecoveryAvailable":
                result["ai_recovery_available"],

            "operatorActionRequired":
                result["operator_action_required"],

            "recoveryDecision":
                result["recovery_decision"],

            "recommendedAction":
                result["recommended_action"],

            "model":
                result.get(
                    "model",
                    "MANET AI Pipeline",
                ),

            "incidentRequired":
                result["incident_required"],

            "visualState":
                result["visual_state"],

            "isolated":
                result["isolated"],

            "recoveryPriority":
                result["recovery_priority"],

            "models":
                result["models"],

            "supportingTelemetry":
                result["supporting_telemetry"],

            "recovery":
                result["recovery"],
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"AI prediction failed: {error}",
        ) from error


@app.post("/api/v1/recovery/decide")
def recovery(
        request: RecoveryRequest,
):
    try:
        return predict_recovery(request)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Recovery decision failed: {error}",
        ) from error


@app.post("/api/v1/recovery/verify")
def verify(
        request: HealingVerificationRequest,
):
    try:
        return verify_healing(request)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Health verification failed: {error}",
        ) from error


@app.post("/api/v1/recovery/reintegrate")
def reintegrate(
        request: ReintegrationRequest,
):
    try:
        return reintegration_plan(request)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Reintegration failed: {error}",
        ) from error


@app.post("/api/v1/operator/repair-result")
def operator_repair(
        request: RepairResultRequest,
):
    repaired = (
            request.repair_status.upper()
            in {
                "REPAIRED",
                "HEALED",
            }
    )

    return {
        "node_id": request.node_id,
        "incident_id": request.incident_id,
        "repair_status": request.repair_status,
        "repair_source": request.repair_source,
        "repair_notes": request.repair_notes,
        "next_step": (
            "VERIFY_HEALTH_THEN_REINTEGRATE"
            if repaired
            else "KEEP_INCIDENT_OPEN"
        ),
    }


# ============================================================
# INDIVIDUAL MODEL ENDPOINTS
# ============================================================

@app.post("/ai/random-forest")
def random_forest(
        request: FailurePredictionRequest,
):
    return predict_failure(request)


@app.post("/ai/xgboost")
def xgboost(
        request: FailurePredictionRequest,
):
    return predict_fault(request)


@app.post("/ai/lstm")
def lstm(
        request: LSTMRequest,
):
    return predict_link_quality(request)


@app.post("/ai/isolation")
def isolation(
        request: IsolationRequest,
):
    return detect_anomaly(request)


@app.post("/ai/recovery")
def recovery_legacy(
        request: RecoveryRequest,
):
    return predict_recovery(request)


@app.post("/ai/retrain")
def retrain(
        payload: dict,
):
    return retrain_models(payload)


@app.post("/ai/predict-all")
def predict_all(
        request: PredictAllRequest,
):
    return {
        "node_id":
            request.failure.node_id,

        "random_forest":
            predict_failure(
                request.failure
            ),

        "xgboost":
            predict_fault(
                request.failure
            ),

        "isolation_forest":
            detect_anomaly(
                request.isolation
            ),
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app:app",
        host=HOST,
        port=PORT,
        reload=False,
    )
