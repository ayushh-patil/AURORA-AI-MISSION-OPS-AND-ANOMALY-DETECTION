"""
Lumped-parameter thermal physics for ASTRA-01.

8-node thermal model:
  Node 0: avionics bay
  Node 1: battery bay
  Node 2: payload bay
  Node 3: reaction wheel deck
  Node 4: solar panel +X
  Node 5: solar panel -X
  Node 6: radiator panel
  Node 7: OBC module

Each node: m*c_p * dT/dt = Q_internal + Q_solar_in - Q_radiated - Q_conducted

Radiation to 3 K deep space via Stefan-Boltzmann law.
Internal dissipation = I²R electrical loss per node.
Solar input modulated by eclipse state and node view factor to Sun.
"""
from __future__ import annotations

import math
from typing import List

# Stefan-Boltzmann constant [W·m⁻²·K⁻⁴]
STEFAN_BOLTZMANN = 5.670374419e-8

# Deep space sink temperature [K]
T_SPACE_K = 3.0

# Solar irradiance at 1 AU [W/m²]
SOLAR_CONSTANT_W_M2 = 1361.0

# Node indices
IDX_AVIONICS  = 0
IDX_BATTERY   = 1
IDX_PAYLOAD   = 2
IDX_RW_DECK   = 3
IDX_SOLAR_PX  = 4
IDX_SOLAR_NX  = 5
IDX_RADIATOR  = 6
IDX_OBC       = 7

NUM_NODES = 8

# Node physical properties: (thermal_mass_J_per_K, emissivity, area_m2, solar_absorptance)
# These represent simplified representative values for a 50 kg microsatellite
NODE_PROPERTIES = [
    # (mass_kg, cp_J_kg_K, emissivity, rad_area_m2, solar_absorptance, solar_view_factor)
    (2.0,  900.0, 0.85, 0.04, 0.92, 0.0),   # 0: avionics (internal, no direct solar)
    (1.5,  840.0, 0.80, 0.02, 0.90, 0.0),   # 1: battery (internal)
    (3.0,  800.0, 0.85, 0.05, 0.92, 0.0),   # 2: payload (internal)
    (2.5,  750.0, 0.85, 0.06, 0.70, 0.0),   # 3: RW deck (internal, some radiation from structure gaps)
    (0.8,  900.0, 0.85, 0.30, 0.30, 1.0),   # 4: solar +X (external, high view factor to sun)
    (0.8,  900.0, 0.85, 0.30, 0.30, 0.5),   # 5: solar -X (external, partial view factor)
    (1.0,  800.0, 0.90, 0.40, 0.10, 0.0),   # 6: radiator (external, faces space)
    (0.5,  850.0, 0.80, 0.01, 0.92, 0.0),   # 7: OBC (internal)
]

# Conduction links between nodes: (node_i, node_j, conductance_W_per_K)
CONDUCTION_LINKS = [
    (IDX_AVIONICS, IDX_OBC,       0.5),
    (IDX_AVIONICS, IDX_RW_DECK,   0.3),
    (IDX_AVIONICS, IDX_RADIATOR,  0.8),
    (IDX_BATTERY,  IDX_AVIONICS,  0.4),
    (IDX_BATTERY,  IDX_RADIATOR,  0.6),
    (IDX_PAYLOAD,  IDX_AVIONICS,  0.3),
    (IDX_PAYLOAD,  IDX_RADIATOR,  0.5),
    (IDX_RW_DECK,  IDX_RADIATOR,  0.7),
    (IDX_OBC,      IDX_AVIONICS,  0.5),
    (IDX_SOLAR_PX, IDX_AVIONICS,  0.1),
    (IDX_SOLAR_NX, IDX_AVIONICS,  0.1),
]

# Node initial temperatures in Celsius (converted to K for physics, back to C for output)
INITIAL_TEMPS_C = [25.0, 20.0, 22.0, 30.0, 40.0, 40.0, 10.0, 28.0]


def celsius_to_kelvin(t_c: float) -> float:
    return t_c + 273.15


def kelvin_to_celsius(t_k: float) -> float:
    return t_k - 273.15


class ThermalPhysics:
    """
    8-node lumped thermal model physics.

    Temperatures tracked in Kelvin internally; exposed as Celsius.
    """

    @staticmethod
    def radiation_loss_w(t_k: float, emissivity: float, area_m2: float) -> float:
        """
        Radiative heat loss to deep space (Stefan-Boltzmann).

        Q_rad = ε * σ * A * (T⁴ - T_space⁴)
        """
        return emissivity * STEFAN_BOLTZMANN * area_m2 * (t_k**4 - T_SPACE_K**4)

    @staticmethod
    def solar_input_w(
        eclipse: bool,
        solar_absorptance: float,
        area_m2: float,
        view_factor: float
    ) -> float:
        """
        Solar heat absorbed by a surface.

        Q_solar = α * G_solar * A * F_view * (1 - eclipse)
        """
        if eclipse or view_factor <= 0.0:
            return 0.0
        return solar_absorptance * SOLAR_CONSTANT_W_M2 * area_m2 * view_factor

    @staticmethod
    def conductive_exchange_w(
        t_i_k: float, t_j_k: float, conductance: float
    ) -> float:
        """
        Conductive heat flow from node i to node j.

        Q_cond = G * (T_i - T_j)
        Positive = heat flows from i → j.
        """
        return conductance * (t_i_k - t_j_k)

    @staticmethod
    def node_dissipation_w(node_idx: int, power_loads: dict) -> float:
        """
        Internal heat dissipation for each node from subsystem power draws.

        Assumes all electrical power is eventually dissipated as heat (simplified).
        Returns watts of internal heat generation for this node.
        """
        # Map node indices to power draw sources
        dissipation_map = {
            IDX_AVIONICS: power_loads.get("aocs_base", 0.0) * 0.5,
            IDX_BATTERY:  abs(power_loads.get("battery_heat", 0.0)),  # I²R heating
            IDX_PAYLOAD:  power_loads.get("payload", 0.0) * 0.15,     # 15% waste heat
            IDX_RW_DECK:  power_loads.get("reaction_wheels", 0.0) * 0.20,  # bearing friction
            IDX_SOLAR_PX: 0.0,
            IDX_SOLAR_NX: 0.0,
            IDX_RADIATOR: 0.0,
            IDX_OBC:      power_loads.get("obc", 0.0) * 0.60,         # OBC chip dissipation
        }
        return dissipation_map.get(node_idx, 0.0)

    @staticmethod
    def integrate_temperatures(
        temps_c: List[float],
        dt_s: float,
        eclipse: bool,
        power_loads: dict,
        battery_current_a: float = 0.0
    ) -> List[float]:
        """
        Advance all 8 node temperatures by time step dt_s.

        Args:
            temps_c:          Current temperatures [°C] for all 8 nodes.
            dt_s:             Time step in seconds.
            eclipse:          True if in Earth shadow (no solar input).
            power_loads:      Dict of subsystem power draws (from PowerBudgetPhysics).
            battery_current_a: Battery charge/discharge current (for I²R heating).

        Returns:
            Updated temperatures list [°C] for all 8 nodes.
        """
        # Include battery I²R heating
        from simulation.physics.power_budget import BATTERY_R_INTERNAL_OHM
        loads = dict(power_loads)
        loads["battery_heat"] = battery_current_a**2 * BATTERY_R_INTERNAL_OHM

        temps_k = [celsius_to_kelvin(t) for t in temps_c]
        dT_dt = [0.0] * NUM_NODES

        for i, (mass_kg, cp, emissivity, rad_area, solar_abs, solar_vf) in enumerate(NODE_PROPERTIES):
            thermal_mass = mass_kg * cp  # J/K

            # Internal dissipation
            q_internal = ThermalPhysics.node_dissipation_w(i, loads)

            # Solar input
            q_solar = ThermalPhysics.solar_input_w(eclipse, solar_abs, rad_area, solar_vf)

            # Radiation loss to space
            q_rad = ThermalPhysics.radiation_loss_w(temps_k[i], emissivity, rad_area)

            # Net rate
            dT_dt[i] = (q_internal + q_solar - q_rad) / thermal_mass

        # Conduction exchanges between nodes
        for (ni, nj, conductance) in CONDUCTION_LINKS:
            q_cond = ThermalPhysics.conductive_exchange_w(temps_k[ni], temps_k[nj], conductance)
            mass_i, cp_i = NODE_PROPERTIES[ni][0], NODE_PROPERTIES[ni][1]
            mass_j, cp_j = NODE_PROPERTIES[nj][0], NODE_PROPERTIES[nj][1]
            dT_dt[ni] -= q_cond / (mass_i * cp_i)
            dT_dt[nj] += q_cond / (mass_j * cp_j)

        # Euler integration
        new_temps_k = [temps_k[i] + dT_dt[i] * dt_s for i in range(NUM_NODES)]

        # Clamp to physically realistic range [-50°C, +150°C] for the model
        new_temps_c = [
            max(-50.0, min(150.0, kelvin_to_celsius(t)))
            for t in new_temps_k
        ]
        return new_temps_c

    @staticmethod
    def initial_temperatures() -> List[float]:
        """Return initial node temperatures in °C."""
        return list(INITIAL_TEMPS_C)
