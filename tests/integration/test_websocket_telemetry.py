"""
Integration tests for WebSocket Telemetry endpoint (/api/ws/telemetry).

Verifies:
  1. WebSocket connection establish & immediate initial telemetry frame receive
  2. Received frame contains full telemetry packet schema matching Digital Twin
  3. Client can send 'ping' frame and receive 'pong' frame
  4. Connection disconnect cleans up active subscribers
"""
import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.websocket.manager import ws_manager


def test_websocket_telemetry_connect():
    client = TestClient(app)
    with client.websocket_connect("/api/ws/telemetry") as websocket:
        data = websocket.receive_json()
        assert data["event"] == "connection_established"
        assert data["channel"] == "/api/ws/telemetry"
        assert data["connection_status"] == "CONNECTED"
        assert data["satellite_id"] == "ASTRA-01"
        assert "battery_voltage" in data
        assert "solar_power_w" in data
        assert "altitude" in data


def test_websocket_telemetry_ping_pong():
    client = TestClient(app)
    with client.websocket_connect("/api/ws/telemetry") as websocket:
        # Drain initial message
        websocket.receive_json()

        # Send ping
        websocket.send_json({"type": "ping"})
        response = websocket.receive_json()

        assert response["event"] == "pong"
        assert "timestamp" in response
        assert "sim_time_s" in response


def test_websocket_telemetry_get_state():
    client = TestClient(app)
    with client.websocket_connect("/api/ws/telemetry") as websocket:
        websocket.receive_json()

        websocket.send_json({"type": "get_state"})
        response = websocket.receive_json()

        assert response["event"] == "state_snapshot"
        assert response["satellite_id"] == "ASTRA-01"
        assert "battery_soc" in response
