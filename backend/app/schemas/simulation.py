from pydantic import BaseModel, Field


class SimulationState(BaseModel):
    simulation_id: str = Field("ASTRA-SIM-CORE", description="Unique simulation instance identifier")
    running: bool = Field(False, description="Whether Digital Twin physics tick loop is active")
    speed_multiplier: float = Field(1.0, ge=0.1, le=100.0, description="Simulation real-time speed ratio")
    tick_rate_hz: int = Field(10, ge=1, le=100, description="Physics tick frequency HZ")
    current_sim_time: float = Field(0.0, description="Elapsed simulation time in seconds")
    status_message: str = Field("Simulation Engine Ready (Not Started)", description="Human readable engine status")
