from fastapi import APIRouter
from backend.app.api.health import router as health_router
from backend.app.api.satellite import router as satellite_router
from backend.app.api.telemetry import router as telemetry_router
from backend.app.api.mission import router as mission_router
from backend.app.api.anomalies import router as anomalies_router
from backend.app.api.fdir import router as fdir_router
from backend.app.api.commands import router as commands_router
from backend.app.api.simulation import router as simulation_router
from backend.app.api.scenarios import router as scenarios_router
from backend.app.api.demo import router as demo_router
from backend.app.api.demo02 import router as demo02_router
from backend.app.api.demo03 import router as demo03_router
from backend.app.api.demo04 import router as demo04_router
from backend.app.api.predictive_maintenance import router as pm_router
from backend.app.api.forecasting import router as forecasting_router
from backend.app.api.mission_planner import router as mp_router
from backend.app.api.explainability import router as explainability_router
from backend.app.api.knowledge_base import router as kb_router

api_router = APIRouter()

api_router.include_router(health_router, tags=["Health"])
api_router.include_router(satellite_router, tags=["Satellite"])
api_router.include_router(telemetry_router, tags=["Telemetry"])
api_router.include_router(mission_router, tags=["Mission"])
api_router.include_router(anomalies_router, tags=["Anomalies"])
api_router.include_router(fdir_router, tags=["FDIR"])
api_router.include_router(commands_router, tags=["Commands"])
api_router.include_router(simulation_router, tags=["Simulation"])
api_router.include_router(scenarios_router, tags=["Scenarios"])
api_router.include_router(demo_router, tags=["Demo"])
api_router.include_router(demo02_router, tags=["Demo02"])
api_router.include_router(demo03_router, tags=["Demo03"])
api_router.include_router(demo04_router, tags=["Demo04"])
api_router.include_router(pm_router, tags=["PredictiveMaintenance"])
api_router.include_router(forecasting_router, tags=["Forecasting"])
api_router.include_router(mp_router, tags=["MissionPlanner"])
api_router.include_router(explainability_router, tags=["Explainability"])
api_router.include_router(kb_router, tags=["KnowledgeBase"])

