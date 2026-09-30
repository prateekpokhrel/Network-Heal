from __future__ import annotations

from pathlib import Path
from typing import Any

import joblib
import pandas as pd


# ============================================================
# PATHS
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[1]

MODEL_DIR = (
        BASE_DIR
        / "models"
        / "recoverability engine"
        / "recoverability_engine_model"
)

MODEL_PATH = MODEL_DIR / "neuroheal_recovery_engine.joblib"


# ============================================================
# RECOVERY POLICY
# ============================================================

AUTONOMOUS_ACTIONS = {
    "REROUTE",
    "ISOLATE_NODE",
    "RESTART_SERVICE",
    "ROLLBACK_CONFIGURATION",
}

NON_AUTONOMOUS_ACTIONS = {
    "CONTINUE_MONITORING",
    "NOTIFY_OPERATOR",
}

# The trained 6-action dataset/model may expose a subset of these.
ACTIONS = [
    "REROUTE",
    "ISOLATE_NODE",
    "RESTART_SERVICE",
    "ROLLBACK_CONFIGURATION",
    "CONTINUE_MONITORING",
    "NOTIFY_OPERATOR",
]

# Final score is exposed on a 0-100 scale.
DECISION_THRESHOLD = 55.0

# Minimum predicted probability before autonomous execution.
MIN_AUTONOMOUS_SUCCESS_PROBABILITY = 0.50

# Faults that can normally be handled by a software/routing action
# when sufficient alternate paths/resources exist.
AI_RECOVERABLE_FAULTS = {
    "LINK_FAILURE",
    "ROUTE_FAILURE",
    "CONGESTION",
    "CHANNEL_CONGESTION",
    "PACKET_LOSS",
    "HIGH_PACKET_LOSS",
    "SIGNAL_LOSS",
    "RADIO_INTERFERENCE",
    "HIGH_CPU",
    "HIGH_MEMORY",
    "HIGH_LATENCY",
}

# Only these faults may ever enter the operator-repair workflow.
# LOW_BATTERY is intentionally operator-owned: the UI confirmation
# restores the battery to 100% and then reintegrates the node.
OPERATOR_ONLY_FAULTS = {
    "LOW_BATTERY",
    "BATTERY_DEGRADATION",
    "BATTERY_HARDWARE_DEGRADATION",
    "NODE_FAILURE",
}



# ============================================================
# LOAD COMBINED TRAINED MODEL
# ============================================================

if not MODEL_PATH.exists():
    raise FileNotFoundError(
        f"Recovery Engine model not found: {MODEL_PATH}"
    )

_ENGINE = joblib.load(MODEL_PATH)

# Support both bundle names used during the project's training/export
# iterations:
#   recoverability_model
#   score_model
_SCORE_MODEL = (
        _ENGINE.get("recoverability_model")
        or _ENGINE.get("score_model")
)

_DECISION_MODEL = _ENGINE.get("decision_model")
_ACTION_MODEL = _ENGINE.get("action_model")
_SUCCESS_MODEL = _ENGINE.get("success_model")

if _SCORE_MODEL is None:
    raise KeyError(
        "Recovery Engine bundle does not contain "
        "'recoverability_model' or 'score_model'."
    )

if _DECISION_MODEL is None:
    raise KeyError(
        "Recovery Engine bundle does not contain 'decision_model'."
    )

if _ACTION_MODEL is None:
    raise KeyError(
        "Recovery Engine bundle does not contain 'action_model'."
    )

if _SUCCESS_MODEL is None:
    raise KeyError(
        "Recovery Engine bundle does not contain 'success_model'."
    )

# Use the exact feature order saved during training.
MODEL_FEATURES = list(
    _ENGINE.get(
        "features",
        [
            "failure_probability",
            "fault_type_for_engine",
            "fault_severity",
            "node_health_score",
            "battery_level",
            "link_quality",
            "available_neighbor_nodes",
            "number_of_alternative_routes",
            "alternative_route_quality",
            "current_traffic_load",
            "previous_recovery_history",
            "predicted_link_quality",
            "anomaly_score",
        ],
    )
)


# ============================================================
# HELPERS
# ============================================================

def _normalise_fault_type(value: Any) -> str:
    if value is None:
        return "NORMAL"

    text = str(value).strip().upper()

    aliases = {
        "BATTERY DEGRADATION": "BATTERY_HARDWARE_DEGRADATION",
        "BATTERY HARDWARE DEGRADATION": "BATTERY_HARDWARE_DEGRADATION",
        "LOW BATTERY": "LOW_BATTERY",
        "NODE FAILURE": "NODE_FAILURE",
        "LINK FAILURE": "LINK_FAILURE",
        "LINK DEGRADATION": "LINK_FAILURE",
        "HIGH PACKET LOSS": "HIGH_PACKET_LOSS",
        "PACKET LOSS": "PACKET_LOSS",
        "HIGH CPU": "HIGH_CPU",
        "CPU OVERLOAD": "HIGH_CPU",
        "HIGH MEMORY": "HIGH_MEMORY",
        "HIGH LATENCY": "HIGH_LATENCY",
        "SIGNAL LOSS": "SIGNAL_LOSS",
        "RADIO INTERFERENCE": "RADIO_INTERFERENCE",
        "CHANNEL CONGESTION": "CHANNEL_CONGESTION",
        "CONGESTION": "CONGESTION",
        "ROUTE FAILURE": "ROUTE_FAILURE",
        "NORMAL": "NORMAL",
    }

    return aliases.get(text, text or "NORMAL")


def _normalise_fault_severity(value: Any) -> str:
    if value is None:
        return "MEDIUM"

    text = str(value).strip().upper()

    aliases = {
        "CRITICAL": "CRITICAL",
        "HIGH": "HIGH",
        "MEDIUM": "MEDIUM",
        "MED": "MEDIUM",
        "LOW": "LOW",
        "NORMAL": "NORMAL",
    }

    return aliases.get(text, text or "MEDIUM")


def _normalise_decision(value: Any) -> str:
    text = str(value or "").strip().lower()

    if text in {
        "ai recoverable",
        "ai_recoverable",
        "ai recover",
        "autonomous",
        "ai recovery",
    }:
        return "AI Recoverable"

    if text in {
        "human intervention required",
        "human_intervention_required",
        "operator",
        "operator required",
        "operator intervention required",
    }:
        return "Human Intervention Required"

    return str(value or "Human Intervention Required")


def _normalise_action(value: Any) -> str:
    text = str(value or "").strip().upper()

    aliases = {
        "REROUTE": "REROUTE",
        "ISOLATE_NODE": "ISOLATE_NODE",
        "RESTART_SERVICE": "RESTART_SERVICE",
        "ROLLBACK_CONFIGURATION": "ROLLBACK_CONFIGURATION",
        "CONTINUE_MONITORING": "CONTINUE_MONITORING",
        "NOTIFY_OPERATOR": "NOTIFY_OPERATOR",
    }

    return aliases.get(text, "NOTIFY_OPERATOR")


def _safe_float(value: Any, default: float = 0.0) -> float:
    try:
        result = float(value)
    except (TypeError, ValueError):
        return float(default)

    if pd.isna(result):
        return float(default)

    return result


def _clamp(
        value: float,
        lower: float,
        upper: float,
) -> float:
    return max(lower, min(upper, value))


def _get_request_value(
        request: Any,
        name: str,
        default: Any = None,
) -> Any:
    if isinstance(request, dict):
        return request.get(name, default)

    return getattr(request, name, default)


def _normalise_unit_interval(value: Any) -> float:
    """
    Accept either:
      0-1
      0-100

    and normalize to 0-1.
    """
    number = _safe_float(value, 0.0)

    if number > 1.0:
        number /= 100.0

    return _clamp(number, 0.0, 1.0)


def _success_probability(model: Any, X: pd.DataFrame) -> float | None:
    if not hasattr(model, "predict_proba"):
        return None

    probabilities = model.predict_proba(X)[0]

    classes = None

    if hasattr(model, "named_steps"):
        inner = model.named_steps.get("model")
        if inner is not None and hasattr(inner, "classes_"):
            classes = list(inner.classes_)

    if classes is None and hasattr(model, "classes_"):
        classes = list(model.classes_)

    if classes is None:
        return float(max(probabilities))

    if 1 in classes:
        return float(probabilities[classes.index(1)])

    return float(max(probabilities))


def _score_to_percent(raw_score: float) -> float:
    """
    The project has had two persisted Recovery Engine export formats:
      - recoverability score trained on 0-1
      - recoverability score trained directly on 0-100

    Normalize both to the public 0-100 representation.
    """
    if 0.0 <= raw_score <= 1.5:
        raw_score *= 100.0

    return _clamp(raw_score, 0.0, 100.0)


def _build_input_row(request: Any) -> pd.DataFrame:
    """
    Build exactly the feature vector expected by the persisted model.

    Runtime schema:
      failure_probability       0-1
      fault_type_for_engine     categorical
      fault_severity            categorical
      node_health_score         0-100
      battery_level             0-100
      link_quality              0-1
      available_neighbor_nodes  >=0
      alternative routes        >=0
      alternative route quality 0-1
      current traffic           0-100
      previous recovery history count >=0
      predicted link quality    0-1
      anomaly score             0-1
    """

    values = {
        "failure_probability": _clamp(
            _safe_float(
                _get_request_value(
                    request,
                    "failure_probability",
                ),
            ),
            0.0,
            1.0,
        ),

        "fault_type_for_engine": _normalise_fault_type(
            _get_request_value(
                request,
                "fault_type_for_engine",
            )
        ),

        "fault_severity": _normalise_fault_severity(
            _get_request_value(
                request,
                "fault_severity",
            )
        ),

        "node_health_score": _clamp(
            _safe_float(
                _get_request_value(
                    request,
                    "node_health_score",
                ),
            ),
            0.0,
            100.0,
        ),

        "battery_level": _clamp(
            _safe_float(
                _get_request_value(
                    request,
                    "battery_level",
                ),
            ),
            0.0,
            100.0,
        ),

        "link_quality": _normalise_unit_interval(
            _get_request_value(
                request,
                "link_quality",
            )
        ),

        "available_neighbor_nodes": max(
            0.0,
            _safe_float(
                _get_request_value(
                    request,
                    "available_neighbor_nodes",
                )
            ),
        ),

        "number_of_alternative_routes": max(
            0.0,
            _safe_float(
                _get_request_value(
                    request,
                    "number_of_alternative_routes",
                )
            ),
        ),

        "alternative_route_quality": _normalise_unit_interval(
            _get_request_value(
                request,
                "alternative_route_quality",
            )
        ),

        "current_traffic_load": _clamp(
            _safe_float(
                _get_request_value(
                    request,
                    "current_traffic_load",
                )
            ),
            0.0,
            100.0,
        ),

        "previous_recovery_history": max(
            0.0,
            _safe_float(
                _get_request_value(
                    request,
                    "previous_recovery_history",
                )
            ),
        ),

        "predicted_link_quality": _normalise_unit_interval(
            _get_request_value(
                request,
                "predicted_link_quality",
            )
        ),

        "anomaly_score": _normalise_unit_interval(
            _get_request_value(
                request,
                "anomaly_score",
            )
        ),
    }

    missing = [
        feature
        for feature in MODEL_FEATURES
        if feature not in values
    ]

    if missing:
        raise ValueError(
            "Recovery Engine feature mismatch. "
            f"Missing: {missing}"
        )

    return pd.DataFrame(
        [
            [
                values[feature]
                for feature in MODEL_FEATURES
            ]
        ],
        columns=MODEL_FEATURES,
    )


# ============================================================
# MAIN RECOVERY ENGINE
# ============================================================

def predict_recovery(request: Any) -> dict:
    X = _build_input_row(request)

    fault_type = _normalise_fault_type(
        _get_request_value(
            request,
            "fault_type_for_engine",
            "NORMAL",
        )
    )

    fault_severity = _normalise_fault_severity(
        _get_request_value(
            request,
            "fault_severity",
            "MEDIUM",
        )
    )

    alternative_routes = max(
        0.0,
        _safe_float(
            _get_request_value(
                request,
                "number_of_alternative_routes",
                0.0,
            )
        ),
    )

    alternative_quality = _normalise_unit_interval(
        _get_request_value(
            request,
            "alternative_route_quality",
            0.0,
        )
    )

    available_neighbors = max(
        0.0,
        _safe_float(
            _get_request_value(
                request,
                "available_neighbor_nodes",
                0.0,
            )
        ),
    )

    # --------------------------------------------------------
    # 1. Recoverability score
    # --------------------------------------------------------

    raw_score = float(
        _SCORE_MODEL.predict(X)[0]
    )

    recoverability_score = _score_to_percent(
        raw_score
    )

    # --------------------------------------------------------
    # 2. Model decision
    # --------------------------------------------------------

    model_decision = _normalise_decision(
        _DECISION_MODEL.predict(X)[0]
    )

    # --------------------------------------------------------
    # 3. Model action
    # --------------------------------------------------------

    model_action = _normalise_action(
        _ACTION_MODEL.predict(X)[0]
    )

    # --------------------------------------------------------
    # 4. Success probability
    # --------------------------------------------------------

    success_probability = _success_probability(
        _SUCCESS_MODEL,
        X,
    )

    success_percent = (
        round(success_probability * 100.0, 2)
        if success_probability is not None
        else None
    )

    success_prediction = None

    if hasattr(_SUCCESS_MODEL, "predict"):
        raw_success = _SUCCESS_MODEL.predict(X)[0]

        # sklearn usually returns 0/1. Support textual exports too.
        if isinstance(raw_success, str):
            success_prediction = (
                "Success"
                if raw_success.strip().lower()
                   in {"1", "true", "success", "successful"}
                else "Failure"
            )
        else:
            success_prediction = (
                "Success"
                if int(raw_success) == 1
                else "Failure"
            )

    # --------------------------------------------------------
    # 5. Safety / policy gate
    # --------------------------------------------------------

    score_safe = (
            recoverability_score >= DECISION_THRESHOLD
    )

    success_safe = (
            success_probability is not None
            and success_probability
            >= MIN_AUTONOMOUS_SUCCESS_PROBABILITY
    )

    route_available = (
            alternative_routes > 0
            and alternative_quality >= 0.55
    )

    # Only physical/hardware faults are intrinsically operator-only.
    operator_only = fault_type in OPERATOR_ONLY_FAULTS

    # Existing ML decision remains the primary learned decision.
    # The explicit policy gate handles unsafe or physically
    # unrecoverable states and provides a stable recovery contract.
    model_allows_ai = (
            model_decision == "AI Recoverable"
    )

    # The current action model can legitimately return
    # CONTINUE_MONITORING even when the fault can be fixed by
    # rerouting. When a strong alternate path exists, use the
    # software recovery policy and choose REROUTE.
    policy_action = model_action

    if (
            fault_type in AI_RECOVERABLE_FAULTS
            and route_available
            and score_safe
            and success_safe
    ):
        if policy_action in NON_AUTONOMOUS_ACTIONS:
            policy_action = "REROUTE"

    autonomous_safe = (
            not operator_only
            and fault_type != "NORMAL"
            and score_safe
            and success_safe
            and policy_action in AUTONOMOUS_ACTIONS
            and (
                    model_allows_ai
                    or (
                            fault_type in AI_RECOVERABLE_FAULTS
                            and route_available
                    )
            )
    )

    # --------------------------------------------------------
    # 6. Final decision
    # --------------------------------------------------------
    # Ownership is deterministic. The trained models still provide
    # recoverability/confidence metadata, but they cannot move a fault
    # into the wrong healing branch.
    #
    # Operator: LOW_BATTERY, BATTERY_DEGRADATION,
    #           BATTERY_HARDWARE_DEGRADATION, NODE_FAILURE
    # AI:       all supported network/software faults.
    # Normal:   monitoring only.

    if fault_type == "NORMAL":
        recovery_decision = "No Immediate Recovery Required"
        recommended_action = "CONTINUE_MONITORING"
        autonomous_safe = False

    elif operator_only:
        recovery_decision = "Human Intervention Required"
        recommended_action = "NOTIFY_OPERATOR"
        autonomous_safe = False

    else:
        # Every non-normal, non-physical fault is AI-owned. Do not let
        # a low model score or a missing alternate route turn it into
        # an operator repair request. Route selection is performed by
        # the Spring Boot network layer during recovery.
        recovery_decision = "AI Recoverable"
        autonomous_safe = True

        if fault_type in {
            "LINK_FAILURE",
        }:
            recommended_action = "REROUTE"
        elif fault_type in {
            "ROUTE_FAILURE",
        }:
            recommended_action = "REROUTE"
        elif fault_type in {
            "CONGESTION",
            "CHANNEL_CONGESTION",
        }:
            recommended_action = "REROUTE"
        elif fault_type in {
            "PACKET_LOSS",
            "HIGH_PACKET_LOSS",
        }:
            recommended_action = "REROUTE"
        elif fault_type in {
            "SIGNAL_LOSS",
            "RADIO_INTERFERENCE",
        }:
            recommended_action = "REROUTE"
        elif fault_type in {
            "HIGH_CPU",
            "HIGH_MEMORY",
        }:
            recommended_action = "REROUTE"
        elif fault_type == "HIGH_LATENCY":
            recommended_action = "REROUTE"
        else:
            # Unknown non-normal faults remain AI-owned rather than
            # silently becoming operator work.
            recommended_action = "REROUTE"

    operator_required = (
            recovery_decision
            == "Human Intervention Required"
    )

    return {
        "node_id": _get_request_value(
            request,
            "node_id",
        ),

        "recoverability_score": round(
            recoverability_score,
            2,
        ),

        "recovery_decision": recovery_decision,

        "recommended_recovery_action":
            recommended_action,

        "model_predicted_action":
            model_action,

        "model_predicted_decision":
            model_decision,

        "decision_threshold":
            DECISION_THRESHOLD,

        "best_action_success_probability": (
            round(
                success_probability,
                6,
            )
            if success_probability is not None
            else None
        ),

        "best_action_success_percent":
            success_percent,

        "success_prediction":
            success_prediction,

        "autonomous_recovery_allowed":
            autonomous_safe,

        "operator_action_required":
            operator_required,

        "possible_recovery_actions":
            ACTIONS,

        "policy": {
            "fault_type": fault_type,
            "fault_severity": fault_severity,
            "score_safe": score_safe,
            "success_safe": success_safe,
            "route_available": route_available,
            "alternative_routes": alternative_routes,
            "alternative_route_quality":
                round(
                    alternative_quality,
                    4,
                ),
            "available_neighbor_nodes":
                available_neighbors,
            "operator_only_fault":
                operator_only,
        },

        "model": "NeuroHeal Recovery Engine",

        "model_version":
            _ENGINE.get(
                "version",
                "1.0",
            ),
    }
