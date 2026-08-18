import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

# Add project root to python path for testing
root_dir = Path(__file__).parent.parent
sys.path.insert(0, str(root_dir))

from backend.app.main import app

@pytest.fixture
def client():
    return TestClient(app)
