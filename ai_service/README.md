# AI Service — AI-Powered Self-Healing Mesh Network

Standalone FastAPI inference service. **No Docker is required.** It is designed to sit beside the Java Spring Boot + PostgreSQL backend.

## What it does

1. Receives live node telemetry when the operator requests a prediction.
2. Runs the trained Random Forest, XGBoost and Isolation Forest models.
3. Runs the LSTM when five historical telemetry samples are supplied.
4. Combines the model evidence into a severity decision:
   - `NORMAL`: healthy / continue monitoring
   - `MEDIUM`: orange, **not isolated**, traffic continues, continuous monitoring
   - `CRITICAL`: red, **temporarily isolated** from the topology
5. Runs the trained Recoverability Engine for every non-normal incident.
6. Returns either an AI recovery action or `NOTIFY_OPERATOR`.
7. Provides explicit healing verification and reintegration endpoints after an operator repair or AI recovery.

The AI service does **not** own the authoritative network/node state. Spring Boot should persist incidents, recovery records, node state and operator actions in PostgreSQL and apply the returned network commands.

## Install

Use Python 3.11/3.12 for the most predictable TensorFlow environment.

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux/macOS
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

## Run

```bash
python -m uvicorn app:app --host 0.0.0.0 --port 8001
```

Swagger: `http://localhost:8001/docs`
Health: `http://localhost:8001/health`

## Main integration endpoint

`POST /api/v1/predictions/evaluate`

Example request:

```json
{
  "node_id": 7,
  "node_type": "router",
  "active": true,
  "status": "ACTIVE",
  "timestamp": "2026-09-22T12:00:00Z",
  "neighbor_count": 4,
  "alternative_routes": 2,
  "alternative_route_quality": 82,
  "current_traffic_load": 55,
  "telemetry": {
    "x": 240,
    "y": 180,
    "speed": 1.2,
    "battery_level": 48,
    "cpu_usage": 79,
    "memory_usage": 62,
    "signal_strength": -68,
    "rssi": -68,
    "packet_loss": 12,
    "latency": 80,
    "throughput": 24,
    "queue_size": 8,
    "traffic_load": 55,
    "link_quality": 68,
    "mobility_speed": 1.2,
    "node_distance": 35
  },
  "history": []
}
```

For LSTM inference, send five records in `history`. Each can be a telemetry object or `{ "telemetry": { ... } }`.

## Workflow contract for Spring Boot

### Prediction
`POST /api/v1/predictions/evaluate`

- `NORMAL` → no incident.
- `MEDIUM` → set node visual state to `ORANGE_MONITORED`; keep routing/data transmission active.
- `CRITICAL` → set node visual state to `RED_ISOLATED`; temporarily detach it from active routing while retaining its original position.

### Recovery
The response contains:

- `recovery_priority`: `MEDIUM` for orange, `HIGH` for red.
- `recovery_decision`: `AI Recoverable` or `Human Intervention Required`.
- `recommended_action`: selected trained recovery action or `NOTIFY_OPERATOR`.
- `recovery.action_evaluations`: all candidate action scores/probabilities.

If human intervention is required, Spring Boot creates an operator incident. When the operator clicks **Repair**, call:

`POST /api/v1/operator/repair-result`

Then send fresh telemetry to:

`POST /api/v1/recovery/verify`

If healthy, call:

`POST /api/v1/recovery/reintegrate`

Spring Boot then restores the saved position, changes the node back to active/healthy, restores routing and resumes data transmission.

## Model artifacts

The folder includes the supplied trained artifacts from the uploaded project:

- Random Forest — node failure probability
- XGBoost — fault classification
- LSTM — future link quality / failure risk
- Isolation Forest — telemetry anomaly detection
- Recoverability Engine — candidate recovery scoring + recovery success probability

The original `/ai/*` endpoints are retained for compatibility with an existing backend. The `/api/v1/*` endpoints are the recommended contract for the complete application.

## Important architecture rule

Firebase authentication belongs at the application/backend boundary. The AI service should be reachable only by the Spring Boot backend in a deployed environment; it should not be responsible for user login or operator authorization.
