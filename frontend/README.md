# AI-Powered Self-Healing Mesh Network — Phase 1 Frontend

Production-oriented React/Vite frontend for the virtual ad-hoc network operations console.

## Included in Phase 1

- Firebase-ready operator authentication and forgot-password flow
- Fixed sidebar and fixed top bar
- Dashboard
- Live Network topology with continuous telemetry updates
- Add virtual node modal
- Node selection and live node telemetry
- AI Prediction control and risk table
- Medium fault behavior: orange, monitored, remains connected
- Critical fault behavior: red, temporarily isolated
- AI recovery simulation when the recovery classifier selects self-healing
- Operator repair workflow when operator intervention is selected
- Node health verification and reintegration behavior
- Recovery & Fault History
- Network Analytics
- Settings
- Local frontend state designed to be replaced by Phase 2 Spring Boot APIs
- `src/services/api.js` API adapter for Phase 2

## Requirements

- Node.js 20+ recommended
- npm 10+

## Run

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

## Firebase configuration

Copy `.env.example` to `.env` and fill in the Firebase Web App values:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_API_BASE_URL=http://localhost:8080/api
```

Enable Email/Password authentication in Firebase Authentication for the production login flow.

If Firebase variables are not present, the UI starts in a clearly marked local development mode so the Phase 1 interface can still be inspected. Production deployment should always configure Firebase.

## Phase 1 architecture

```text
src/
  components/UI.jsx          Shared UI primitives
  context/ManetContext.jsx   Virtual network state + simulation behavior
  pages/                     Individual application pages
  services/firebase.js       Firebase authentication adapter
  services/api.js            Phase 2 API adapter
  App.jsx                    Routing + shell
  main.jsx                   Application entry
  styles.jsx                 All frontend styling (no extra CSS file)
```

## Phase 2 integration contract

The frontend API adapter is prepared for these logical backend operations:

- `GET /api/network`
- `GET /api/nodes`
- `POST /api/nodes`
- `POST /api/ai/predict`
- `POST /api/operator/repair/{nodeId}`
- `GET /api/history`

Phase 2 will move authoritative simulation state, persistence, WebSocket events and recovery records to Spring Boot + PostgreSQL.

## Phase 3 integration

The frontend should not contain trained model logic. Phase 3 will provide the AI service behind the Spring Boot backend for prediction, fault classification, recoverability and self-healing decisions.
