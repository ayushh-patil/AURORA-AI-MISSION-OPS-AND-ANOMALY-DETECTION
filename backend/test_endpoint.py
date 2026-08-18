import sys
sys.path.insert(0, r"d:\Hackathons\SIH-2026\ASTRA")
from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)
response = client.get("/api/ml/forecast/dtg-pitch-rate")
print("STATUS:", response.status_code)
if response.status_code != 200:
    print("TEXT:", response.text)
else:
    data = response.json()
    print("SUCCESS! Points count:", len(data.get("data_points", [])))
