# ASTRA — System Safety Boundaries & Simulation Isolation Audit

## Executive Summary

**ASTRA (Autonomous Spacecraft Telemetry & Recovery Architecture)** is a **100% SIMULATION-ONLY** research prototype. 

This document defines the strict safety boundaries, command validation schemas, and software isolation mechanisms that prevent any possibility of external hardware commanding or unintended physical transmission.

---

## 1. Safety Audit & Hardware Isolation

A comprehensive code audit of the entire codebase confirms:

| Safety Boundary | Status | Verification Mechanism |
| font-mono | --- | --- |
| **NO Real Satellite Command Interface** | VERIFIED | No `pySerial`, `pyserial`, raw socket drivers, or bus controllers exist. |
| **NO Real RF Communication** | VERIFIED | Ground station link is simulated mathematically via orbital elevation & line-of-sight geometry. |
| **NO Real Spacecraft Endpoint** | VERIFIED | Fast-API & WebSocket endpoints interface exclusively with in-memory `ASTRA01DigitalTwin`. |
| **NO Real Telemetry Endpoint** | VERIFIED | Telemetry is generated strictly by numerical ODE integration in `ASTRA01DigitalTwin`. |
| **In-Memory Termination** | VERIFIED | All telecommands terminate inside `ASTRA01DigitalTwin.apply_command()`. |

---

## 2. Command Validation & Safety Schema

Commands cannot be arbitrarily constructed or injected into the Digital Twin. Execution is gated by two layers of safety validation:

```
[ Operator / FDIR Engine ]
          │
          ▼
   CommandValidator (Precondition & Schema Gate)
          │  Reject unknown / invalid commands
          ▼
ASTRA01DigitalTwin.apply_command() (Explicit Whitelist Handler)
          │  Reject any command_id not in internal handlers dict
          ▼
    [ In-Memory Physics State Mutation Only ]
```

### Layer 1 — FDIR CommandValidator (`backend/app/services/fdir/recovery.py`)
- Rejects any action ID not registered in [`ActionRegistry`](file:///d:/Shravan/Hackethon/SIH_2026/ASTRA/backend/app/services/fdir/actions.py).
- Evaluates telemetry preconditions before allowing dispatch (e.g. requires $\ge 3$ healthy wheels to isolate a reaction wheel; requires $\text{SoC} \ge 40\%$ to exit safe mode).

### Layer 2 — Digital Twin Whitelist (`simulation/spacecraft/astra01.py`)
- `ASTRA01DigitalTwin.apply_command()` routes commands strictly through a hardcoded `handlers` dictionary:
  - `CMD_MODE_CHANGE`
  - `CMD_PAYLOAD_ON` / `CMD_PAYLOAD_START_IMAGING` / `CMD_PAYLOAD_OFF`
  - `CMD_RW_ISOLATE`
  - `CMD_THRUSTER_FIRE`
  - `CMD_SET_TARGET_ATT`
  - `CMD_TRANSPONDER_ON` / `CMD_TRANSPONDER_OFF`
  - `CMD_SET_DEPLOY_PCT`
  - `CMD_SENSOR_RECONFIG`
  - `CMD_RESET`
- Any un-whitelisted `command_id` returns `{"success": False, "message": "Unknown command: <cmd_id>"}`.

---

## 3. UI/UX Safety Indicators

The user interface explicitly demarcates the simulation boundary:
- **Header Badge:** Prominent glowing `[SIMULATION ONLY]` pill badge in top application bar ([`Header.tsx`](file:///d:/Shravan/Hackethon/SIH_2026/ASTRA/frontend/src/components/Header.tsx)).
- **Navigation Shell:** `[SIM]` tag adjacent to the ASTRA branding title ([`Navigation.tsx`](file:///d:/Shravan/Hackethon/SIH_2026/ASTRA/frontend/src/components/Navigation.tsx)).
- **Educational Simulation Disclaimers:** Visible disclaimers across all Demo Mode views.
