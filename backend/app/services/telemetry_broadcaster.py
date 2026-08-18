"""
Telemetry Broadcaster — asyncio background task.

Runs as a FastAPI lifespan task. Every `interval_s` seconds (default 1.0):
  1. Ticks the Digital Twin by `interval_s` simulation seconds (when running)
  2. Builds a TelemetryPacket from the new state
  3. Broadcasts it to all WebSocket subscribers via ConnectionManager

Design constraints:
  - Uses asyncio.sleep() — never blocks the event loop
  - The Digital Twin tick is synchronous CPU work; it runs in the default
    thread pool via asyncio.get_event_loop().run_in_executor() to prevent
    blocking FastAPI's async event loop
  - Graceful shutdown: broadcaster stops when `_running` is cleared
  - Respects simulation pause/running flag and speed_multiplier from state_store
"""
from __future__ import annotations

import asyncio
import logging
from typing import Optional

logger = logging.getLogger("astra.broadcaster")


class TelemetryBroadcaster:
    """
    Background asyncio task that drives the Digital Twin and broadcasts state.
    """

    def __init__(self, interval_s: float = 1.0) -> None:
        self._interval_s = interval_s
        self._running    = False
        self._task: Optional[asyncio.Task] = None

    # -----------------------------------------------------------------------
    # Lifecycle
    # -----------------------------------------------------------------------

    def start(self) -> None:
        """Schedule the broadcast loop as an asyncio Task."""
        if self._running:
            return
        self._running = True
        self._task = asyncio.create_task(self._loop(), name="telemetry_broadcaster")
        logger.info("TelemetryBroadcaster started (interval=%.1fs)", self._interval_s)

    def stop(self) -> None:
        """Signal the loop to stop."""
        self._running = False
        if self._task and not self._task.done():
            self._task.cancel()
        logger.info("TelemetryBroadcaster stopped")

    @property
    def running(self) -> bool:
        return self._running

    # -----------------------------------------------------------------------
    # Broadcast loop
    # -----------------------------------------------------------------------

    async def _loop(self) -> None:
        """
        Main broadcast loop. Ticks the Digital Twin and pushes telemetry.
        """
        # Lazy imports to avoid circular dependency at module load
        from backend.app.services.state_store import state_store
        from backend.app.websocket.manager import ws_manager
        from simulation.telemetry.packet import TelemetryPacket

        # Ensure twin is initialised before first tick
        if not state_store.twin.initialized:
            state_store.twin.initialize()

        loop = asyncio.get_event_loop()

        while self._running:
            try:
                sim_status = state_store.get_simulation_status()

                if sim_status.running and sim_status.speed_multiplier > 0:
                    tick_s = self._interval_s * sim_status.speed_multiplier
                    await loop.run_in_executor(
                        None,
                        state_store.twin.advance_time,
                        tick_s,
                    )
                    state_store._simulation_state.current_sim_time = state_store.twin.sim_time_s

                # Build telemetry packet from authoritative twin state (always broadcast)
                dt_state = state_store.twin.state
                packet = TelemetryPacket.from_digital_twin_state(dt_state)

                if ws_manager.connection_count > 0:
                    payload = {"event": "telemetry_packet", **packet.model_dump()}
                    await ws_manager.broadcast_telemetry(payload)

                # Sleep interval scaled by speed when running
                if sim_status.running and sim_status.speed_multiplier > 0:
                    sleep_s = self._interval_s / max(0.1, sim_status.speed_multiplier)
                else:
                    sleep_s = self._interval_s
                await asyncio.sleep(sleep_s)

            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.error("Broadcaster error: %s", exc, exc_info=True)
                await asyncio.sleep(self._interval_s)


# Module-level singleton
broadcaster = TelemetryBroadcaster(interval_s=1.0)
