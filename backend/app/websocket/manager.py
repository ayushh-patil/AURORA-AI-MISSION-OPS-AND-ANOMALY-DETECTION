"""
ASTRA WebSocket Connection Manager.

Manages two channels:
  /ws/mission         — mission control messages (general events)
  /api/ws/telemetry   — 1 Hz telemetry broadcast from Digital Twin

Features:
  - Per-channel connection tracking
  - broadcast_telemetry() targets only telemetry subscribers
  - Dead connection cleanup on send failure
  - connection_count property for the broadcaster to check before sending
"""
from __future__ import annotations

import logging
from typing import List, Dict, Any, Set
from fastapi import WebSocket

logger = logging.getLogger("astra.ws_manager")


class ConnectionManager:
    """Async WebSocket Connection Manager for broadcasting spacecraft state & telemetry."""

    def __init__(self) -> None:
        # All active connections (any channel)
        self._connections: List[WebSocket] = []
        # Telemetry channel subscribers specifically
        self._telemetry_subs: Set[WebSocket] = set()

    # -----------------------------------------------------------------------
    # Connection lifecycle
    # -----------------------------------------------------------------------

    async def connect(self, websocket: WebSocket, channel: str = "mission") -> None:
        """Accept a new WebSocket connection and register it."""
        await websocket.accept()
        self._connections.append(websocket)
        if channel == "telemetry":
            self._telemetry_subs.add(websocket)
        logger.debug("WS connect [%s] | total=%d", channel, len(self._connections))

    def disconnect(self, websocket: WebSocket) -> None:
        """Remove a connection from all registries."""
        if websocket in self._connections:
            self._connections.remove(websocket)
        self._telemetry_subs.discard(websocket)
        logger.debug("WS disconnect | total=%d", len(self._connections))

    # -----------------------------------------------------------------------
    # Broadcast
    # -----------------------------------------------------------------------

    async def broadcast_json(self, message: Dict[str, Any]) -> None:
        """Broadcast a JSON message to ALL connected clients."""
        await self._send_to(self._connections, message)

    async def broadcast_telemetry(self, message: Dict[str, Any]) -> None:
        """Broadcast a telemetry packet to TELEMETRY channel subscribers only."""
        subs = list(self._telemetry_subs)
        await self._send_to(subs, message)

    async def send_to(self, websocket: WebSocket, message: Dict[str, Any]) -> None:
        """Send a JSON message to a single specific client."""
        try:
            await websocket.send_json(message)
        except Exception:
            self.disconnect(websocket)

    # -----------------------------------------------------------------------
    # Properties
    # -----------------------------------------------------------------------

    @property
    def connection_count(self) -> int:
        return len(self._connections)

    @property
    def telemetry_subscriber_count(self) -> int:
        return len(self._telemetry_subs)

    # -----------------------------------------------------------------------
    # Private helpers
    # -----------------------------------------------------------------------

    async def _send_to(self, targets: List[WebSocket], message: Dict[str, Any]) -> None:
        dead: List[WebSocket] = []
        for ws in targets:
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


ws_manager = ConnectionManager()
