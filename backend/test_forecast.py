import traceback
try:
    import sys
    sys.path.insert(0, r"d:\Hackathons\SIH-2026\ASTRA")
    from backend.app.services.forecast_service import SpacecraftForecastService
    res = SpacecraftForecastService.get_dtg_pitch_rate_forecast({})
    print("SUCCESS! Points:", len(res.get("data_points", [])))
except Exception as e:
    traceback.print_exc()
