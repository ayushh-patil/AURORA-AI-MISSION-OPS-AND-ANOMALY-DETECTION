"""Mission mode state machine for ASTRA-01."""
from enum import Enum


class MissionMode(str, Enum):
    """
    ASTRA-01 spacecraft operating mode state machine.

    Transitions:
        INITIALIZING  -> NORMAL (after boot sequence completes)
        NORMAL        -> PAYLOAD (payload ops commanded)
        NORMAL        -> MANEUVER (orbital correction commanded)
        NORMAL        -> CONTINGENCY (anomaly detected)
        NORMAL        -> SAFE (critical failure)
        PAYLOAD       -> NORMAL (imaging complete)
        MANEUVER      -> NORMAL (burn complete)
        CONTINGENCY   -> SAFE (unresolved anomaly escalated)
        CONTINGENCY   -> RECOVERY (FDIR plan executed)
        SAFE          -> RECOVERY (ground command)
        RECOVERY      -> NORMAL (health restored)
        NORMAL        -> DECOMMISSIONING (mission end command)
    """
    INITIALIZING    = "INITIALIZING"
    NORMAL          = "NORMAL"
    PAYLOAD         = "PAYLOAD"
    MANEUVER        = "MANEUVER"
    CONTINGENCY     = "CONTINGENCY"
    SAFE            = "SAFE"
    RECOVERY        = "RECOVERY"
    DECOMMISSIONING = "DECOMMISSIONING"

    # Valid transitions map
    _transitions: dict = {}


# Define the valid mode transition table (class-level, outside enum body)
VALID_TRANSITIONS: dict[MissionMode, set] = {
    MissionMode.INITIALIZING:    {MissionMode.NORMAL},
    MissionMode.NORMAL:          {MissionMode.PAYLOAD, MissionMode.MANEUVER,
                                   MissionMode.CONTINGENCY, MissionMode.SAFE,
                                   MissionMode.DECOMMISSIONING},
    MissionMode.PAYLOAD:         {MissionMode.NORMAL, MissionMode.CONTINGENCY,
                                   MissionMode.SAFE},
    MissionMode.MANEUVER:        {MissionMode.NORMAL, MissionMode.CONTINGENCY,
                                   MissionMode.SAFE},
    MissionMode.CONTINGENCY:     {MissionMode.SAFE, MissionMode.RECOVERY,
                                   MissionMode.NORMAL},
    MissionMode.SAFE:            {MissionMode.RECOVERY},
    MissionMode.RECOVERY:        {MissionMode.NORMAL},
    MissionMode.DECOMMISSIONING: set(),  # terminal state
}


def is_valid_transition(current: MissionMode, target: MissionMode) -> bool:
    """Return True if the target mode is a legal successor of current mode."""
    return target in VALID_TRANSITIONS.get(current, set())
