# NeuroHeal — Phase 2 Backend + AI Service

This package turns the Phase 1 React interface into a persistent virtual MANET operations system.

## Architecture

```text
React/Vite
   |
   | REST + polling / WebSocket-ready
   v
Spring Boot :8087
   |---- Firebase Admin token validation (production)
   |---- PostgreSQL persistence
   |---- Virtual MANET scheduler
   |---- Incident / recovery workflow
   |---- AI service client
   |
   +---- FastAPI AI :8090

PostgreSQL :5432
```

## Behaviour implemented

1. The backend seeds eight virtual nodes on first start.
2. Telemetry changes continuously while the network is running.
3. A scheduler injects latent degradation into active nodes automatically.
4. The operator's **Predict Fault** action calls `/api/ai/predict`.
5. Medium prediction: node remains active/connected, becomes `At Risk`, and its throughput is reduced.
6. Critical prediction: node becomes `FAILED`, `Critical`, `isolated=true`, and stops forwarding traffic.
7. The AI service classifies fault type, severity, probability, and recoverability.
8. AI-recoverable incidents are automatically healed after a short delay.
9. Operator-recoverable incidents remain in the Operator Panel until `/api/operator/repair/{nodeId}` is called.
10. Recovery verifies health, reintegrates the node at the same persisted position, restores traffic, and writes a recovery event.
11. Faults, incidents, telemetry, activities and recovery records are persisted in PostgreSQL.

## API contract

- `GET /api/health`
- `GET /api/network`
- `GET /api/nodes`
- `POST /api/nodes`
- `POST /api/ai/predict`
- `GET /api/incidents`
- `POST /api/operator/repair/{nodeId}`
- `GET /api/history`
- `GET /api/recovery`
- `GET /api/activity`
- `GET /api/dashboard`
- `GET /api/analytics`
- WebSocket/STOMP endpoint: `/ws`, topic `/topic/network`

## Local run

### 1. PostgreSQL

Install PostgreSQL and create database `neuroheal`, or use Docker:

```bash
docker compose up -d postgres
```

### 2. AI service

```bash
cd ai_service
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8090
```

### 3. Spring Boot

Use Java 21 and Maven 3.9+:

```bash
cd backend
mvn spring-boot:run
```

Backend: `http://localhost:8087`
AI service: `http://localhost:8090`

### 4. Frontend

Replace the Phase 1 `src/services/api.js` and `src/context/ManetContext.jsx` with the files in `frontend-integration/`.
Set:

```env
VITE_API_BASE_URL=http://localhost:8087/api
```

## Firebase authentication

The frontend continues to authenticate with Firebase Web SDK. For production, enable backend token validation:

```env
FIREBASE_ENABLED=true
FIREBASE_SERVICE_ACCOUNT_PATH=/absolute/path/to/firebase-service-account.json
```

Never commit the Firebase service-account JSON file. The backend validates the `Authorization: Bearer <Firebase ID token>` header on API requests when enabled.

For local backend-only development, `FIREBASE_ENABLED=false` is intentional so the API can be tested without a service account.

## Production notes

- Use HTTPS for frontend/backend and secure WebSocket transport.
- Store secrets in environment variables or a secrets manager.
- Move Hibernate schema management to Flyway/Liquibase before production.
- Replace the heuristic AI endpoint with the trained model artifacts when the final model is approved; the REST contract does not need to change.
- Use a production broker (or Redis-backed WebSocket/event infrastructure) if the deployment becomes multi-instance.
