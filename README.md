# NetworkHeal - AI-Powered Predictive Self-Healing MANET

**An intelligent network monitoring, fault prediction, and self-healing platform for Mobile Ad Hoc Networks (MANETs).**

## 1. Project Overview

NetworkHeal is an AI-powered network management and predictive self-healing system designed to monitor, simulate, predict, detect, and recover from network faults in Mobile Ad Hoc Networks (MANETs).

A MANET is a decentralized wireless network in which nodes communicate without relying on fixed infrastructure. Nodes may move, lose connectivity, experience battery degradation, or encounter communication failures. These changes can disrupt routing, packet delivery, and overall network performance.

Traditional network management systems often react to failures after they occur. NetworkHeal aims to improve this process by using machine learning models to analyze network telemetry, identify potential faults, assess recovery options, and coordinate appropriate healing actions.

The project combines a virtual MANET simulator, a web-based monitoring dashboard, a Java backend, a relational database, and a Python-based AI service into a unified platform.

The primary objective is to demonstrate how predictive intelligence and automated recovery mechanisms can improve network reliability, fault detection, and communication continuity.

## 2. Key Objectives

- Simulate a virtual MANET containing interconnected network nodes.
- Generate realistic network telemetry and time-series datasets.
- Monitor node health, battery levels, signal quality, traffic, and connectivity.
- Predict potential node and communication failures before or during their occurrence.
- Detect abnormal network behavior using machine learning.
- Classify faults according to their recovery requirements.
- Automatically recover faults that can be addressed through software-based network actions.
- Identify hardware-related or physically recoverable faults requiring operator intervention.
- Maintain network communication by finding alternative routes when possible.
- Record predictions, fault events, recovery actions, and node states in a persistent database.
- Provide a visual dashboard for monitoring the network and evaluating the system's performance.

## 3. System Architecture

NetworkHeal follows a modular architecture in which the frontend, backend, AI service, database, and virtual MANET simulator have separate responsibilities.

### Architecture Diagram

<table>
  <tr>
    <td colspan="3" align="center"><strong>USER / NETWORK OPERATOR</strong></td>
  </tr>
  <tr>
    <td colspan="3" align="center">↓</td>
  </tr>
  <tr>
    <td colspan="3" align="center"><strong>FRONTEND LAYER</strong><br/>React Dashboard<br/>Network Topology Visualization<br/>Monitoring, Alerts and Recovery Panels</td>
  </tr>
  <tr>
    <td colspan="3" align="center">↕ REST API</td>
  </tr>
  <tr>
    <td colspan="3" align="center"><strong>BACKEND LAYER - SPRING BOOT</strong><br/>REST API · Simulation Management<br/>Fault Detection and Classification<br/>Recovery Coordination and Verification</td>
  </tr>
  <tr>
    <td align="center">↙</td>
    <td align="center">↓</td>
    <td align="center">↘</td>
  </tr>
  <tr>
    <td align="center"><strong>VIRTUAL MANET SIMULATOR</strong><br/>Virtual Nodes<br/>Mobility and Traffic<br/>Battery and Signal Simulation<br/>Link and Node Faults</td>
    <td align="center"><strong>AI SERVICE</strong><br/>Python FastAPI<br/>Random Forest<br/>XGBoost<br/>LSTM<br/>Isolation Forest<br/>Recovery Engine</td>
    <td align="center"><strong>DATA LAYER</strong><br/>PostgreSQL<br/>Network Nodes<br/>Telemetry and Incidents<br/>Predictions and Recovery Records</td>
  </tr>
  <tr>
    <td align="center">↓</td>
    <td align="center">↓</td>
    <td align="center">↕</td>
  </tr>
  <tr>
    <td align="center"><strong>SIMULATION DATASETS</strong><br/>Link Quality Time Series<br/>Normal Network Behavior<br/>Recovery Outcomes</td>
    <td align="center"><strong>AI PREDICTIONS</strong><br/>Fault Risk<br/>Anomaly Detection<br/>Recovery Recommendations</td>
    <td align="center"><strong>PERSISTENT STORAGE</strong><br/>Simulation and Recovery History</td>
  </tr>
</table>

### Component Responsibilities

| Component | Responsibility |
|---|---|
| React Frontend | Displays the dashboard, network topology, node health, AI predictions, alerts, and operator controls. |
| Spring Boot Backend | Manages REST APIs, simulation coordination, telemetry processing, database operations, and recovery workflows. |
| Virtual MANET Simulator | Simulates network nodes, connectivity, mobility, traffic, battery behavior, signal conditions, and fault scenarios. |
| Python FastAPI Service | Provides AI inference, anomaly detection, and recovery-related decisions. |
| Random Forest and XGBoost | Support network fault prediction and classification. |
| LSTM | Processes link-quality time-series data for prediction. |
| Isolation Forest | Detects anomalous network behavior. |
| Recovery Engine | Selects and verifies appropriate recovery actions. |
| PostgreSQL Database | Stores network nodes, telemetry, incidents, predictions, and recovery records. |
| Simulation Datasets | Support AI model training and evaluation using link-quality, normal-behavior, and recovery-outcome data. |

### System Workflow

1. The virtual MANET simulator generates network activity and telemetry.
2. The Spring Boot backend coordinates simulation, processes network information, and communicates with the AI service.
3. AI models evaluate network conditions and provide predictions or anomaly-detection results.
4. The recovery workflow determines an appropriate response, including AI-based recovery or operator intervention where required.
5. The backend persists relevant records in PostgreSQL and exposes the results through REST APIs.
6. The React dashboard displays network status, detected faults, predictions, and recovery outcomes.

## 4. Technology Stack

### Frontend

- React.js
- JavaScript
- Tailwind CSS
- Recharts for charts and network telemetry visualization
- Cytoscape.js and related graph visualization tools, where integrated
- REST API integration with the backend

### Backend

- Java 21
- Spring Boot 3
- Spring Web
- Spring Data JPA
- Spring Security, where configured
- Hibernate
- WebSocket support, where configured

### AI Service

- Python
- FastAPI
- Uvicorn
- Scikit-learn
- XGBoost
- TensorFlow or PyTorch for deep-learning workflows
- NumPy and Pandas

### Database

- PostgreSQL

### Development and Deployment

- Git and GitHub
- Maven
- npm
- Environment variables for application configuration
- Separate backend and AI service processes

## 5. Virtual MANET Simulation

The virtual MANET simulator provides an environment for creating nodes, generating telemetry, introducing faults, and observing network behavior without requiring physical wireless hardware.

### 5.1 Virtual Nodes

Each simulated node represents a participant in the network. Depending on the implementation, a node can contain attributes such as:

- Node identifier
- Position and connectivity information
- Battery level and battery health
- Signal strength and link quality
- CPU and memory utilization
- Packet transmission and reception statistics
- Packet loss and latency
- Node operational state
- Current fault status
- Prediction and recovery information

### 5.2 Simulation Modules

The simulator can be organized into the following modules:

1. **Virtual Node Engine:** Creates and manages simulated network nodes.
2. **Mobility Simulator:** Models node movement and changing network topology.
3. **Packet Generator:** Produces simulated packet transmission and reception events.
4. **Traffic Generator:** Models varying network traffic loads.
5. **Battery Simulator:** Represents battery consumption and degradation.
6. **Signal Simulator:** Models signal quality and communication conditions.
7. **Link Failure Simulator:** Introduces link disruptions and connectivity failures.
8. **Fault Injector:** Applies selected fault scenarios to specified nodes or links.

The behavior of each module should be validated against the actual simulator implementation.

### 5.3 Fault Simulation

The system can be evaluated using controlled scenarios such as:

- Battery degradation
- Low battery
- Node failure
- Link failure
- Route failure
- Congestion
- Packet loss
- Signal loss
- High CPU utilization
- High memory utilization
- Normal network operation

Fault injection should affect only the intended nodes or links according to the configured scenario. This makes the resulting telemetry and datasets more useful for model training and evaluation.

## 6. AI Prediction and Fault Classification

NetworkHeal separates prediction, fault classification, recovery decisions, and recovery verification.

A prediction is an assessment of network conditions. A recovery decision determines what action should follow. Recovery verification checks whether the action achieved its intended result.

These are separate stages and should not be treated as interchangeable.

### 6.1 Random Forest

Random Forest is used as a machine learning approach for evaluating structured network telemetry.

Potential input features include battery health, packet loss, signal strength, CPU usage, memory usage, and network connectivity.

Depending on the trained model, outputs can include a fault classification, a predicted failure, or a probability score.

### 6.2 XGBoost

XGBoost provides a gradient-boosted tree approach for analyzing network telemetry and identifying patterns associated with failures.

Its performance should be compared with other models using held-out evaluation data rather than assumed from the algorithm alone.

### 6.3 LSTM

Long Short-Term Memory networks are designed to learn temporal patterns in sequential data.

For NetworkHeal, the LSTM model can analyze time-series telemetry to estimate changes in link quality and identify potentially deteriorating communication conditions.

The model requires correctly ordered observations and a preprocessing pipeline consistent with its training configuration.

### 6.4 Isolation Forest

Isolation Forest is an unsupervised anomaly-detection algorithm.

It can identify observations that differ significantly from learned normal network behavior. Such observations can be investigated as possible faults.

An anomaly does not automatically prove that a particular fault occurred. Additional telemetry and classification logic may be required.

### 6.5 Recovery Decision Engine

The recovery decision engine evaluates the predicted fault, node state, and available recovery options.

Its responsibilities include:

- Determining whether automatic recovery is applicable.
- Identifying cases that require operator intervention.
- Selecting an appropriate recovery action.
- Prioritizing recovery when multiple incidents exist.
- Verifying whether the network state improved after recovery.
- Updating the node and incident state following a successful action.

The engine should not declare a fault healed merely because a recovery request was accepted. The relevant network conditions must be checked again.

## 7. AI Recovery and Operator Recovery

NetworkHeal distinguishes between faults that can potentially be corrected through software-based network actions and faults that require physical inspection or operator intervention.

### 7.1 Faults Eligible for AI-Based Recovery

The configured classification includes:

- `LINK_FAILURE`
- `ROUTE_FAILURE`
- `CONGESTION`
- `PACKET_LOSS`
- `SIGNAL_LOSS`
- `HIGH_CPU`
- `HIGH_MEMORY`
- `Normal`

Possible recovery actions include route recalculation, alternative-path selection, traffic redistribution, and other corrective actions supported by the implementation.

Eligibility does not guarantee successful recovery. For example, a signal-loss condition caused by physical damage may require operator intervention even if the fault initially appears eligible for automated recovery.

`Normal` represents the absence of a detected fault requiring recovery, rather than a fault that needs to be healed.

### 7.2 Faults Requiring Operator Intervention

The configured operator-recovery classification includes:

- `LOW_BATTERY`
- `Battery_Degradation`
- `Battery Hardware Degradation`
- `NODE_FAILURE`

These conditions may require battery replacement, hardware inspection, physical maintenance, or manual node restoration.

The system can detect and report such faults, but a software recovery decision must not be mistaken for an actual hardware repair.

### 7.3 Recovery Classification

The prediction response can communicate recovery eligibility using fields such as:

- `ai_recovery_available`
- `operator_action_required`
- `recovery_decision`
- `recommended_action`
- `recovery_priority`
- `visual_state`
- `isolated`

The values must be derived from the actual prediction and recovery logic, not fabricated for display purposes.

## 8. Predictive Self-Healing Workflow

The intended end-to-end workflow is:

1. **Collect telemetry:** The simulator produces current measurements for eligible nodes and network links.
2. **Expose telemetry:** The Spring Boot backend provides the relevant network data through its APIs.
3. **Select a node:** The prediction scheduler chooses an eligible node for the current prediction cycle.
4. **Run inference:** The AI service evaluates the node's telemetry using the configured models.
5. **Classify the fault:** The backend or recovery engine determines the fault category and recovery eligibility.
6. **Choose an action:** The system selects an appropriate software recovery action or marks the incident for operator intervention.
7. **Execute recovery:** An eligible automated action is applied to the simulated network.
8. **Verify recovery:** The system evaluates the resulting node and network conditions.
9. **Persist the result:** Predictions, fault events, and recovery outcomes are stored in the database where persistence is implemented.
10. **Update the dashboard:** The frontend displays the current node state, prediction results, alerts, and recovery status.

### Prediction-Cycle Behavior

A prediction cycle should use current telemetry from the backend rather than relying on hardcoded node values.

Each request should evaluate one eligible node. Repeated cycles should advance across eligible nodes according to the configured selection strategy instead of repeatedly prioritizing the same node when other eligible nodes remain.

The selection strategy should define how to handle unavailable nodes, completed cycles, and nodes that become ineligible during processing.

## 9. Network Routing and Isolation

A self-healing network should aim to preserve communication whenever a viable alternative path exists.

When a link or node becomes unavailable, the routing logic can evaluate alternative paths through healthy, connected nodes.

The intended behavior is:

- Detect unavailable links or nodes.
- Exclude unusable paths from route selection.
- Identify a viable alternative path where possible.
- Update routing decisions.
- Track whether communication has been restored.
- Reintegrate a repaired node only after the relevant recovery checks succeed.

An isolated node may be unable to participate in normal forwarding. Other connected nodes should continue communicating if the remaining topology supports an alternative route.

If no valid route exists, the system should report that limitation instead of claiming uninterrupted communication.

## 10. Dataset Generation

Training and evaluating AI models requires datasets that accurately represent normal behavior, changing network conditions, and fault recovery outcomes.

NetworkHeal uses simulation-generated data to support these workflows.

### 10.1 `link_quality_timeseries.csv`

**Purpose:** Time-series training and evaluation for the LSTM link-quality model.

Potential columns include:

- Timestamp
- Node identifier
- Link identifier
- Signal strength
- Link quality
- Packet loss
- Latency
- Target link-quality value or future measurement

The actual columns must match the preprocessing and inference pipeline used by the model.

### 10.2 `normal_network_behavior.csv`

**Purpose:** Establish baseline network behavior for Isolation Forest anomaly detection.

Potential features include:

- Battery level
- CPU utilization
- Memory utilization
- Signal quality
- Packet loss
- Latency
- Throughput
- Connectivity indicators

Normal training samples should represent the intended normal operating conditions. Evaluation should also include appropriate abnormal examples.

### 10.3 `recovery_outcome_dataset.csv`

**Purpose:** Support analysis or training of the recovery decision engine.

Potential columns include:

- Incident identifier
- Node identifier
- Fault category
- Network conditions before recovery
- Recovery action
- Network conditions after recovery
- Recovery success indicator
- Recovery duration
- Operator intervention requirement

The dataset should contain genuine recorded simulation outcomes. A recovery action should not be labeled successful unless the corresponding outcome supports that conclusion.

### Dataset Quality Requirements

- Use consistent feature names and data types.
- Handle missing values and invalid measurements.
- Keep training and evaluation data appropriately separated.
- Avoid leaking future information into prediction inputs.
- Preserve timestamps and temporal ordering for sequence models.
- Record the simulation scenario and fault parameters when available.
- Use the same preprocessing rules during training and inference.

## 11. Database Design

PostgreSQL provides persistent storage for the platform.

Depending on the actual entity definitions, the database can organize information into the following logical categories:

| Data category | Purpose |
|---|---|
| Nodes | Node identifiers, configuration, and current operational state |
| Telemetry | Measurements collected from simulated nodes |
| Predictions | Model outputs, probabilities, and predicted fault categories |
| Incidents | Detected faults, severity, and incident status |
| Recovery actions | Selected action, execution status, and result |
| Recovery history | Verification results and historical state changes |
| Simulation configuration | Simulation parameters and fault scenarios |

These categories describe the intended data model and are not a claim that every category already exists as a separate database table.

### Database Consistency

A successful healing operation should update the relevant persistent records and return a result that the frontend can retrieve.

For example, if the AI service heals a node, the incident status and recovery history should reflect the verified outcome. If an operator repairs a node, the backend should persist the repair and updated node state.

Frontend-only state changes are not sufficient for persistent recovery management.

## 12. API Architecture

The backend and AI service communicate through HTTP APIs.

The endpoints below reflect the project's configured API naming conventions. Verify their request schemas, HTTP methods, and implementation details in the source code before integrating external clients.

### 12.1 AI Service Endpoints

The Python service is configured to run on port `8006` in the current development setup.

| Endpoint | Intended responsibility |
|---|---|
| `/api/v1/predictions/evaluate` | Evaluate prediction requests |
| `/api/v1/ai/predict` | Run AI prediction logic |
| `/api/v1/recovery/decide` | Determine an appropriate recovery decision |
| `/api/v1/recovery/verify` | Verify the outcome of a recovery action |
| `/api/v1/recovery/reintegrate` | Handle node reintegration after recovery |
| `/ai/random-forest` | Random Forest model integration |
| `/ai/xgboost` | XGBoost model integration |
| `/ai/lstm` | LSTM model integration |
| `/ai/isolation` | Isolation Forest model integration |
| `/ai/recovery` | Recovery decision integration |
| `/ai/retrain` | Model retraining workflow, if implemented |
| `/ai/predict-all` | Combined prediction workflow, if implemented |

These paths identify configured interfaces; the availability and exact behavior of each endpoint depend on the active application version.

### 12.2 Spring Boot Backend

The frontend communicates with the Java backend for operations such as:

- Retrieving node and network information.
- Creating and deleting simulated nodes.
- Retrieving current telemetry.
- Initiating prediction cycles.
- Viewing prediction and incident results.
- Executing supported recovery actions.
- Handling operator repair operations.
- Retrieving recovery history and simulation state.

Use the actual Spring controller mappings to determine the exact endpoint paths.

### 12.3 API Response Considerations

Prediction and recovery responses may include fields such as:

```json
{
  "node_id": "N2",
  "incident_required": true,
  "severity": "HIGH",
  "visual_state": "FAULT_PREDICTED",
  "isolated": false,
  "recovery_priority": 1,
  "fault_type": "LINK_FAILURE",
  "prediction_probability": 0.91,
  "failure_probability": 0.84,
  "recommended_action": "RECALCULATE_ROUTE",
  "recovery_decision": "AI_RECOVERY",
  "ai_recovery_available": true,
  "operator_action_required": false
}
```

This is an illustrative response structure, not a guaranteed response from the running application. Field names, allowed values, and numerical outputs must match the implemented service.

## 13. Frontend Dashboard

The React frontend provides a visual interface for interacting with the simulated network.

Depending on the enabled pages and implemented features, the dashboard can provide:

- Network topology visualization.
- Node creation and deletion controls.
- Zoom and network navigation.
- Node health indicators.
- Telemetry charts and network statistics.
- AI prediction results.
- Fault alerts and severity indicators.
- Recovery decisions and status.
- Operator repair controls.
- Simulation and prediction-cycle controls.
- Recovery history and incident tracking.

### Node States

The visual representation should be consistent with the backend's actual state.

For example:

- **Healthy:** The node is operating normally.
- **Fault predicted:** The AI has identified a potential fault.
- **Isolated:** The node is excluded from normal network participation.
- **Recovering:** A recovery operation is in progress.
- **Recovered:** The relevant recovery checks have succeeded.
- **Operator action required:** The fault requires manual or physical intervention.

The exact visual labels and colors depend on the frontend configuration.

The dashboard should distinguish a predicted fault from a confirmed failure and distinguish a requested recovery from a verified recovery.

## 14. Installation and Setup

### Prerequisites

Install the following tools:

- Java Development Kit 21
- Maven or the project's Maven Wrapper
- Node.js and npm
- Python 3.10 or a compatible version supported by the installed dependencies
- PostgreSQL
- Git

The Python version must also be compatible with the project's installed machine-learning libraries and model artifacts.

### Step 1: Obtain the Project

Clone the repository or extract the project archive.

```bash
git clone <YOUR_REPOSITORY_URL>
cd <YOUR_PROJECT_DIRECTORY>
```

Replace the placeholders with the actual repository URL and project directory.

### Step 2: Configure PostgreSQL

Create a database and a dedicated database user, or use an existing development database.

Example SQL:

```sql
CREATE DATABASE networkheal;
```

Configure the connection details using the application's supported environment variables.

Example:

```env
DB_URL=jdbc:postgresql://localhost:5432/networkheal
DB_USERNAME=your_database_user
DB_PASSWORD=your_database_password
```

The Spring Boot configuration must map these variables to the correct datasource properties.

Do not commit real database credentials to source control.

### Step 3: Configure the Spring Boot Backend

Navigate to the actual backend directory containing `pom.xml`.

On Windows:

```powershell
.\mvnw.cmd clean install
.\mvnw.cmd spring-boot:run
```

On Linux or macOS:

```bash
chmod +x mvnw
./mvnw clean install
./mvnw spring-boot:run
```

If the project uses a globally installed Maven version instead of the wrapper, use `mvn` commands.

Confirm that the configured server port is available and that the database connection succeeds.

### Step 4: Configure the AI Service

Navigate to the Python AI service directory containing its dependency file.

Create and activate a virtual environment:

```bash
python -m venv .venv
```

Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

Linux or macOS:

```bash
source .venv/bin/activate
```

Install the project's dependencies:

```bash
pip install -r requirements.txt
```

Start the FastAPI application using the actual Python module that defines the FastAPI instance.

Example:

```bash
uvicorn main:app --host 0.0.0.0 --port 8006
```

Here, `main:app` assumes a `main.py` file containing an `app` object. Replace it if the project uses another module or application variable.

The development endpoint is:

```text
http://localhost:8006
```

If enabled, interactive API documentation is generally available at:

```text
http://localhost:8006/docs
```

### Step 5: Configure the Frontend

Navigate to the React frontend directory containing `package.json`.

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Configure the frontend's API base URL to point to the running Spring Boot backend.

For local development, the frontend and backend must agree on the configured backend port. Enable appropriate CORS settings if they run on different origins.

### Step 6: Start and Verify the Complete System

Start PostgreSQL, the backend, the AI service, and the frontend.

Then verify that:

1. The frontend can retrieve network information.
2. The backend can communicate with PostgreSQL.
3. The backend can reach the AI service.
4. Prediction requests use current node telemetry.
5. The AI service returns valid responses.
6. Fault classifications match the configured recovery rules.
7. Recovery results are verified against network state.
8. Database records reflect the actual outcome.
9. The frontend displays the updated state after recovery.

The exact ports, module names, environment variable names, and launch commands must be reconciled with the project's configuration files.

## 15. Environment Configuration

Keep configuration separate from application source code.

A typical local configuration may include:

```env
# Database
DB_URL=jdbc:postgresql://localhost:5432/networkheal
DB_USERNAME=your_database_user
DB_PASSWORD=your_database_password

# AI service
AI_SERVICE_URL=http://localhost:8006

# Backend
SERVER_PORT=8087

# Security
JWT_SECRET=replace_with_a_secure_random_secret
```

These names are examples of configuration conventions. Use the names expected by the actual Spring Boot and Python applications.

Never use the example credentials in production. Store secrets securely, and ensure the AI service is accessible only to authorized callers in production environments.

## 16. Testing and Evaluation

A self-healing network system must be evaluated through repeatable experiments, not only by confirming that its APIs and dashboard are operational.

### 16.1 Functional Testing

Test the following behaviors:

- Node creation and deletion.
- Telemetry generation.
- Prediction-cycle node selection.
- AI model invocation.
- Fault classification.
- Recovery action selection.
- Operator intervention handling.
- Node isolation and reintegration.
- Recovery-state persistence.
- Frontend refresh and synchronization.

### 16.2 Model Evaluation

For fault classification, evaluate appropriate metrics such as:

- Precision
- Recall
- F1-score
- Confusion matrix
- False-positive rate
- False-negative rate

For failure probabilities, assess calibration and choose suitable decision thresholds based on the intended operational requirements.

For time-series predictions, select appropriate regression or forecasting metrics that correspond to the model's actual output.

For anomaly detection, evaluate whether the model identifies meaningful abnormal scenarios without generating excessive false alarms.

### 16.3 Recovery Evaluation

Measure:

- Fault detection time.
- Recovery decision time.
- Recovery completion time.
- Recovery success rate.
- Packet delivery ratio before and after recovery.
- End-to-end latency.
- Packet loss.
- Network connectivity.
- Network overhead.
- Number of successful alternative-route selections.
- Number of faults requiring operator intervention.

### 16.4 Comparative Experiments

Where possible, compare the proposed system against a baseline without predictive recovery.

Use the same initial network conditions, node counts, fault scenarios, and traffic configurations across experiments.

Repeat experiments where appropriate and report sample sizes, measurement procedures, and limitations.

Do not claim that NetworkHeal improves reliability or outperforms a baseline until the experimental results support those conclusions.

## 17. Research Contribution

The project explores the integration of predictive analytics and recovery orchestration within a simulated MANET environment.

Its research objectives include:

1. **Predictive monitoring:** Use network telemetry to identify deteriorating conditions.
2. **Multi-model intelligence:** Combine complementary machine-learning techniques for temporal forecasting, structured classification, and anomaly detection.
3. **Recovery-aware classification:** Separate faults suitable for automated network actions from faults requiring operator intervention.
4. **Self-healing orchestration:** Coordinate recovery actions and verify their outcomes.
5. **Communication continuity:** Evaluate alternative routing and network connectivity during failures.
6. **Experimental validation:** Measure detection accuracy, recovery effectiveness, and network performance under controlled fault scenarios.

The central research question is whether AI-assisted fault prediction and recovery coordination can improve the resilience of a MANET compared with an appropriate baseline.

A convincing evaluation should include repeatable experiments, clearly defined metrics, documented datasets, and results from actual simulator executions.

## 18. Current Development Status

The project has been developed in phases.

| Phase | Scope |
|---|---|
| Phase 1 | Frontend dashboard and user interface |
| Phase 2 | Spring Boot backend and PostgreSQL integration |
| Phase 3 | Python AI service and model integration |
| Evaluation | Fault injection, recovery verification, dataset validation, and experimental analysis |

The exact completion status of individual features should be confirmed against the current source code and successful test results.

The project includes work on Random Forest, XGBoost, and LSTM, with Isolation Forest and recovery-engine functionality forming part of the broader AI workflow. A model should be described as fully integrated only when its training artifacts, preprocessing, inference, and expected outputs have been validated.

## 19. Limitations

The following limitations should be considered when interpreting results:

- A virtual MANET does not fully reproduce real-world radio propagation, interference, mobility, and hardware behavior.
- Model accuracy depends on the quality, representativeness, and labeling of the training data.
- A predicted fault may not occur, and an actual fault may go undetected.
- Some faults cannot be corrected through software alone.
- Alternative routing cannot guarantee communication when the topology has no viable path.
- Recovery success requires verification using actual post-recovery conditions.
- Simulator results do not automatically establish real-world performance.
- Research claims require experimental evidence and reproducible evaluation.

## 20. Future Enhancements

Potential future improvements include:

- Integration with a more realistic network simulator or physical MANET testbed.
- More advanced mobility and radio-propagation models.
- Adaptive prediction thresholds.
- Explainable AI for fault predictions.
- Improved recovery policies based on topology and node constraints.
- Robust model monitoring and retraining pipelines.
- Real-time telemetry streaming and event processing.
- More comprehensive recovery auditing.
- Distributed AI inference for larger networks.
- Reproducible benchmarks and statistically supported performance comparisons.

## 21. Security and Reliability

For secure and reliable operation:

- Keep database and authentication secrets outside source control.
- Validate API inputs and handle malformed requests.
- Restrict access to recovery and operator-control endpoints.
- Apply appropriate authentication and authorization.
- Add timeouts and error handling for backend-to-AI requests.
- Prevent repeated recovery attempts from causing inconsistent state.
- Persist recovery outcomes transactionally where appropriate.
- Log significant prediction and recovery events without exposing secrets.
- Validate AI outputs before executing recovery actions.
- Handle unavailable services and failed database operations explicitly.

## 22. Contributions and Team Responsibilities

NetworkHeal was developed collaboratively, with each team member contributing to a major component of the system.

- **Pratik Pokhrel - Backend, MANET Simulation, System Integration:** Led the development of the backend and virtual MANET simulation system. Designed the recovery engine architecture and workflow, including recovery decision logic, fault classification, AI-based versus operator-assisted recovery, recovery coordination, and verification patterns. Developed the backend integration for running AI models and established API connections between the Spring Boot backend and the Python AI service. Also contributed to the core system architecture, network simulation workflows, and coordination of prediction and recovery operations.

- **Asif Sapkota - AI Model Development:** Developed the four AI models used in the project, excluding the recovery model. Contributed to the machine-learning components responsible for analyzing network telemetry, predicting faults, and detecting abnormal network behavior.

- **Taj - Frontend Development:** Developed the frontend interface, including the dashboard, network visualization, and user-facing components for monitoring the simulated network and interacting with the system.

- **Sumit - Database Development:** Developed the database component responsible for storing and managing the project's persistent data and supporting backend data operations.

The team collaborated to integrate these components into a unified platform for AI-powered predictive fault detection and self-healing in Mobile Ad Hoc Networks (MANETs).

## 23. License and Rights

This project is licensed under the **MIT License** and is associated with the **School of Computer Engineering (SCE), KIIT Deemed to be University**.

Project ownership and rights are subject to the applicable institutional policies, agreements, and the terms of the MIT License.

The MIT License permits use, modification, distribution, and other activities specified in its terms, provided the required copyright and license notices are retained. Include the complete MIT License text in a `LICENSE` file in the repository and identify the appropriate copyright holder.

The final copyright and ownership notice should be confirmed with KIIT SCE before public distribution to ensure that the repository's licensing terms are consistent with institutional requirements.

## 24. Conclusion

NetworkHeal provides a modular foundation for researching AI-powered predictive self-healing in Mobile Ad Hoc Networks.

By combining a virtual network simulator, machine-learning models, a Java backend, persistent storage, and a visual dashboard, the project creates an environment for investigating fault detection, recovery decisions, network restoration, and operator-assisted maintenance.

The most important next step is rigorous experimental validation: demonstrate that the models identify faults accurately, that recovery actions produce measurable improvements, that node and incident states remain consistent across services, and that the results are reproducible.

**Project focus:** AI-driven fault prediction, recovery-aware classification, and experimentally evaluated self-healing for MANETs.
