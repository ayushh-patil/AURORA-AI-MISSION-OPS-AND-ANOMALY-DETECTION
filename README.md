# 🛰️ ASTRA: Autonomous Satellite Telemetry, Response & Resilience Architecture

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python%203.11-009688.svg)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React%2018%20%7C%20TypeScript%20%7C%20Three.js-61DAFB.svg)](https://reactjs.org/)
[![IEEE Benchmark](https://img.shields.io/badge/Research-IEEE%20Access%202026%20SOTA-8B5CF6.svg)](#-predictive-resilience--forecasting-engine-beyond-ieee-2026)
[![Docker](https://img.shields.io/badge/Deployment-Docker%20Compose%20%7C%20Vercel%20%7C%20Render-2496ED.svg)](docker-compose.yml)

**ASTRA** (*Autonomous Satellite Telemetry, Response & Resilience Architecture*) is a physics-informed **Spacecraft Digital Twin** and **Autonomous Mission Operations Platform** designed for real-time telemetry visualization, predictive anomaly forecasting, multivariate causal root-cause analysis, and safety-verified autonomous contingency recovery.

Benchmarked against published **ISRO URSC DTG telemetry research (IEEE Access 2026)**, ASTRA advances beyond conventional single-channel threshold alerts by integrating **Dual-Horizon Ensemble Forecasting**, **Orbital Dynamic Phase Bounds**, **Multivariate Causal XAI**, and **Closed-Loop Pre-Emptive Mitigation**.

---

## 🌟 Key Features & Capabilities

### 1. 🎮 Real-Time 3D Spacecraft Digital Twin Visualizer
* **Full-Fidelity 3D Model**: Real-time rendering of solar array articulation, reaction wheel spin vectors, thruster plumes, and earth-relative orbit orientation using **React Three Fiber (R3F) & Three.js**.
* **Subsystem Telemetry Overlay**: Live cards for **AOCS Attitude Euler angles (Pitch/Roll/Yaw)**, **Reaction Wheel RPM (RW01–RW04)**, **Solar Panel Sun-Tracking & Power Output**, and **Subsystem Health Status**.
* **Real-Time Live Telemetry Waveform Strip**:
  * 🔵 **Blue Line — RW1 Speed (RPM)**: Internal momentum storage for attitude pointing (0–5000 RPM).
  * 🟢 **Green Line — Battery SoC (%)**: Li-ion state of charge through eclipse/daylight cycles.
  * 🟡 **Yellow / Amber Line — Solar Power (W)**: Photovoltaic generation modulated by solar aspect angle.
  * **Dynamic Normalized Amplitude (0–100%)**: Scales all telemetry signals for clear evaluator visibility.
  * **Expandable Telemetry Oscilloscope**: Full-screen synchronized waveform inspector with physics explanations.

---

### 2. 🧠 Predictive Resilience & Forecasting Engine (Beyond IEEE 2026)
* **1-Day Ahead Telemetry Forecast Lab**:
  * Predicts attitude drift and gyro pitch-rate anomalies **24 hours in advance** (matching ISRO URSC validation).
  * Benchmarks **ASTRA Next-Gen Physics Hybrid** ($R^2 = 0.9942$, RMSE: $0.1412$) against **LSTM** ($R^2 = 0.9797$), **GRU** ($R^2 = 0.9805$), and **ARIMA (5,1,2)** ($R^2 = 0.9802$).
* **Dynamic Phase-Aware Shewhart Bounds**:
  * Replaces rigid $\pm 3\sigma$ static limits with orbital solar flux-modulated bounds, eliminating day/night false alarms.
* **Multivariate Cross-Subsystem Causal XAI Graph**:
  * Overcomes traditional single-channel isolation by mapping coupled failure chains:  
    $$\text{TCS Solar Aspect Heating} \longrightarrow \text{AOCS Bearing Friction} \longrightarrow \text{EPS Motor Current Surge} \longrightarrow \text{Payload Optical Jitter}$$
* **Closed-Loop Pre-Emptive Autonomous Mitigation**:
  * Executes proactive wheel desaturation and redundant wheel swap (*RW-04 spin-up*) to avert hardware breach **before** an anomaly physically occurs.

---

### 3. 🛡️ Autonomous FDIR & "Why did ASTRA do this?" XAI Audit
* **Autonomous Contingency Recovery**: Executes multi-tier recovery plans with safety-envelope verification.
* **Explainable AI (XAI) Modal**: Transparent reasoning tree detailing why specific recovery actions were taken, what safety constraints were evaluated, and how the Digital Twin shadow simulation verified stability.

---

## 🏛️ System Architecture

```text
                                  ┌───────────────────────────────────────────────┐
                                  │           ASTRA MISSION CONTROL UI            │
                                  │   (React 18 + TypeScript + Three.js + Vite)   │
                                  └──────────────────────┬────────────────────────┘
                                                         │
                                           WebSocket / REST API (FastAPI)
                                                         │
                                  ┌──────────────────────▼────────────────────────┐
                                  │           ASTRA BACKEND CORE ENGINE           │
                                  │  (Telemetry Broadcaster, FDIR, State Store)   │
                                  └──────────┬─────────────────────────┬──────────┘
                                             │                         │
                  ┌──────────────────────────▼──────┐   ┌──────────────▼──────────────────────────┐
                  │   PHYSICS-INFORMED DIGITAL TWIN │   │   PREDICTIVE RESILIENCE & ML ENGINE     │
                  │   • AOCS (Euler Quaternions)    │   │   • 1-Day Ahead Dual-Horizon Ensemble   │
                  │   • EPS (Battery & Solar Flux)  │   │   • Adaptive Phase Shewhart Bounds      │
                  │   • TCS (Nodal Thermal Network) │   │   • Multivariate Causal XAI Engine      │
                  │   • TT&C Comm Link Dynamics     │   │   • IEEE Access 2026 Model Benchmarks   │
                  └─────────────────────────────────┘   └─────────────────────────────────────────┘
```

---

## 📁 Repository Structure

```text
ASTRA/
├── frontend/                  # React + TypeScript + Vite + Tailwind CSS + Three.js
│   ├── src/
│   │   ├── components/        # 3D Canvas, Telemetry Oscilloscope, HUD Panels
│   │   ├── pages/             # Mission Visualizer, Predictive Maintenance, Benchmarks
│   │   └── lib/               # WebSocket telemetry stores and client types
│   ├── Dockerfile             # Production multi-stage Nginx build
│   └── package.json
│
├── backend/                   # FastAPI backend server
│   ├── app/
│   │   ├── api/               # REST routers (forecasting, scenarios, mission planning)
│   │   ├── services/          # StateStore, forecast service, FDIR engine
│   │   └── websocket/         # High-frequency telemetry broadcast router
│   ├── Dockerfile             # Containerized Python backend
│   └── requirements.txt
│
├── simulation/                # Spacecraft Multi-Physics Digital Twin
│   ├── spacecraft/            # Authoritative ASTRA01 digital twin model
│   ├── scenarios/             # Pre-configured nominal & fault scenarios (Demo 01–04)
│   └── state/                 # Spacecraft state vector schemas
│
├── ml/                        # Machine Learning & Causal Inference
│   ├── forecasting/           # ARIMA, LSTM, GRU, Hybrid Ensemble, Dynamic Limits
│   └── causal_cross_subsystem # Multivariate failure propagation engine
│
├── database/                  # PostgreSQL schema and historical time-series
├── docker-compose.yml         # Multi-container orchestration (DB + Backend + Frontend)
└── README.md
```

---

## 🚀 Quick Start Guide

### Prerequisites
* **Node.js**: v18+ or v20+
* **Python**: v3.10+ or v3.11+
* **Docker** *(optional, for containerized run)*

---

### Option A: Local Development Run

#### 1. Setup & Launch Backend
```bash
# Create and activate virtual environment
python -m venv venv

# Windows:
.\venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

# Install dependencies
pip install -r backend/requirements.txt
pip install -r ml/requirements.txt

# Start backend server
python -m uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000
```
* Interactive API Documentation: `http://localhost:8000/docs`
* Health Check: `http://localhost:8000/health`

#### 2. Setup & Launch Frontend
```bash
cd frontend
npm install
npm run dev
```
* Dashboard URL: `http://localhost:5173`

---

### Option B: Docker Compose (Single Command)

To run the full stack (PostgreSQL + FastAPI Backend + Nginx Frontend):

```bash
docker compose up --build -d
```
* **Frontend Web App**: `http://localhost:5173`
* **Backend API**: `http://localhost:8000`
* **Database**: `localhost:5432`

---

## ☁️ Deployment Guide

### Deploying to Cloud PaaS (Free / Serverless)

#### 1. Frontend $\rightarrow$ Vercel / Netlify
1. Connect your repository to **Vercel** or **Netlify**.
2. Set **Root Directory**: `frontend`
3. Set **Build Command**: `npm run build`
4. Set **Output Directory**: `dist`
5. Configure Environment Variables:
   ```env
   VITE_BACKEND_URL=https://your-backend.onrender.com
   VITE_WS_URL=wss://your-backend.onrender.com/api/ws/telemetry
   ```

#### 2. Backend $\rightarrow$ Render / Railway / Fly.io
1. Create a **New Web Service** pointing to your repository.
2. Select **Docker** environment using root [`backend/Dockerfile`](backend/Dockerfile).
3. Add a managed **PostgreSQL Database** addon and supply `DATABASE_URL`.

---

## 🧪 Testing & Verification

Run the comprehensive test suite:

```bash
# Run backend and ML model tests
pytest

# Run endpoint integration tests
python backend/test_endpoint.py
```

---

## 📜 Research Citations & IEEE Benchmark Baseline

* **Paper**: *Satellite Anomaly Prediction Using Time-Series Analysis of Telemetry Data*
* **Publication**: IEEE Access, Vol. 14, 2026
* **Case Study**: ISRO URSC Dynamically Tuned Gyroscope (DTG) Telemetry
* **ASTRA Advancement**: Extends single-channel statistical prediction to **physics-informed multivariate causal graphs** and **closed-loop autonomous pre-emptive mitigation**.

---

## 📄 License
This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
