"""
Communication (TT&C) subsystem for ASTRA-01.

Models ground station link state based on orbital geometry.

Physics:
  - Elevation angle computed from spacecraft ECI position vs. ground station location
  - Signal strength model: RSSI = EIRP - FSPL - margin
  - Free-space path loss: FSPL = 20*log10(4*π*R*f/c)
  - SNR derived from RSSI and system noise temperature
  - Link state machine: NO_LINK → ACQUIRING → TRACKING → DEGRADED
"""
from __future__ import annotations

import math
from typing import List

from simulation.physics.orbit import OrbitalMechanics, GS_ELEVATION_THRESHOLD_DEG
from simulation.state.digital_twin_state import CommState
from simulation.events.event_bus import EventBus, EventType

# TT&C system parameters
TRANSPONDER_FREQ_GHZ  = 2.2       # S-band downlink frequency [GHz]
SPACECRAFT_EIRP_DBW   = 10.0      # Transmitter EIRP [dBW]
GROUND_G_T_DB         = 15.0      # Ground station G/T figure [dB/K]
BOLTZMANN_DBW         = -228.6    # Boltzmann constant in dBW/Hz/K
DOWNLINK_BW_HZ        = 1e6       # Downlink bandwidth [Hz]
SYSTEM_NOISE_TEMP_K   = 100.0     # System noise temperature [K]
SPEED_OF_LIGHT_MS     = 3e8       # Speed of light [m/s]
MIN_SNR_FOR_LINK_DB   = 5.0       # Minimum SNR for usable link
ACQUIRING_ELEV_DEG    = 5.0       # Elevation for link acquisition
TRACKING_ELEV_DEG     = 10.0      # Elevation for stable tracking


class CommSubsystem:
    """
    TT&C communication subsystem.

    Link state is driven purely by orbital geometry — no randomness.
    """

    def __init__(self) -> None:
        self._link_state: str        = "NO_LINK"
        self._transponder_on: bool   = True
        self._prev_visible: bool     = False
        self._elevation_deg: float   = -90.0
        self._range_km: float        = 0.0
        self._snr_db: float          = 0.0
        self._rssi_dbm: float        = -120.0
        self._uplink_ber: float      = 1.0

    # -----------------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------------

    def reset(self) -> None:
        self._link_state     = "NO_LINK"
        self._transponder_on = True
        self._prev_visible   = False
        self._elevation_deg  = -90.0
        self._range_km       = 0.0
        self._snr_db         = 0.0
        self._rssi_dbm       = -120.0
        self._uplink_ber     = 1.0

    def set_transponder_power(self, enabled: bool) -> None:
        """Power on/off primary TT&C transponder."""
        self._transponder_on = enabled
        if not enabled:
            self._link_state = "NO_LINK"

    def update(
        self,
        dt_s: float,
        position_km: List[float],
        true_anomaly_deg: float,
        event_bus: EventBus,
        sim_time_s: float,
    ) -> CommState:
        """
        Update comm state based on current orbital position.

        Args:
            dt_s:             Time step [s].
            position_km:      ECI position [x,y,z] in km.
            true_anomaly_deg: True anomaly for sub-satellite point calculation.
            event_bus:        For posting comm events.
            sim_time_s:       Simulation time.

        Returns:
            Current CommState snapshot.
        """
        prev_link = self._link_state

        # Compute geometry
        self._elevation_deg, self._range_km = OrbitalMechanics.ground_station_elevation_deg(
            position_km, true_anomaly_deg=true_anomaly_deg
        )

        gs_visible = self._elevation_deg >= GS_ELEVATION_THRESHOLD_DEG

        # Compute signal parameters if visible
        if gs_visible and self._transponder_on:
            self._compute_signal_strength()
        else:
            self._rssi_dbm   = -120.0
            self._snr_db     = 0.0
            self._uplink_ber = 1.0

        # Update link state
        self._update_link_state(gs_visible)

        # Post events on transitions
        if gs_visible and not self._prev_visible:
            event_bus.post(EventType.GROUND_CONTACT, "COMM", sim_time_s,
                           f"Ground contact acquired, elevation: {self._elevation_deg:.1f}°")
            event_bus.post(EventType.COMM_LINK_UP, "COMM", sim_time_s)
        elif not gs_visible and self._prev_visible:
            event_bus.post(EventType.GROUND_LOS, "COMM", sim_time_s,
                           "Loss of signal with ground station")
            event_bus.post(EventType.COMM_LINK_DOWN, "COMM", sim_time_s)

        self._prev_visible = gs_visible

        return CommState(
            link_state=self._link_state,
            ground_station_visible=gs_visible,
            signal_strength_dbm=round(self._rssi_dbm, 2),
            snr_db=round(self._snr_db, 2),
            uplink_ber=round(self._uplink_ber, 6),
            transponder_on=self._transponder_on,
            elevation_deg=round(self._elevation_deg, 2),
            range_km=round(self._range_km, 1),
        )

    def power_transponder(self, on: bool) -> None:
        """Command transponder power state."""
        self._transponder_on = on
        if not on:
            self._link_state = "NO_LINK"

    # -----------------------------------------------------------------------
    # Private helpers
    # -----------------------------------------------------------------------

    def _compute_signal_strength(self) -> None:
        """Compute RSSI and SNR using link budget equations."""
        range_m = self._range_km * 1000.0
        freq_hz = TRANSPONDER_FREQ_GHZ * 1e9

        # Free-space path loss [dB]
        fspl_db = 20.0 * math.log10(
            4.0 * math.pi * range_m * freq_hz / SPEED_OF_LIGHT_MS
        )

        # RSSI at ground station [dBm]
        self._rssi_dbm = (SPACECRAFT_EIRP_DBW + GROUND_G_T_DB - fspl_db) * 10.0 + 30.0

        # SNR [dB]
        noise_power_dbw = (10.0 * math.log10(BOLTZMANN_DBW + 228.6) +
                           10.0 * math.log10(SYSTEM_NOISE_TEMP_K) +
                           10.0 * math.log10(DOWNLINK_BW_HZ))
        received_power_dbw = SPACECRAFT_EIRP_DBW + GROUND_G_T_DB - fspl_db
        self._snr_db = received_power_dbw - (-228.6 + 10.0*math.log10(SYSTEM_NOISE_TEMP_K)
                                               + 10.0*math.log10(DOWNLINK_BW_HZ))

        # Clamp SNR to realistic range
        self._snr_db = max(0.0, min(40.0, self._snr_db))

        # Uplink BER (simplified: BER drops with increasing SNR)
        # At SNR > 10 dB: BER ≈ 1e-6; at SNR < 5 dB: BER ≈ 0.1
        if self._snr_db >= 10.0:
            self._uplink_ber = 1e-6
        elif self._snr_db >= MIN_SNR_FOR_LINK_DB:
            # Linear interpolation
            t = (self._snr_db - MIN_SNR_FOR_LINK_DB) / 5.0
            self._uplink_ber = 0.1 - t * (0.1 - 1e-6)
        else:
            self._uplink_ber = min(1.0, 0.1 + (MIN_SNR_FOR_LINK_DB - self._snr_db) * 0.05)

    def _update_link_state(self, gs_visible: bool) -> None:
        if not self._transponder_on or not gs_visible:
            self._link_state = "NO_LINK"
        elif self._elevation_deg >= TRACKING_ELEV_DEG and self._snr_db >= MIN_SNR_FOR_LINK_DB:
            self._link_state = "TRACKING"
        elif self._elevation_deg >= ACQUIRING_ELEV_DEG:
            self._link_state = "ACQUIRING"
        else:
            self._link_state = "DEGRADED"
