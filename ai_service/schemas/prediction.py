from __future__ import annotations

from typing import Any, Dict, List, Optional, Union

from pydantic import (
    AliasChoices,
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)


TimestampValue = Union[int, float, str]
NodeId = Union[str, int]


class Telemetry(BaseModel):
    """
    Canonical live telemetry used by the integrated AI pipeline.

    Network/node telemetry is represented in its natural dashboard units:
      - battery/cpu/memory/signal/link quality: 0-100
      - packet loss: percentage 0-100
      - latency: milliseconds
      - throughput: application-defined numeric rate
      - mobility/queue/traffic: numeric simulation values

    The Recovery Engine converts link-quality/anomaly values to its
    trained 0-1 representation inside the orchestrator.
    """

    model_config = ConfigDict(extra="allow")

    x: float = 0.0
    y: float = 0.0
    speed: float = 0.0

    battery_level: float = Field(100.0, ge=0, le=100)
    cpu_usage: float = Field(0.0, ge=0, le=100)
    memory_usage: float = Field(0.0, ge=0, le=100)

    # Signal strength used by the XGBoost training contract.
    signal_strength: float = Field(0.0, ge=0, le=100)

    packet_loss: float = Field(0.0, ge=0, le=100)
    latency: float = Field(0.0, ge=0)
    throughput: float = Field(0.0, ge=0)
    queue_size: float = Field(0.0, ge=0)
    traffic_load: float = Field(0.0, ge=0, le=100)

    # Dashboard scale is 0-100.
    link_quality: float = Field(100.0, ge=0, le=100)

    mobility_speed: float = Field(0.0, ge=0)

    # Compatibility aliases used by older model services.
    memory: Optional[float] = None
    rssi: Optional[float] = None

    node_distance: float = Field(0.0, ge=0)


class PredictionRequest(BaseModel):
    """
    Single-node prediction request.

    The same request is consumed by:
      RF -> XGBoost -> Isolation Forest -> LSTM -> Recoverability Engine.
    """

    model_config = ConfigDict(
        populate_by_name=True,
        extra="allow",
    )

    node_id: NodeId = Field(
        ...,
        validation_alias=AliasChoices("node_id", "nodeId"),
    )

    node_type: str = Field(
        "router",
        validation_alias=AliasChoices("node_type", "nodeType"),
    )

    active: bool = True
    status: str = "ACTIVE"
    timestamp: TimestampValue = 0

    # Legacy/simple backend fields.
    battery: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "battery",
            "batteryLevel",
            "battery_level",
        ),
    )

    cpu: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "cpu",
            "cpuUsage",
            "cpu_usage",
        ),
    )

    throughput_value: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "throughput",
            "throughputValue",
        ),
    )

    risk: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "risk",
            "riskScore",
            "risk_score",
        ),
    )

    # Full live feature contract.
    x: Optional[float] = None
    y: Optional[float] = None
    speed: Optional[float] = None

    memory: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "memory",
            "memoryUsage",
            "memory_usage",
        ),
    )

    signal_strength: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "signal_strength",
            "signalStrength",
        ),
    )

    rssi: Optional[float] = None

    packet_loss: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "packet_loss",
            "packetLoss",
        ),
    )

    latency: Optional[float] = None

    queue_size: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "queue_size",
            "queueSize",
        ),
    )

    traffic_load: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "traffic_load",
            "trafficLoad",
        ),
    )

    link_quality: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "link_quality",
            "linkQuality",
        ),
    )

    mobility_speed: Optional[float] = Field(
        None,
        validation_alias=AliasChoices(
            "mobility_speed",
            "mobilitySpeed",
        ),
    )

    node_distance: float = Field(
        0.0,
        ge=0,
        validation_alias=AliasChoices(
            "node_distance",
            "nodeDistance",
        ),
    )

    neighbor_count: int = Field(
        0,
        ge=0,
        validation_alias=AliasChoices(
            "neighbor_count",
            "neighborCount",
        ),
    )

    alternative_routes: int = Field(
        0,
        ge=0,
        validation_alias=AliasChoices(
            "alternative_routes",
            "alternativeRoutes",
        ),
    )

    alternative_route_quality: float = Field(
        0.0,
        ge=0,
        le=1,
        validation_alias=AliasChoices(
            "alternative_route_quality",
            "alternativeRouteQuality",
        ),
    )

    current_traffic_load: float = Field(
        0.0,
        ge=0,
        le=100,
        validation_alias=AliasChoices(
            "current_traffic_load",
            "currentTrafficLoad",
        ),
    )

    # Persisted recovery count. It is NOT a probability.
    previous_recovery_history: float = Field(
        0.0,
        ge=0,
        validation_alias=AliasChoices(
            "previous_recovery_history",
            "previousRecoveryHistory",
        ),
    )

    history: List[Dict[str, Any]] = Field(
        default_factory=list
    )

    telemetry: Telemetry = Field(
        default_factory=Telemetry
    )

    @model_validator(mode="before")
    @classmethod
    def normalize_backend_request(
            cls,
            values: Any,
    ):
        """
        Merge top-level Java fields into canonical telemetry.

        Real values always take precedence. The risk-based derivation is
        retained only as a backwards-compatible fallback for old clients
        that still send the original five-field request.
        """

        if not isinstance(values, dict):
            return values

        data = dict(values)

        telemetry = data.get("telemetry")
        if not isinstance(telemetry, dict):
            telemetry = dict(telemetry or {})

        def copy_if_present(source: str, target: str) -> None:
            if source in data and data[source] is not None:
                telemetry[target] = data[source]

        aliases = {
            "x": "x",
            "y": "y",
            "speed": "speed",
            "battery": "battery_level",
            "batteryLevel": "battery_level",
            "battery_level": "battery_level",
            "cpu": "cpu_usage",
            "cpuUsage": "cpu_usage",
            "cpu_usage": "cpu_usage",
            "memory": "memory_usage",
            "memoryUsage": "memory_usage",
            "memory_usage": "memory_usage",
            "signal_strength": "signal_strength",
            "signalStrength": "signal_strength",
            "rssi": "rssi",
            "packet_loss": "packet_loss",
            "packetLoss": "packet_loss",
            "latency": "latency",
            "throughput": "throughput",
            "queue_size": "queue_size",
            "queueSize": "queue_size",
            "traffic_load": "traffic_load",
            "trafficLoad": "traffic_load",
            "link_quality": "link_quality",
            "linkQuality": "link_quality",
            "mobility_speed": "mobility_speed",
            "mobilitySpeed": "mobility_speed",
            "node_distance": "node_distance",
            "nodeDistance": "node_distance",
        }

        for source, target in aliases.items():
            copy_if_present(source, target)

        # Backwards-compatible risk value.
        if data.get("risk") is not None:
            risk = float(data["risk"])
            telemetry["risk"] = risk

            # Only create proxy telemetry if the real fields are absent.
            if telemetry.get("signal_strength") is None:
                telemetry["signal_strength"] = max(
                    5.0,
                    min(100.0, 100.0 - risk),
                )

            if telemetry.get("rssi") is None:
                telemetry["rssi"] = max(
                    -100.0,
                    min(-20.0, -20.0 - risk),
                )

            if telemetry.get("link_quality") is None:
                telemetry["link_quality"] = max(
                    0.0,
                    min(100.0, 100.0 - risk),
                )

            if telemetry.get("packet_loss") is None:
                telemetry["packet_loss"] = max(
                    0.0,
                    min(100.0, risk * 0.35),
                )

            if telemetry.get("latency") is None:
                telemetry["latency"] = max(
                    1.0,
                    min(500.0, 20.0 + risk * 2.0),
                )

            if telemetry.get("traffic_load") is None:
                throughput = data.get(
                    "throughput",
                    data.get("throughputValue", 75.0),
                )
                telemetry["traffic_load"] = max(
                    0.0,
                    min(100.0, float(throughput)),
                )

        # Legacy top-level values can also be reflected in data.
        if data.get("battery") is not None:
            data["battery"] = float(data["battery"])
        if data.get("cpu") is not None:
            data["cpu"] = float(data["cpu"])

        data["telemetry"] = telemetry
        return data


class FailurePredictionRequest(BaseModel):
    """
    Exact Random Forest inference contract.

    The XGBoost service also receives this object and reproduces the
    timestamp decomposition used during model training.
    """

    node_id: NodeId

    x: float
    y: float
    speed: float

    battery_level: float
    cpu_usage: float
    memory_usage: float
    signal_strength: float
    packet_loss: float
    latency: float

    active: bool = True
    timestamp: TimestampValue = 0


class IsolationRequest(BaseModel):
    node_id: Optional[NodeId] = None

    cpu: float
    memory: float
    battery: float
    rssi: float
    packet_loss: float
    latency: float
    throughput: float
    queue_size: float
    traffic_load: float
    link_quality: float
    mobility_speed: float


class LSTMTimeStep(BaseModel):
    rssi: float
    packet_loss: float
    latency: float
    throughput: float

    # LSTM uses a 0-1 link-quality scale.
    link_quality: float

    node_distance: float
    mobility_speed: float


class LSTMRequest(BaseModel):
    node_id: Optional[NodeId] = None

    sequence: List[LSTMTimeStep] = Field(
        ...,
        min_length=5,
        max_length=5,
    )


class RecoveryRequest(BaseModel):
    """
    Exact Recoverability Engine contract.

    These ranges match the trained engine:
      link_quality              -> 0-1
      alternative_route_quality -> 0-1
      predicted_link_quality    -> 0-1
      anomaly_score             -> 0-1
      failure_probability       -> 0-1
      previous_recovery_history -> non-negative count
    """

    node_id: Optional[NodeId] = None

    failure_probability: float = Field(
        ...,
        ge=0,
        le=1,
    )

    fault_type_for_engine: str
    fault_severity: str

    node_health_score: float = Field(
        ...,
        ge=0,
        le=100,
    )

    battery_level: float = Field(
        ...,
        ge=0,
        le=100,
    )

    link_quality: float = Field(
        ...,
        ge=0,
        le=1,
    )

    available_neighbor_nodes: float = Field(
        0,
        ge=0,
    )

    number_of_alternative_routes: float = Field(
        0,
        ge=0,
    )

    alternative_route_quality: float = Field(
        0,
        ge=0,
        le=1,
    )

    current_traffic_load: float = Field(
        0,
        ge=0,
        le=100,
    )

    previous_recovery_history: float = Field(
        0,
        ge=0,
    )

    predicted_link_quality: float = Field(
        1,
        ge=0,
        le=1,
    )

    anomaly_score: float = Field(
        0,
        ge=0,
        le=1,
    )

    @field_validator(
        "link_quality",
        "alternative_route_quality",
        "predicted_link_quality",
        "anomaly_score",
        mode="before",
    )
    @classmethod
    def normalize_unit_interval_input(cls, value):
        """
        Recovery Engine uses 0-1 for these features, but upstream
        model services have historically returned either 0-1 or 0-100.

        Accept both representations at the API boundary and always
        store/pass the normalized 0-1 value.
        """
        if value is None:
            return 0.0

        try:
            number = float(value)
        except (TypeError, ValueError) as exc:
            raise ValueError(
                "Expected a numeric value for a 0-1/0-100 feature."
            ) from exc

        if number < 0:
            raise ValueError(
                "Recovery Engine normalized features cannot be negative."
            )

        if number > 100:
            raise ValueError(
                "Recovery Engine normalized features must be between 0 and 100."
            )

        if number > 1.0:
            number /= 100.0

        return min(1.0, max(0.0, number))


class RepairResultRequest(BaseModel):
    node_id: NodeId
    incident_id: str

    repair_source: str = "OPERATOR"
    repair_status: str = "REPAIRED"

    repair_notes: Optional[str] = None
    telemetry: Optional[Telemetry] = None


class HealingVerificationRequest(BaseModel):
    node_id: NodeId
    telemetry: Telemetry
    expected_healthy: bool = True


class ReintegrationRequest(BaseModel):
    node_id: NodeId

    previous_position: Dict[str, float] = Field(
        default_factory=dict
    )

    verification_passed: bool = True
    severity: str = "CRITICAL"


class PredictionResponse(BaseModel):
    node_id: NodeId

    incident_required: bool

    # Fault classification.
    fault_type: str
    prediction_probability: float

    # Severity.
    severity: str

    # Visualization/state.
    visual_state: str
    isolated: bool
    recovery_priority: str

    # RF failure risk.
    failure_probability: float

    # Recoverability Engine.
    recoverability_score: float
    recovery_decision: str
    recommended_action: str

    # Explicit branch flags.
    ai_recovery_available: bool
    operator_action_required: bool

    # Full model outputs.
    models: Dict[str, Any]

    supporting_telemetry: Dict[str, Any]

    recovery: Dict[str, Any]


class PredictAllRequest(BaseModel):
    failure: FailurePredictionRequest
    isolation: IsolationRequest
