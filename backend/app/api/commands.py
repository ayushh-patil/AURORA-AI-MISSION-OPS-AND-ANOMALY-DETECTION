from fastapi import APIRouter
from backend.app.schemas import Command, CommandResult
from backend.app.services import state_store

router = APIRouter()


@router.post("/commands", response_model=CommandResult)
async def dispatch_command(cmd: Command):
    """Dispatches a telecommand to the spacecraft Digital Twin backend."""
    return state_store.dispatch_command(cmd)
