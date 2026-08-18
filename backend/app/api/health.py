from fastapi import APIRouter
from backend.app.core.config import settings

router = APIRouter()


@router.get("/health")
async def health_check():
    """Health status endpoint.
    
    Returns 200 OK with system metadata.
    """
    return {
        "status": "healthy",
        "system": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "digital_twin_backend": "READY"
    }
