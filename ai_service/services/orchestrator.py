from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List

from config import (
    CRITICAL_ANOMALY_THRESHOLD,
    CRITICAL_BATTERY,
    CRITICAL_CPU,
    CRITICAL_PACKET_LOSS,
    CRITICAL_THRESHOLD,
    MEDIUM_BATTERY,
    MEDIUM_CPU,
    MEDIUM_PACKET_LOSS,
    MEDIUM_THRESHOLD,
)

from schemas.prediction import (
    HealingVerificationRequest,
    PredictionRequest,
    RecoveryRequest,
    ReintegrationRequest,
)

from services.isolation_service import detect_anomaly
from services.lstm_service import predict_link_quality
from services.random_forest_service import predict_failure
from services.recovery_service import predict_recovery
from services.xgboost_service import predict_fault


# These are the classes actually present in the trained XGBoost artifact.
FAULT_LABELS = {
    "NORMAL",
    "LOW_BATTERY",
    "NODE_FAILURE",
    "HIGH_CPU",
    "HIGH_LATENCY",
    "HIGH_PACKET_LOSS",
    "LINK_FAILURE",
    "RADIO_INTERFERENCE",
    "CHANNEL_CONGESTION",
    "ROUTE_FAILURE",
    "BATTERY_HARDWARE_DEGRADATION",
}


FAULT_DISPLAY_NAMES = {
    "LOW_BATTERY": "Low battery",
    "BATTERY_HARDWARE_DEGRADATION": "Battery hardware degradation",
    "NODE_FAILURE": "Node failure",
    "HIGH_CPU": "CPU overload",
    "HIGH_LATENCY": "High latency",
    "ROUTE_FAILURE": "Route failure",
    "HIGH_PACKET_LOSS": "High packet loss",
    "LINK_FAILURE": "Link failure",
    "RADIO_INTERFERENCE": "Radio interference",
    "CHANNEL_CONGESTION": "Channel congestion",
    "CONGESTION": "Congestion",
    "PACKET_LOSS": "Packet loss",
    "SIGNAL_LOSS": "Signal loss",
    "HIGH_MEMORY": "High memory",
    "BATTERY_DEGRADATION": "Battery degradation",
    "NORMAL": "Normal",
}


# The Recovery Engine was trained with a slightly different vocabulary.
# This maps XGBoost classes to the closest trained Recovery Engine label.
RECOVERY_FAULT_MAP = {
    "LOW_BATTERY": "LOW_BATTERY",
    "BATTERY_HARDWARE_DEGRADATION": "BATTERY_HARDWARE_DEGRADATION",
    "BATTERY_DEGRADATION": "BATTERY_HARDWARE_DEGRADATION",
    "NODE_FAILURE": "NODE_FAILURE",
    "HIGH_CPU": "HIGH_CPU",
    "HIGH_LATENCY": "HIGH_LATENCY",
    "ROUTE_FAILURE": "ROUTE_FAILURE",
    "HIGH_PACKET_LOSS": "PACKET_LOSS",
    "LINK_FAILURE": "LINK_FAILURE",
    "RADIO_INTERFERENCE": "SIGNAL_LOSS",
    "CHANNEL_CONGESTION": "CONGESTION",
    "NORMAL": "NORMAL",
}


# NeuroHeal healing ownership is explicit and deterministic.
OPERATOR_FAULTS = {
    "LOW_BATTERY",
    "BATTERY_DEGRADATION",
    "BATTERY_HARDWARE_DEGRADATION",
    "NODE_FAILURE",
}

AI_FAULTS = {
    "LINK_FAILURE",
    "ROUTE_FAILURE",
    "CONGESTION",
    "PACKET_LOSS",
    "SIGNAL_LOSS",
    "HIGH_CPU",
    "HIGH_MEMORY",
    "HIGH_LATENCY",
}

FAULT_CANONICAL_MAP = {
    "CHANNEL_CONGESTION": "CONGESTION",
    "HIGH_PACKET_LOSS": "PACKET_LOSS",
    "RADIO_INTERFERENCE": "SIGNAL_LOSS",
    "BATTERY_DEGRADATION": "BATTERY_DEGRADATION",
}


def _timestamp(value: Any) -> Any:
    if value in (None, "", 0):
        return datetime.now(timezone.utc).isoformat()

    return value


def _numeric_node_id(node_id: Any) -> int:
    text = str(node_id)

    digits = "".join(
        character
        for character in text
        if character.isdigit()
    )

    if digits:
        return int(digits)

    # Stable enough for a process-local inference request.
    return abs(hash(text)) % 1_000_000


def _safe_number(value: Any, default: float = 0.0) -> float:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return default

    if number != number:
        return default

    return number


def _clamp(
        value: float,
        lower: float,
        upper: float,
) -> float:
    return max(
        lower,
        min(
            upper,
            value,
        ),
    )


def _normalise_unit_interval(value: Any) -> float:
    number = _safe_number(value, 0.0)

    if number > 1.0:
        number /= 100.0

    return _clamp(
        number,
        0.0,
        1.0,
    )


def _anomaly_as_unit_interval(
        result: Dict[str, Any],
) -> float:
    """
    Isolation Forest artifacts in the project have returned both:
      - negative/positive raw anomaly scores
      - explicit anomalous/normal status.

    Recovery Engine requires 0-1. Use the explicit status as the
    strongest signal and normalize the score without passing negative
    values into Pydantic.
    """

    raw = _safe_number(
        result.get("anomaly_score"),
        0.0,
    )

    status = str(
        result.get(
            "anomaly_status",
            "",
        )
    ).strip().lower()

    if raw > 1.0:
        raw /= 100.0

    raw = _clamp(
        raw,
        0.0,
        1.0,
    )

    if status == "anomalous":
        return max(
            0.60,
            raw,
        )

    return raw


def _failure_request(request: PredictionRequest):
    """
    Exact feature vector expected by the RF artifact:
      node_id, x, y, speed, battery_level, cpu_usage,
      memory_usage, signal_strength, packet_loss, latency.

    XGBoost also consumes this object and derives the timestamp
    components it was trained with.
    """

    telemetry = request.telemetry

    memory_usage = (
        telemetry.memory_usage
        if telemetry.memory_usage is not None
        else (
            telemetry.memory
            if telemetry.memory is not None
            else 0.0
        )
    )

    return type(
        "FailureRequest",
        (),
        {
            "node_id": _numeric_node_id(
                request.node_id
            ),
            "x": telemetry.x,
            "y": telemetry.y,
            "speed": telemetry.mobility_speed,
            "battery_level": telemetry.battery_level,
            "cpu_usage": telemetry.cpu_usage,
            "memory_usage": memory_usage,
            "signal_strength": telemetry.signal_strength,
            "packet_loss": telemetry.packet_loss,
            "latency": telemetry.latency,
            "active": request.active,
            "timestamp": _timestamp(
                request.timestamp
            ),
            "model_dump": lambda self: {
                "node_id": _numeric_node_id(
                    request.node_id
                ),
                "x": telemetry.x,
                "y": telemetry.y,
                "speed": telemetry.mobility_speed,
                "battery_level": telemetry.battery_level,
                "cpu_usage": telemetry.cpu_usage,
                "memory_usage": memory_usage,
                "signal_strength": telemetry.signal_strength,
                "packet_loss": telemetry.packet_loss,
                "latency": telemetry.latency,
                "active": request.active,
                "timestamp": _timestamp(
                    request.timestamp
                ),
            },
        },
    )()


def _isolation_request(request: PredictionRequest):
    telemetry = request.telemetry

    return type(
        "IsolationRequest",
        (),
        {
            "node_id": request.node_id,
            "cpu": telemetry.cpu_usage,
            "memory": (
                telemetry.memory
                if telemetry.memory is not None
                else telemetry.memory_usage
            ),
            "battery": telemetry.battery_level,
            "rssi": (
                telemetry.rssi
                if telemetry.rssi is not None
                else telemetry.signal_strength
            ),
            "packet_loss": telemetry.packet_loss,
            "latency": telemetry.latency,
            "throughput": telemetry.throughput,
            "queue_size": telemetry.queue_size,
            "traffic_load": (
                telemetry.traffic_load
                if telemetry.traffic_load > 0
                else request.current_traffic_load
            ),
            "link_quality": telemetry.link_quality,
            "mobility_speed": (
                telemetry.mobility_speed
                if telemetry.mobility_speed > 0
                else telemetry.speed
            ),
        },
    )()


def _history_rows(
        request: PredictionRequest,
) -> List[Dict[str, float]]:

    telemetry = request.telemetry

    if request.history:
        rows = request.history[-5:]
        normalized: List[Dict[str, float]] = []

        for row in rows:
            source = (
                row.get("telemetry", row)
                if isinstance(row, dict)
                else {}
            )

            link_quality = _normalise_unit_interval(
                source.get(
                    "link_quality",
                    telemetry.link_quality,
                )
            )

            normalized.append(
                {
                    "rssi": _safe_number(
                        source.get(
                            "rssi",
                            source.get(
                                "signal_strength",
                                telemetry.rssi
                                if telemetry.rssi is not None
                                else telemetry.signal_strength,
                            ),
                        )
                    ),
                    "packet_loss": _safe_number(
                        source.get(
                            "packet_loss",
                            telemetry.packet_loss,
                        )
                    ),
                    "latency": _safe_number(
                        source.get(
                            "latency",
                            telemetry.latency,
                        )
                    ),
                    "throughput": _safe_number(
                        source.get(
                            "throughput",
                            telemetry.throughput,
                        )
                    ),
                    "link_quality": link_quality,
                    "node_distance": _safe_number(
                        source.get(
                            "node_distance",
                            telemetry.node_distance,
                        )
                    ),
                    "mobility_speed": _safe_number(
                        source.get(
                            "mobility_speed",
                            source.get(
                                "speed",
                                telemetry.mobility_speed,
                            ),
                        )
                    ),
                }
            )

        while len(normalized) < 5:
            normalized.insert(
                0,
                normalized[0],
            )

        return normalized[-5:]

    current = {
        "rssi": _safe_number(
            telemetry.rssi
            if telemetry.rssi is not None
            else telemetry.signal_strength
        ),
        "packet_loss": _safe_number(
            telemetry.packet_loss
        ),
        "latency": _safe_number(
            telemetry.latency
        ),
        "throughput": _safe_number(
            telemetry.throughput
        ),
        "link_quality": _normalise_unit_interval(
            telemetry.link_quality
        ),
        "node_distance": _safe_number(
            telemetry.node_distance
        ),
        "mobility_speed": _safe_number(
            telemetry.mobility_speed
        ),
    }

    return [
        dict(current),
        dict(current),
        dict(current),
        dict(current),
        dict(current),
    ]


def _lstm_request(request: PredictionRequest):
    rows = _history_rows(request)
    sequence = []

    for row in rows[-5:]:
        sequence.append(
            type(
                "LSTMTimeStep",
                (),
                {
                    "rssi": _safe_number(
                        row["rssi"]
                    ),
                    "packet_loss": _safe_number(
                        row["packet_loss"]
                    ),
                    "latency": _safe_number(
                        row["latency"]
                    ),
                    "throughput": _safe_number(
                        row["throughput"]
                    ),
                    "link_quality":
                        _normalise_unit_interval(
                            row["link_quality"]
                        ),
                    "node_distance": _safe_number(
                        row["node_distance"]
                    ),
                    "mobility_speed":
                        _safe_number(
                            row["mobility_speed"]
                        ),
                },
            )()
        )

    return type(
        "LSTMRequest",
        (),
        {
            "node_id": request.node_id,
            "sequence": sequence,
        },
    )()


def _severity(
        request: PredictionRequest,
        random_forest: Dict[str, Any],
        xgboost: Dict[str, Any],
        isolation_forest: Dict[str, Any],
        lstm: Dict[str, Any] | None,
):
    telemetry = request.telemetry

    failure_probability = _safe_number(
        random_forest.get(
            "failure_probability",
            0.0,
        )
    )

    anomaly_score = _anomaly_as_unit_interval(
        isolation_forest
    )

    fault = str(
        xgboost.get(
            "fault_prediction",
            "NORMAL",
        )
    ).upper()

    future_risk = _safe_number(
        (lstm or {}).get(
            "failure_risk",
            0.0,
        )
    )

    critical_signals = sum(
        [
            failure_probability >= CRITICAL_THRESHOLD,
            anomaly_score >= CRITICAL_ANOMALY_THRESHOLD,
            future_risk >= 0.75,
            telemetry.packet_loss >= CRITICAL_PACKET_LOSS,
            telemetry.battery_level <= CRITICAL_BATTERY,
            telemetry.cpu_usage >= CRITICAL_CPU,
            fault == "NODE_FAILURE",
            fault == "LINK_FAILURE",
            ]
    )

    medium_signals = sum(
        [
            failure_probability >= MEDIUM_THRESHOLD,
            future_risk >= 0.40,
            telemetry.packet_loss >= MEDIUM_PACKET_LOSS,
            telemetry.battery_level <= MEDIUM_BATTERY,
            telemetry.cpu_usage >= MEDIUM_CPU,
            fault != "NORMAL",
            str(
                isolation_forest.get(
                    "anomaly_status",
                    "",
                )
            ).lower()
            == "anomalous",
            ]
    )

    if critical_signals >= 1:
        return (
            "CRITICAL",
            critical_signals,
            medium_signals,
        )

    if medium_signals >= 1:
        return (
            "MEDIUM",
            critical_signals,
            medium_signals,
        )

    return (
        "NORMAL",
        critical_signals,
        medium_signals,
    )


def _health_score(
        request: PredictionRequest,
        failure_probability: float,
        anomaly_score: float,
) -> float:
    telemetry = request.telemetry

    score = (
            0.30
            * (
                    100.0
                    - _clamp(
                failure_probability,
                0.0,
                1.0,
            )
                    * 100.0
            )
            + 0.20 * telemetry.battery_level
            + 0.15 * (
                    100.0 - telemetry.cpu_usage
            )
            + 0.15 * (
                    100.0
                    - min(
                telemetry.packet_loss,
                100.0,
            )
            )
            + 0.10 * telemetry.link_quality
            + 0.10 * (
                    100.0
                    - _clamp(
                anomaly_score,
                0.0,
                1.0,
            )
                    * 100.0
            )
    )

    return round(
        _clamp(
            score,
            0.0,
            100.0,
        ),
        2,
    )


def _prediction_probability(
        random_forest: Dict[str, Any],
        lstm: Dict[str, Any] | None,
        xgboost: Dict[str, Any],
        isolation_forest: Dict[str, Any],
) -> float:

    values = [
        _clamp(
            _safe_number(
                random_forest.get(
                    "failure_probability",
                    0.0,
                )
            ),
            0.0,
            1.0,
        ),
        _clamp(
            _safe_number(
                (lstm or {}).get(
                    "failure_risk",
                    0.0,
                )
            ),
            0.0,
            1.0,
        ),
        _clamp(
            _safe_number(
                xgboost.get(
                    "fault_probability",
                    0.0,
                )
            ),
            0.0,
            1.0,
        ),
        _anomaly_as_unit_interval(
            isolation_forest
        ),
    ]

    return round(
        max(values),
        6,
    )


def _strong_telemetry_fault(
        request: PredictionRequest,
) -> str | None:
    """
    Safety reconciliation only.

    The trained XGBoost model remains the primary classifier. When it
    returns NORMAL but the live telemetry contains an unmistakable
    fault signature, this function prevents a dangerous false-normal
    result from reaching the recovery layer.
    """

    telemetry = request.telemetry

    if (
            telemetry.throughput <= 8.0
            and telemetry.link_quality <= 12.0
            and (
            request.risk is not None
            and request.risk >= 80.0
    )
    ):
        return "NODE_FAILURE"

    if telemetry.battery_level <= 20.0:
        return "LOW_BATTERY"

    if telemetry.cpu_usage >= 90.0:
        return "HIGH_CPU"

    if telemetry.packet_loss >= 45.0:
        return "HIGH_PACKET_LOSS"

    if telemetry.latency >= 220.0:
        return "HIGH_LATENCY"

    if (
            telemetry.throughput <= 8.0
            and telemetry.link_quality <= 15.0
    ):
        return "LINK_FAILURE"

    if (
            telemetry.traffic_load >= 90.0
            and telemetry.cpu_usage >= 85.0
    ):
        return "CHANNEL_CONGESTION"

    if telemetry.signal_strength <= 12.0:
        return "RADIO_INTERFERENCE"

    # A route failure is a network/path condition, not hardware failure.
    # Use it only when path conditions are actually consistent with a
    # broken route and no usable alternate path is reported.
    if (
            request.alternative_routes <= 0
            and telemetry.throughput <= 15.0
            and telemetry.link_quality <= 0.30
    ):
        return "ROUTE_FAILURE"

    return None


def _persistent_battery_hardware_fault(
        request: PredictionRequest,
) -> bool:
    """
    Distinguish low battery from persistent battery degradation when
    telemetry history actually supports it. This is intentionally NOT
    inferred from a single low battery reading.
    """
    if request.telemetry.battery_level > 10.0:
        return False

    if not request.history or len(request.history) < 3:
        return False

    battery_values = []

    for row in request.history[-5:]:
        source = row.get("telemetry", row) if isinstance(row, dict) else {}
        value = source.get("battery_level", source.get("battery"))
        number = _safe_number(value, -1.0)
        if number >= 0.0:
            battery_values.append(number)

    return len(battery_values) >= 3 and max(battery_values) <= 15.0


def evaluate_node(
        request: PredictionRequest,
):
    failure_request = _failure_request(
        request
    )

    isolation_request = _isolation_request(
        request
    )

    random_forest = predict_failure(
        failure_request
    )

    xgboost = predict_fault(
        failure_request
    )

    isolation_forest = detect_anomaly(
        isolation_request
    )

    lstm = None

    try:
        lstm = predict_link_quality(
            _lstm_request(request)
        )
    except Exception as error:
        lstm = {
            "model": "LSTM",
            "error": str(error),
            "failure_risk": 0.0,
            "predicted_future_link_quality":
                _normalise_unit_interval(
                    request.telemetry.link_quality
                ),
            "predicted_future_link_quality_percent":
                request.telemetry.link_quality,
        }

    severity, critical_signals, medium_signals = _severity(
        request,
        random_forest,
        xgboost,
        isolation_forest,
        lstm,
    )

    failure_probability = _clamp(
        _safe_number(
            random_forest.get(
                "failure_probability",
                0.0,
            )
        ),
        0.0,
        1.0,
    )

    anomaly_score = _anomaly_as_unit_interval(
        isolation_forest
    )

    model_fault = str(
        xgboost.get(
            "fault_prediction",
            "NORMAL",
        )
    ).strip().upper()

    if model_fault not in FAULT_LABELS:
        model_fault = "NORMAL"

    fault_engine = model_fault

    # Only reconcile a NORMAL model output when telemetry itself has
    # a strong, explicit fault signature.
    if fault_engine == "NORMAL":
        evidence_fault = _strong_telemetry_fault(
            request
        )
        if evidence_fault is not None:
            fault_engine = evidence_fault

    # A battery hardware degradation label requires repeated telemetry
    # evidence. LOW_BATTERY remains operator-owned and is repaired only
    # after explicit operator confirmation.
    if _persistent_battery_hardware_fault(request):
        fault_engine = "BATTERY_HARDWARE_DEGRADATION"

    # Normalize model-specific labels to the public NeuroHeal fault
    # vocabulary used by the UI and recovery ownership policy.
    fault_engine = FAULT_CANONICAL_MAP.get(
        fault_engine,
        fault_engine,
    )

    fault_display = FAULT_DISPLAY_NAMES.get(
        fault_engine,
        fault_engine.replace(
            "_",
            " ",
        ).title(),
    )

    future_link_quality = _normalise_unit_interval(
        (lstm or {}).get(
            "predicted_future_link_quality",
            request.telemetry.link_quality,
        )
    )

    future_link_percent = round(
        future_link_quality * 100.0,
        2,
        )

    health_score = _health_score(
        request,
        failure_probability,
        anomaly_score,
    )

    probability = _prediction_probability(
        random_forest,
        lstm,
        xgboost,
        isolation_forest,
    )

    # --------------------------------------------------------
    # NORMAL NETWORK
    # --------------------------------------------------------

    if fault_engine == "NORMAL" and severity == "NORMAL":
        return {
            "node_id": request.node_id,
            "incident_required": False,
            "severity": "NORMAL",
            "visual_state": "HEALTHY",
            "isolated": False,
            "recovery_priority": "NONE",
            "fault_type": "Normal",
            "fault_type_for_engine": "NORMAL",
            "prediction_probability": probability,
            "failure_probability":
                round(
                    failure_probability,
                    6,
                ),
            "recoverability_score": 100.0,
            "recommended_action":
                "CONTINUE_MONITORING",
            "recovery_decision":
                "No Immediate Recovery Required",
            "ai_recovery_available": False,
            "operator_action_required": False,
            "model": (
                "Random Forest + XGBoost + "
                "Isolation Forest + LSTM + "
                "Recoverability Engine"
            ),
            "models": {
                "random_forest":
                    random_forest,
                "xgboost":
                    xgboost,
                "isolation_forest":
                    isolation_forest,
                "lstm":
                    lstm,
            },
            "supporting_telemetry": {
                **request.telemetry.model_dump(),
                "health_score": health_score,
                "critical_signals":
                    critical_signals,
                "medium_signals":
                    medium_signals,
                "predicted_future_link_quality":
                    future_link_percent,
                "anomaly_score":
                    anomaly_score,
            },
            "recovery": {},
        }

    # --------------------------------------------------------
    # RECOVERY ENGINE
    # --------------------------------------------------------

    recovery_fault_type = RECOVERY_FAULT_MAP.get(
        fault_engine,
        fault_engine,
    )

    recovery_request = RecoveryRequest(
        node_id=request.node_id,

        failure_probability=max(
            failure_probability,
            _clamp(
                _safe_number(
                    (lstm or {}).get(
                        "failure_risk",
                        0.0,
                    )
                ),
                0.0,
                1.0,
            ),
        ),

        fault_type_for_engine=
        recovery_fault_type,

        fault_severity=severity,

        node_health_score=health_score,

        battery_level=
        request.telemetry.battery_level,

        link_quality=
        _normalise_unit_interval(
            request.telemetry.link_quality
        ),

        available_neighbor_nodes=
        request.neighbor_count,

        number_of_alternative_routes=
        request.alternative_routes,

        alternative_route_quality=
        _normalise_unit_interval(
            request.alternative_route_quality
        ),

        current_traffic_load=_clamp(
            request.current_traffic_load
            if request.current_traffic_load > 0
            else request.telemetry.traffic_load,
            0.0,
            100.0,
        ),

        previous_recovery_history=max(
            0.0,
            request.previous_recovery_history,
        ),

        predicted_link_quality=
        future_link_quality,

        anomaly_score=
        anomaly_score,
    )

    recovery = predict_recovery(
        recovery_request
    )

    # Enforce the public healing ownership contract after the ML engine.
    # The model may provide scores and explanations, but it cannot route
    # an AI-owned network fault into the operator queue.
    if fault_engine in OPERATOR_FAULTS:
        recovery_decision = "Human Intervention Required"
        ai_recovery = False
        operator_required = True
        recommended_action = "NOTIFY_OPERATOR"
    elif fault_engine == "NORMAL":
        recovery_decision = "No Immediate Recovery Required"
        ai_recovery = False
        operator_required = False
        recommended_action = "CONTINUE_MONITORING"
    else:
        recovery_decision = "AI Recoverable"
        ai_recovery = True
        operator_required = False
        recommended_action = "REROUTE"

    # Ownership has already been enforced above. Do not downgrade an
    # AI-owned network fault because of model confidence/route scoring.

    # --------------------------------------------------------
    # FINAL STATE
    # --------------------------------------------------------

    critical = (
            severity == "CRITICAL"
    )

    # Every actual fault is detached from the live topology while its
    # recovery path is selected. The network layer then uses active
    # neighbours as alternate links/routes. Normal nodes are never
    # isolated.
    isolate = fault_engine != "NORMAL"

    return {
        "node_id": request.node_id,
        "incident_required": True,

        "severity": (
            "Critical"
            if critical
            else "Medium"
        ),

        "visual_state": (
            "RED_ISOLATED"
            if isolate
            else "ORANGE_MONITORED"
        ),

        "isolated": isolate,

        "recovery_priority": (
            "HIGH"
            if critical
               or operator_required
            else "MEDIUM"
        ),

        "fault_type": fault_display,

        "fault_type_for_engine":
            recovery_fault_type,

        "prediction_probability":
            probability,

        "failure_probability":
            round(
                failure_probability,
                6,
            ),

        "recoverability_score":
            float(
                recovery.get(
                    "recoverability_score",
                    0.0,
                )
            ),

        "recommended_action":
            recommended_action,

        "recovery_decision":
            recovery_decision,

        "ai_recovery_available":
            ai_recovery,

        "operator_action_required":
            operator_required,

        "model": (
            "Random Forest + XGBoost + "
            "Isolation Forest + LSTM + "
            "Recoverability Engine"
        ),

        "models": {
            "random_forest":
                random_forest,
            "xgboost":
                xgboost,
            "isolation_forest":
                isolation_forest,
            "lstm":
                lstm,
            "recoverability_engine":
                recovery,
        },

        "supporting_telemetry": {
            **request.telemetry.model_dump(),
            "health_score":
                health_score,
            "critical_signals":
                critical_signals,
            "medium_signals":
                medium_signals,
            "predicted_future_link_quality":
                future_link_percent,
            "predicted_future_link_quality_unit":
                future_link_quality,
            "normalized_anomaly_score":
                anomaly_score,
        },

        "recovery": recovery,
    }


def verify_healing(
        request: HealingVerificationRequest,
):
    telemetry = request.telemetry

    healthy = (
            telemetry.battery_level >= 30
            and telemetry.cpu_usage <= 85
            and telemetry.packet_loss <= 10
            and telemetry.link_quality >= 45
            and (
                    telemetry.rssi is None
                    or telemetry.rssi >= -85
            )
    )

    return {
        "node_id": request.node_id,
        "health_verified": bool(healthy),
        "verification_status": (
            "HEALTHY"
            if healthy
            else "NOT_HEALTHY"
        ),
        "telemetry": telemetry.model_dump(),
        "can_reintegrate": bool(
            healthy
            and request.expected_healthy
        ),
    }


def reintegration_plan(
        request: ReintegrationRequest,
):
    allowed = bool(
        request.verification_passed
    )

    return {
        "node_id": request.node_id,
        "reintegration_allowed": allowed,
        "previous_position":
            request.previous_position,
        "restore_position": (
            request.previous_position
            if allowed
            else None
        ),
        "network_action": (
            "REINTEGRATE_AND_RESUME_TRANSMISSION"
            if allowed
            else "KEEP_ISOLATED"
        ),
        "severity": request.severity,
    }
