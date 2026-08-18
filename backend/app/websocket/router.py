"""
WebSocket route handlers for ASTRA Mission Control.

Routes:
  /ws/mission          — Mission-level events (mode changes, alerts, FDIR)
  /api/ws/telemetry    — Live 1 Hz telemetry stream from Digital Twin

Protocol:
  Server → Client messages:
    { "event": "connection_established", ... }     — sent immediately on connect
    { "event": "telemetry_packet", <all fields> }  — 1 Hz from broadcaster
    { "event": "pong", "timestamp": ... }          — heartbeat response

  Client → Server messages (JSON):
    { "type": "ping" }                             — heartbeat
    { "type": "command", "command_id": ..., "params": ... }  — forward to twin
    { "type": "subscribe", "channel": "telemetry" }  — subscribe to a channel
"""
from __future__ import annotations

import logging
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from backend.app.websocket.manager import ws_manager
from backend.app.services.state_store import state_store
from simulation.telemetry.packet import TelemetryPacket

logger = logging.getLogger("astra.ws")

ws_router = APIRouter()


@ws_router.websocket("/ws/mission")
async def websocket_mission_endpoint(websocket: WebSocket):
    """Mission control WebSocket — events, alerts, mode changes."""
    await ws_manager.connect(websocket, channel="mission")
    try:
        # Send immediate initial status
        await ws_manager.send_to(websocket, {
            "event": "connection_established",
            "channel": "/ws/mission",
            "message": "ASTRA Mission Operations WebSocket Active",
            "digital_twin_status": state_store.get_simulation_status().model_dump(),
        })

        while True:
            data = await websocket.receive_json()
            if data.get("type") == "ping":
                import time
                await ws_manager.send_to(websocket, {"event": "pong", "timestamp": time.time()})
            else:
                await ws_manager.send_to(websocket, {"event": "echo", "payload": data})

    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        logger.error("Mission WS error: %s", e)
        ws_manager.disconnect(websocket)


@ws_router.websocket("/api/ws/telemetry")
async def websocket_telemetry_endpoint(websocket: WebSocket):
    """
    Live telemetry WebSocket — 1 Hz Digital Twin state broadcast.

    On connect:
      1. Sends `connection_established` with the current telemetry snapshot
      2. Client is added to the broadcaster's subscriber list
      3. Broadcaster sends packets every 1 second thereafter

    Client can also send:
      { "type": "ping" }               → server replies with pong
      { "type": "command", ... }       → forwarded to Digital Twin
    """
    await ws_manager.connect(websocket, channel="telemetry")

    try:
        # Ensure twin is initialised
        if not state_store.twin.initialized:
            state_store.twin.initialize()

        # Send an immediate full telemetry snapshot on connect
        current_state = state_store.twin.state
        initial_packet = TelemetryPacket.from_digital_twin_state(current_state)
        await ws_manager.send_to(websocket, {
            "event": "connection_established",
            "channel": "/api/ws/telemetry",
            "message": "ASTRA Digital Twin Telemetry Stream Active",
            "connection_status": "CONNECTED",
            **initial_packet.model_dump(),
        })

        # Keep connection alive; broadcaster handles push.
        # This loop handles client → server messages (ping, commands).
        while True:
            try:
                data = await websocket.receive_json()
                msg_type = data.get("type", "")

                if msg_type == "ping":
                    import time
                    await ws_manager.send_to(websocket, {
                        "event": "pong",
                        "timestamp": time.time(),
                        "sim_time_s": state_store.twin.sim_time_s,
                    })

                elif msg_type == "command":
                    # Forward command to Digital Twin
                    result = state_store.dispatch_command_dict(data)
                    await ws_manager.send_to(websocket, {
                        "event": "command_result",
                        **result,
                    })

                elif msg_type == "get_state":
                    # Return current state snapshot immediately
                    snap = state_store.twin.state
                    pkt = TelemetryPacket.from_digital_twin_state(snap)
                    await ws_manager.send_to(websocket, {
                        "event": "state_snapshot",
                        **pkt.model_dump(),
                    })

            except Exception as inner:
                # JSON parse errors, closed sockets
                if "disconnect" in str(inner).lower() or "closed" in str(inner).lower():
                    break
                logger.warning("Telemetry WS receive error: %s", inner)
                break

    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.error("Telemetry WS error: %s", e)
    finally:
        ws_manager.disconnect(websocket)
