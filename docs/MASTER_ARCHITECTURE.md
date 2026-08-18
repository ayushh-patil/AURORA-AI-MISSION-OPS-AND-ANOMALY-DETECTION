# ASTRA: Master System Architecture Document
**Autonomous Satellite Telemetry, Response & Resilience Architecture**

---

> **IMPORTANT DISCLAIMER**  
> ASTRA is a research and educational prototype utilizing a high-fidelity simulated spacecraft digital twin. It is **NOT** a flight-proven or operational satellite control system. It is designed to model, demonstrate, and evaluate autonomous spacecraft mission-operations, closed-loop anomaly response, and human-in-the-loop safety verification based on publicly available ISRO (Indian Space Research Organisation) and international space agency mission-operations concepts.

---

## Table of Contents
1. [Project Purpose](#1-project-purpose)
2. [System Goals](#2-system-goals)
3. [Non-Goals](#3-non-goals)
4. [Overall Architecture](#4-overall-architecture)
5. [Frontend Architecture](#5-frontend-architecture)
6. [Backend Architecture](#6-backend-architecture)
7. [Digital Twin Architecture](#7-digital-twin-architecture)
8. [ML Architecture](#8-ml-architecture)
9. [FDIR (Fault Detection, Isolation & Recovery) Architecture](#9-fdir-architecture)
10. [3D Visualization Architecture](#10-3d-visualization-architecture)
11. [WebSocket & Event Architecture](#11-websocket--event-architecture)
12. [Database Architecture](#12-database-architecture)
13. [Mission Planning Architecture](#13-mission-planning-architecture)
14. [Demo Scenario Architecture](#14-demo-scenario-architecture)
15. [Testing Strategy](#15-testing-strategy)
16. [Development Phases](#16-development-phases)
17. [Safety Boundaries & Guardrails](#17-safety-boundaries--guardrails)
18. [Technology Choices](#18-technology-choices)
19. [End-to-End Data Flow](#19-end-to-end-data-flow)
20. [State Ownership Rules](#20-state-ownership-rules)

---

## 1. Project Purpose

ASTRA (Autonomous Satellite Telemetry, Response & Resilience Architecture) is an advanced mission-operations simulation platform engineered to solve critical operational bottlenecks in satellite fleet management. Modern satellite operations face increasing telemetry density, complex multi-subsystem interdependencies, and latency constraints during critical anomalies (e.g., ground-station loss-of-signal windows or eclipse passages).

ASTRA demonstrates a complete, autonomous, safe, and explainable **closed-loop spacecraft telemetry processing and contingency response system**. Drawing inspiration from ISRO mission operations (e.g., IRS, INSAT, Chandrayaan, and Mangalyaan operations handbooks, FDIR concepts, and Virtual Control Centre paradigms), ASTRA bridges the gap between traditional threshold-based telemetry monitoring and AI-driven autonomous state estimation, predictive maintenance, and closed-loop contingency recovery.

---

## 2. System Goals

1. **Complete Closed-Loop Operation**:
   Execute the full 16-stage autonomous lifecycle:
   `Telemetry` $\rightarrow$ `State Estimation` $\rightarrow$ `Health Monitoring` $\rightarrow$ `Anomaly Detection` $\rightarrow$ `Trend Analysis` $\rightarrow$ `Fault Diagnosis` $\rightarrow$ `Fault Isolation` $\rightarrow$ `FDIR Action Generation` $\rightarrow$ `Response Simulation` $\rightarrow$ `Safety Validation` $\rightarrow$ `Human Approval / Autonomous Execution` $\rightarrow$ `Simulated Command Execution` $\rightarrow$ `Spacecraft State Change` $\rightarrow$ `Recovery Verification` $\rightarrow$ `Event Logging` $\rightarrow$ `Historical Learning / Analysis`.

2. **Digital Twin Single Source of Truth**:
   Maintain a physics-informed spacecraft Digital Twin backend that retains total authority over spacecraft state (attitude, power budget, thermal distribution, reaction wheel RPM, thruster status, payload states, orbit propagation, and subsystem fault flags).

3. **Deterministic & Live 3D Telemetry Synchronization**:
   Render a real-time React Three Fiber / Three.js 3D satellite visualization driven **exclusively** by telemetry streams broadcast from the Digital Twin over WebSockets. The visualization must react deterministically to physical state changes (solar panel deployment, reaction wheel isolation/deceleration, payload powering down, thermal hotspot highlights, safe-mode sun-pointing reorientation).

4. **Safety-First FDIR & Explainability**:
   Provide multi-tiered Fault Detection, Isolation, and Recovery with strict boundary constraints. High-risk actions require explicit human operator approval via interactive approval gates, supported by clear, explainable decision paths (XAI) detailing *why* an anomaly was declared, *what* isolation was applied, and *how* the recovery procedure was validated.

5. **Integrated ML Pipeline**:
   Combine real-time anomaly detection (isolation forests, autoencoders, trend forecasting) with predictive maintenance estimates (Remaining Useful Life - RUL) for critical components such as reaction wheel bearings, battery state-of-health (SoH), and thruster propellant budgets.

---

## 3. Non-Goals

1. **Flight Hardware Integration**: ASTRA is not designed to interface directly with real flight hardware or raw CCSDS radio hardware modems. It interfaces with an internal physics simulation model.
2. **Generic CAD Viewer**: The 3D view is not a arbitrary CAD editor; it is a telemetry-linked dynamic twin visualization tuned strictly to the ASTRA spacecraft model.
3. **Unvalidated Fully-Autonomous Destructive Actions**: The system will not allow any FDIR recovery plan that violates hard coded safety boundaries (e.g., total power starvation, tumbling beyond reaction wheel authority, unauthorized payload activation) to execute automatically without explicit human override.
4. **Superficial UI Mocking**: Mocking or hardcoding local component states to make buttons appear functional without Digital Twin backing is strictly prohibited. Unimplemented modular features are explicitly flagged as upcoming phases.

---

## 4. Overall Architecture

The system follows a modular micro-service and decoupled component structure across eight designated root directories:

```
ASTRA/
├── frontend/        # React + TypeScript + Vite + Tailwind CSS + shadcn/ui + Recharts
├── backend/         # Python + FastAPI + Async WebSockets + Pydantic
├── ml/              # PyTorch + scikit-learn + NumPy + Pandas anomaly & trend engines
├── simulation/      # Spacecraft Physics Engine, Orbital Dynamics & Subsystem Simulators
├── database/        # PostgreSQL schemas, migrations, and telemetry time-series storage
├── 3d/              # GLTF/GLB models, textures, shaders, and R3F component specs
├── docs/            # Architecture specifications, operational runbooks, and ISRO references
└── tests/           # Pytest backend/ML test suites & Playwright E2E test suites
```

### High-Level System Architecture Diagram

```
+-----------------------------------------------------------------------------------+
|                                  ASTRA FRONTEND                                   |
|  +------------------------+  +--------------------------+  +-------------------+  |
|  |   3D Twin Canvas       |  |  Telemetry Dashboard     |  |  FDIR & Approval  |  |
|  | (React Three Fiber)    |  |  (Recharts / Dynamic UI) |  |     Console       |  |
|  +-----------^------------+  +------------^-------------+  +---------^---------+  |
+--------------|----------------------------|-------------------------|-------------+
               | WebSockets                 | REST / WS               | REST / WS
+--------------v----------------------------v-------------------------v-------------+
|                                  FASTAPI BACKEND                                  |
|  +------------------------+  +--------------------------+  +-------------------+  |
|  | WebSocket Telemetry    |  | Telemetry Router &       |  | FDIR & Command    |  |
|  | Dispatcher             |  | Health Monitor           |  | Dispatch Engine   |  |
|  +-----------^------------+  +------------^-------------+  +---------^---------+  |
+--------------|----------------------------|-------------------------|-------------+
               | IPC / Internal Queue       | Telemetry               | Commands / FDIR
+--------------v----------------------------v-------------------------v-------------+
|                     DIGITAL TWIN & SIMULATION ENGINE                              |
|  +------------------+  +-------------------+  +--------------------------------+  |
|  | Orbital Dynamics |  | Power/Thermal/AOCS|  | Fault Injection &              |  |
|  | & Orbit Prop.    |  | Subsystem Twin    |  | Telemetry Generator            |  |
|  +------------------+  +-------------------+  +--------------------------------+  |
+-------------------------------------------^---------------------------------------+
                                            | Features / Metrics
+-------------------------------------------v---------------------------------------+
|                                ML INFERENCE ENGINE                                |
|  +--------------------+  +-------------------------+  +------------------------+  |
|  | Autoencoder / IF   |  | Prophet / ARIMA Trend   |  | Remaining Useful Life  |  |
|  | Anomaly Detector   |  | Predictor               |  | (RUL) Estimator        |  |
|  +--------------------+  +-------------------------+  +------------------------+  |
+-------------------------------------------^---------------------------------------+
                                            | Persistence
+-------------------------------------------v---------------------------------------+
|                              POSTGRESQL DATABASE                                  |
|  +--------------------+  +-------------------------+  +------------------------+  |
|  | Time-Series        |  | Anomaly Logs &          |  | Audit Trail & Mission  |  |
|  | Telemetry Store    |  | FDIR Action Histories   |  | Execution Plans        |  |
|  +--------------------+  +-------------------------+  +------------------------+  |
+-----------------------------------------------------------------------------------+
```

---

## 5. Frontend Architecture

### 5.1 Technology Stack
- **Framework**: React 18+ with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS with custom HSL dark-space color palette
- **UI Components**: shadcn/ui primitives + Lucide React icons
- **Visualization**: React Three Fiber (R3F), `@react-three/drei`, Three.js
- **Charts & Graphs**: Recharts for high-frequency telemetry multi-line plotting
- **State Management**: Zustand for UI state (e.g., active panel, modal toggles, telemetry filter focus)

### 5.2 Component Breakdown
1. **`TelemetryPanel`**: Renders real-time continuous sparklines, gauge indicators, and subsystem telemetry cards (Power, Thermal, AOCS, Payload, TT&C).
2. **`SatelliteCanvas3D`**: Renders the live satellite digital twin with WebGL/Three.js lighting, orbit path visualization, earth orientation, and physical state visualizers.
3. **`FDIRControlCenter`**: Displays active alerts, fault isolation status, AI-generated candidate response plans, safety validation scorecards, and human approval execution triggers.
4. **`TrendAnalysisView`**: Historical telemetry query interface, ML anomaly likelihood overlays, and RUL degradation curves.
5. **`MissionTimeline`**: Chronological log of telemetry events, automated actions, operator overrides, and state transitions.

---

## 6. Backend Architecture

### 6.1 Technology Stack
- **Framework**: FastAPI (Async Python 3.11+)
- **Validation & Serialization**: Pydantic v2 schemas
- **Concurrency**: `asyncio` event loop for non-blocking telemetry loop execution and WebSockets broadcast
- **ORMs / Database Driver**: `asyncpg` / `SQLAlchemy 2.0` async session manager

### 6.2 Service Architecture
1. **`TelemetryBroadcaster`**: Manages active WebSocket client connections and broadcasts state snapshots at a configurable frequency (10 Hz nominal simulation tick, downsampled 2 Hz broadcast).
2. **`StateEstimationService`**: Ingests raw simulation ticks, calculates derived telemetry parameters (e.g., total power delta, net angular momentum vector, thermal gradients).
3. **`HealthMonitoringService`**: Evaluates single-parameter thresholds and multi-parameter rule chains (e.g., battery temperature $> 45^\circ\text{C}$ AND charging current $> 15\text{A}$).
4. **`FDIREngineService`**: Contains rule-based contingency trees and integrates with ML models to formulate recovery actions.
5. **`SafetyValidatorService`**: Runs candidate FDIR recovery commands against simulated safety guardrails before execution.

---

## 7. Digital Twin Architecture

The Digital Twin is the central simulation state model. It models five core spacecraft subsystems deterministically:

1. **AOCS (Attitude & Orbit Control Subsystem)**:
   - Quaternion-based attitude representation ($\mathbf{q} = [q_0, q_1, q_2, q_3]$).
   - 4-Reaction Wheel pyramid assembly model with individual wheel RPM ($\omega_1, \omega_2, \omega_3, \omega_4$), friction torque loss, and saturation limits.
   - Magnetorquer coil vector modeling for momentum desaturation.
   - Thruster impulse and propellant mass budget tracking.

2. **EPS (Electrical Power Subsystem)**:
   - Dual solar array generation model accounting for sun vector alignment ($\vec{S} \cdot \vec{N}$), orbital eclipse periods, and cell degradation.
   - Li-Ion Battery state-of-charge (SoC 0-100%), voltage output, charge/discharge current, and internal thermal heating.
   - Power Distribution Unit (PDU) bus switches for individual subsystem payload rails.

3. **TCS (Thermal Control Subsystem)**:
   - 8-node lumped parameter thermal model (Core avionics, Battery bay, Payload bay, Solar Panel +X/-X, Reaction Wheel deck, Radiator plate).
   - Radiative heat exchange with deep space ($3\,\text{K}$) and Earth albedo, plus internal electrical dissipation ($I^2R$).
   - Operational thermal heater circuit switches.

4. **Payload Subsystem**:
   - Primary Earth Observation Camera / Synthetic Aperture Radar (SAR) state (OFF / STANDBY / IMAGING / DEGRADED).
   - Data recorder buffer storage (0-100% capacity) and downlink transmitter power.

5. **TT&C (Telemetry, Tracking & Command)**:
   - Ground station line-of-sight visibility windows.
   - Transponder carrier signal strength (RSSI), signal-to-noise ratio (SNR), and command uplink bit-error-rate (BER) injection.

---

## 8. ML Architecture

The ML subsystem runs alongside the digital twin to provide continuous anomaly detection and predictive maintenance.

```
                  +--------------------------------+
                  |  Telemetry Stream Ingestion    |
                  +---------------+----------------+
                                  |
            +---------------------+---------------------+
            |                                           |
+-----------v------------+                 +------------v-----------+
|  Real-Time Anomaly     |                 |  Predictive Maintenance|
|  Detection Pipeline    |                 |  & RUL Pipeline        |
|  - Autoencoders (PyTorch)                |  - XGBoost / Random F. |
|  - Isolation Forests   |                 |  - Remaining Useful Life|
+-----------+------------+                 +------------+-----------+
            |                                           |
            +---------------------+---------------------+
                                  |
                  +---------------+----------------+
                  |   Explainable AI (XAI) Engine  |
                  |   - SHAP Feature Attribution   |
                  |   - Root-Cause Confidence      |
                  +---------------+----------------+
                                  |
                  +---------------+----------------+
                  | Output to FDIR & UI Dashboard  |
                  +--------------------------------+
```

1. **Unsupervised Anomaly Detection**:
   - **Multi-variate Autoencoder (PyTorch)**: Trained on nominal telemetry trajectories. Reconstructs operational telemetry vectors; high reconstruction error ($\text{MSE} > \theta$) triggers an anomaly alert.
   - **Isolation Forest (scikit-learn)**: Provides rapid, low-latency outlier scoring across high-dimensional telemetry parameters.

2. **Trend & Degradation Analysis**:
   - Time-series degradation modeling for component friction (Reaction Wheel bearing wear) and battery capacity fading.

3. **Predictive Maintenance / RUL (Remaining Useful Life)**:
   - Regression models estimating remaining operational hours for reaction wheels under observed vibration/friction trends.

4. **Explainable AI (XAI)**:
   - Integrated SHAP (SHapley Additive exPlanations) engine that attributes anomaly scores to specific telemetry channels (e.g., "92% contribution to Anomaly #A-402 caused by Reaction Wheel 3 Temp + Wheel 3 Vibration").

---

## 9. FDIR Architecture

The Fault Detection, Isolation & Recovery (FDIR) module enforces a 4-tier contingency hierarchy modeled on spacecraft operations standard practice:

```
[Level 0: Component Self-Protection] ---> Local autonomous hardware trip (e.g. over-current breaker)
[Level 1: Subsystem FDIR]          ---> Automated cross-strapping / redundant unit switch (e.g. RW-1 to RW-4)
[Level 2: Spacecraft FDIR]         ---> System safe-mode entry, panel sun-pointing, payload shutdown
[Level 3: Ground-Assisted FDIR]    ---> Complex contingency response requiring Human Operator Approval
```

### Closed-Loop FDIR State Machine

```
              +-------------------+
              |  Nominal Operations|
              +---------+---------+
                        |
                        | Anomaly Detected
                        v
              +-------------------+
              | Anomaly Diagnosis |
              |  & Isolation      |
              +---------+---------+
                        |
                        | Generate FDIR Plan
                        v
              +-------------------+
              | Safety Validation |
              |    Simulation     |
              +----+---------+----+
                   |         |
     Passed (Auto) |         | Needs Human Approval
                   |         v
                   |    +-------------------+
                   |    |   Human Approval  |
                   |    |   Gate (UI)       |
                   |    +--------+----------+
                   |             | Approved
                   v             v
              +-------------------+
              | Execute Recovery  |
              |     Commands      |
              +---------+---------+
                        |
                        | Command Broadcast
                        v
              +-------------------+
              | Digital Twin State|
              |      Updated      |
              +---------+---------+
                        |
                        | Verify Nominal Metrics
                        v
              +-------------------+
              | Recovery Verified |
              +-------------------+
```

1. **Detection**: Telemetry anomaly flagged by rule engine or ML pipeline.
2. **Isolation**: Automated command issued to isolate suspect unit (e.g., send `CMD_RW3_DISABLE` to PDU, isolating bus power).
3. **Recovery Generation**: System proposes a recovery sequence (e.g., `[CMD_AOCS_RECONFIG_3WHEEL, CMD_PAYLOAD_OFF, CMD_ORIENT_SUN]`).
4. **Safety Verification**: The sequence is pre-executed in a fast-forward shadow simulator (10x real-time) to ensure no secondary safety violations occur (e.g., power collapse).
5. **Execution Gate**: Autonomous execution if safety score $> 0.95$ and risk level is LOW; otherwise held for Human Approval.

---

## 10. 3D Visualization Architecture

The 3D Scene rendered via React Three Fiber (R3F) is a **strict visual mapping of the Digital Twin state**.

### 10.1 Rendering Rules & Synchronized Behaviors
- **Attitude Dynamics**: The 3D spacecraft mesh orientation in world space strictly mirrors the attitude quaternion $[q_0, q_1, q_2, q_3]$ broadcast by the backend.
- **Reaction Wheel Status**: Reaction wheel 3D models revolve visually at rates proportional to simulated RPM ($\omega_i$). If an isolated state is received (`rw_states[2] = ISOLATED`), wheel #3 visibly decelerates to 0 RPM and highlights in red/amber.
- **Solar Panel Deployment**: Solar panel hinges animate smoothly based on the exact deployment percentage value (`solar_panel_deploy_pct`: 0.0 to 100.0%) received from the backend twin.
- **Payload State**: Payload instruments display glowing LED indicator meshes or frustum beams when active (`payload_power = ON`), which turn dark/inactive when switched OFF.
- **Safe Mode Visuals**: When `spacecraft_mode = SAFE_MODE`, the 3D model automatically rotates into sun-pointing orientation with an ambient warning aura and status badge.
- **Thermal Heatmaps**: Material custom shaders apply dynamic thermal colors (deep blue = $100\,\text{K}$, yellow/red = $> 340\,\text{K}$) to individual spacecraft panels based on real-time node temperatures.

---

## 11. WebSocket & Event Architecture

Telemetry and event messaging between backend and frontend utilizes async WebSockets (`/api/ws/telemetry`).

### 11.1 Packet Schema
```json
{
  "timestamp": 1789230400.150,
  "sequence_id": 10429,
  "spacecraft_mode": "NOMINAL",
  "aocs": {
    "quaternion": [1.0, 0.0, 0.0, 0.0],
    "angular_velocity": [0.001, -0.002, 0.0005],
    "reaction_wheel_rpm": [1500.0, 1480.0, 0.0, 1510.0],
    "reaction_wheel_states": ["HEALTHY", "HEALTHY", "ISOLATED", "HEALTHY"]
  },
  "eps": {
    "solar_panel_deploy_pct": 100.0,
    "battery_soc_pct": 88.5,
    "bus_voltage_v": 28.2,
    "total_current_a": 12.4
  },
  "tcs": {
    "node_temperatures_c": {
      "avionics": 24.5,
      "battery": 18.2,
      "payload": 31.0,
      "rw_deck": 42.1
    }
  },
  "payload": {
    "status": "INACTIVE"
  },
  "active_alerts": [
    {
      "alert_id": "ALT-RW3-FRICT",
      "severity": "WARNING",
      "message": "Reaction Wheel 3 elevated bearing friction detected",
      "timestamp": 1789230398.000
    }
  ]
}
```

---

## 12. Database Architecture

PostgreSQL is configured with time-series indexing to handle high-frequency telemetry logging, anomaly history, and immutable audit trails.

```
                    +-----------------------------+
                    |        telemetry_logs       |
                    +-----------------------------+
                    | timestamp (PK)              |
                    | sequence_id                 |
                    | subsystem                   |
                    | metric_name                 |
                    | metric_value                |
                    +--------------+--------------+
                                   |
                                   | References
                                   v
+-----------------------------+   +-----------------------------+
|        anomalies            |   |       fdir_actions          |
+-----------------------------+   +-----------------------------+
| id (PK)                     |   | id (PK)                     |
| timestamp                   |   | anomaly_id (FK)             |
| subsystem                   |   | proposed_sequence (JSONB)   |
| severity                    |   | safety_score                |
| root_cause_attribution      |   | status (PENDING/EXECUTED)   |
| resolved                    |   | operator_id                 |
+-----------------------------+   +-----------------------------+
```

1. **`telemetry_logs`**: Hypertable / indexed by `timestamp` and `subsystem` storing all raw telemetry frames.
2. **`anomalies`**: Log of all detected system anomalies, severity levels, ML anomaly confidence, and SHAP root-cause feature maps.
3. **`fdir_actions`**: History of generated recovery plans, shadow simulation safety validation scores, human approval statuses, and execution timestamps.
4. **`audit_trail`**: Immutable log of every command dispatched (automatic or manual operator command).

---

## 13. Mission Planning Architecture

The Mission Planning Engine evaluates operational goals against spacecraft constraint rules:

1. **Constraint Checker**:
   - Ensures payload imaging commands occur only when battery SoC $> 60\%$ and thermal limits are clear.
   - Verifies star tracker health before initiating high-agility slew maneuvers.

2. **Schedule Optimizer**:
   - Generates timeline command queues (`[T+0s: Orient Target, T+120s: Payload Power On, T+600s: Payload Power Off, T+720s: Orient Sun]`).

3. **Conflict Resolution**:
   - Automatically drops or reschedules low-priority payload tasks if an FDIR event requires solar array sun-pointing.

---

## 14. Demo Scenario Architecture

ASTRA includes 4 predefined, repeatable demonstration scenarios:

1. **Scenario 1: Reaction Wheel 3 Bearing Friction Anomaly & Safe Tri-Wheel Reconfiguration**:
   - *Inject*: Incremental friction torque on RW-3.
   - *Response*: ML flags anomaly $\rightarrow$ FDIR isolates RW-3 $\rightarrow$ Reconfigures AOCS to 3-wheel pyramid mode $\rightarrow$ 3D model shows RW-3 stopping and warning indicator illuminating.

2. **Scenario 2: Orbital Eclipse Thermal/Power Drop & Load Shedding**:
   - *Inject*: Spacecraft enters Earth shadow.
   - *Response*: Solar array current drops to 0 $\rightarrow$ Battery begins discharge $\rightarrow$ Non-essential payload power shed $\rightarrow$ 3D view shows payload turning off and battery gauge draining nominally.

3. **Scenario 3: Solar Array Deployment Stalling & Thermal Gradient Warning**:
   - *Inject*: Array stall at 45% deployment during launch phase simulation.
   - *Response*: Thermal gradient warning on stuck array $\rightarrow$ FDIR initiates pulse heating & secondary motor deployment sequence $\rightarrow$ 3D array animates smooth completion to 100%.

4. **Scenario 4: Thruster Valve Misfire & Safe-Mode Sun-Pointing Recovery**:
   - *Inject*: Uncommanded thruster pulse causing attitude tumble.
   - *Response*: Angular rate threshold exceeded $\rightarrow$ Automatic Safe Mode entry $\rightarrow$ Reaction wheels de-tumble spacecraft $\rightarrow$ 3D spacecraft reorients into solar sun-pointing attitude.

---

## 15. Testing Strategy

1. **Backend Unit Tests (Pytest)**:
   - Physics simulation state transitions, telemetry serializations, threshold evaluator functions, and FDIR rule trees.
2. **ML Pipeline Tests**:
   - Autoencoder reconstruction accuracy on synthetic normal datasets and high anomaly recall on fault datasets.
3. **Integration Tests**:
   - Fast-forward simulation runs validating closed-loop FDIR state recovery without UI involvement.
4. **End-to-End Tests (Playwright)**:
   - Headless browser validation of WebSocket connection, 3D Canvas initialization, telemetry UI updates, and FDIR Human Approval button interaction.

---

## 16. Development Phases

```
+-----------------------------------------------------------------------------------+
|                            ASTRA DEVELOPMENT ROADMAP                              |
+-----------------------------------------------------------------------------------+
| PHASE 1: System Blueprint & Architecture Specification [CURRENT PHASE]             |
|   - Master Architecture Document (docs/MASTER_ARCHITECTURE.md)                    |
|   - Repository directory structure & interface definitions                        |
+-----------------------------------------------------------------------------------+
| PHASE 2: Core Digital Twin Physics & Backend Foundation [NEXT]                    |
|   - Simulation Engine (AOCS, EPS, TCS, Payload)                                   |
|   - FastAPI backend & WebSocket telemetry broadcast channel                       |
|   - PostgreSQL database migration & models                                        |
+-----------------------------------------------------------------------------------+
| PHASE 3: ML Anomaly Detection & FDIR Engine                                       |
|   - PyTorch Autoencoder & Isolation Forest models                                 |
|   - Explainable AI (XAI / SHAP) integration                                       |
|   - Closed-loop FDIR state machine & shadow safety simulator                      |
+-----------------------------------------------------------------------------------+
| PHASE 4: Frontend & Live 3D Twin Visualization                                    |
|   - Vite + React + Tailwind + shadcn/ui telemetry dashboard                       |
|   - React Three Fiber real-time satellite twin canvas                             |
|   - Recharts telemetry trend visualization                                        |
+-----------------------------------------------------------------------------------+
| PHASE 5: Demo Scenarios, Verification & E2E Testing                               |
|   - 4 Predefined Contingency Scenarios                                            |
|   - Pytest & Playwright test suite execution                                      |
|   - Performance tuning & documentation finalization                               |
+-----------------------------------------------------------------------------------+
```

---

## 17. Safety Boundaries & Guardrails

The ASTRA system implements **non-bypassable safety guardrails**:

1. **Critical Power Floor**: FDIR cannot execute any command that drops Battery SoC below $25\%$.
2. **Thermal Ceiling**: Automatic immediate heater trip if any avionics temperature exceeds $65^\circ\text{C}$.
3. **No Unvalidated Direct Uplink**: Commands must pass the Shadow Safety Validator prior to execution.
4. **Human Approval Threshold**: Any FDIR action involving thruster firings, orbit changes, or permanent component isolation *must* require explicit human approval.

---

## 18. Technology Choices

| Domain | Technology | Justification |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite | Industry standard for high-performance responsive web applications. |
| **3D Rendering** | Three.js, React Three Fiber | Declarative, high-performance WebGL rendering driven by React state. |
| **Styling** | Tailwind CSS, shadcn/ui | Modern, modular dark-mode UI design with zero runtime overhead. |
| **Backend** | Python 3.11, FastAPI | High-concurrency async WebSocket support and native ML framework integration. |
| **Data Validation** | Pydantic v2 | Strict, high-speed type checking and serialization for telemetry packets. |
| **Database** | PostgreSQL | Robust relational data handling with strong time-series capability. |
| **ML Engine** | PyTorch, scikit-learn | Flexibility for neural network autoencoders and rapid decision forest classifiers. |
| **Testing** | Pytest, Playwright | Comprehensive backend, ML, and frontend E2E automated test coverage. |

---

## 19. End-to-End Data Flow

The complete 16-stage closed-loop data path through the system:

```
 1. [Digital Twin Sim Tick] 
        │
 2. [State Estimation Engine] ──> Computes derived vectors & subsystem metrics
        │
 3. [Health Monitor] ──> Evaluates operational bounds & alerts
        │
 4. [ML Anomaly Detector] ──> Computes reconstruction error & anomaly probability
        │
 5. [Trend Analysis Engine] ──> Updates RUL & degradation rates
        │
 6. [Fault Diagnosis (XAI)] ──> Identifies root cause channels (SHAP)
        │
 7. [Fault Isolation Engine] ──> Issues component isolation flags
        │
 8. [FDIR Response Gen.] ──> Assembles recovery command sequence
        │
 9. [Response Simulation] ──> Shadow fast-forward simulation check
        │
10. [Safety Validation] ──> Verifies safety guardrails & computes confidence score
        │
11. [Approval Gate] ──> Autonomous dispatch or Human Operator UI Approval
        │
12. [Command Dispatch] ──> Sends recovery commands to Digital Twin
        │
13. [Spacecraft State Change] ──> Digital Twin updates physical simulation
        │
14. [Recovery Verification] ──> Confirms subsystem return to nominal state
        │
15. [Event Logging] ──> Persists complete incident report to PostgreSQL
        │
16. [Historical Learning] ──> Retrains ML baseline profiles
```

---

## 20. State Ownership Rules

To ensure system integrity and prevent visual or operational drift:

1. **Digital Twin is Single Source of Truth**: The simulation backend exclusively owns spacecraft physical state (attitude, battery voltage, component states, telemetry values).
2. **Frontend Zero State Creation**: The frontend MUST NEVER fabricate, generate, or predict spacecraft state locally. All visual elements, 3D orientations, and UI gauges are direct reactive views of WebSocket telemetry.
3. **Command Pass-Through**: UI controls (e.g., manual override toggle, FDIR approval button) issue command requests to the backend API; they do NOT mutate local state directly.
4. **Deterministic Rendering**: The 3D view renders strictly what the Digital Twin reports. If the twin reports `solar_panel_deploy_pct = 50%`, the 3D model renders 50% deployment regardless of UI toggles.
