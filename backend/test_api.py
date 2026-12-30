"""End-to-end API check on an in-memory SQLite DB: python test_api.py"""
import io
import os

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["JWT_SECRET"] = "t" * 40

import cv2  # noqa: E402
import numpy as np  # noqa: E402
from app import app  # noqa: E402

c = app.test_client()
r = c.post("/api/auth/register", json={"full_name": "T", "email": "t@x.io", "password": "abc12345",
                                       "confirm_password": "abc12345", "location": "Delhi"})
assert r.status_code == 201, r.json
assert c.post("/api/auth/register", json={"full_name": "T", "email": "t@x.io", "password": "abc12345",
                                          "confirm_password": "abc12345", "location": "Delhi"}).status_code == 409
assert c.post("/api/auth/login", json={"email": "t@x.io", "password": "wrong"}).status_code == 401
assert c.get("/api/dashboard").status_code == 401
H = {"Authorization": "Bearer " + c.post("/api/auth/login", json={"email": "t@x.io", "password": "abc12345"}).json["token"]}

assert c.get("/api/dashboard", headers=H).json["household"] is None
assert c.post("/api/solar/generation", json={}, headers=H).status_code == 404
prof = dict(household_name="H", location="Delhi", monthly_kwh=300, avg_bill=2100, tariff=7, daytime_pct=50,
            preferred_kw=3, budget=200000, grid_type="Single-phase")
assert c.post("/api/household", json={**prof, "tariff": "x"}, headers=H).status_code == 400
assert c.post("/api/household", json=prof, headers=H).status_code == 201
assert c.put("/api/household", json={**prof, "monthly_kwh": 300}, headers=H).status_code == 200

r = c.post("/api/roof/calculate", json={"length_m": 8, "width_m": 6, "obstacle_area": 8, "access_area": 6,
                                        "shading": "none"}, headers=H)
assert r.status_code == 200 and r.json["result"]["usable_area"] == 34, r.json
assert c.post("/api/roof/calculate", json={"length_m": 2, "width_m": 2, "obstacle_area": 8, "shading": "none"},
              headers=H).status_code == 400

img = np.full((300, 400, 3), 200, np.uint8)
cv2.rectangle(img, (40, 40), (360, 260), (90, 90, 90), -1)
cv2.rectangle(img, (100, 100), (150, 150), (20, 20, 20), -1)
buf = io.BytesIO(cv2.imencode(".png", img)[1].tobytes())
r = c.post("/api/roof/analyze", data={"image": (buf, "roof.png")}, headers=H, content_type="multipart/form-data")
assert r.status_code == 200, r.json
assert c.get(r.json["overlay_url"]).status_code == 200

assert c.post("/api/solar/generation", json={"capacity_kw": 3}, headers=H).json["result"]["monthly_kwh"] == 337.5
assert c.post("/api/solar/savings", json={}, headers=H).json["result"]["monthly_savings"] == 1612.5
assert "recommendation" in c.post("/api/solar/battery", json={"save": True}, headers=H).json["result"]
sim = c.post("/api/solar/simulate", json={"scenarios": [{"capacity_kw": 3, "weather": "sunny"},
                                                        {"capacity_kw": 2, "weather": "sunny"}]}, headers=H).json
assert sim["results"][0]["results"]["generation"]["monthly_kwh"] > sim["results"][1]["results"]["generation"]["monthly_kwh"]
sid = c.post("/api/scenarios", json={"name": "A", "inputs": {"capacity_kw": 3, "weather": "cloudy"}}, headers=H).json["scenario"]["id"]
assert len(c.get("/api/scenarios", headers=H).json["scenarios"]) == 1
import app as appmod  # noqa: E402


def down(*_):
    raise OSError("network down")


fake = {"current": {"temperature_2m": 30, "cloud_cover": 10, "precipitation": 0, "weather_code": 0, "time": "t"},
        "daily": {"time": ["2026-12-22"], "shortwave_radiation_sum": [18.0], "weather_code": [0],
                  "temperature_2m_max": [31], "precipitation_sum": [0], "cloud_cover_mean": [10]}}
real = appmod.open_meteo
appmod.open_meteo = down
w = c.get("/api/weather?location=Madurai", headers=H).json
assert w["current"]["source"] == "sample" and w["api"]["status"] == "disconnected" and w["api"]["error"]  # no cache
appmod.open_meteo = lambda *_: fake
w = c.get("/api/weather?location=Madurai", headers=H).json
assert w["current"]["source"] == "live" and w["forecast"][0]["peak_sun_hours"] == 5.0  # 18 MJ/m2 = 5 kWh/m2
assert w["api"]["status"] == "connected" and w["api"]["provider"] == "Open-Meteo"
assert c.get("/api/weather?location=Madurai", headers=H).json["current"]["source"] == "cached"  # fresh cache
appmod.open_meteo = down
w = c.get("/api/weather?location=Madurai&refresh=1", headers=H).json
assert w["current"]["source"] == "cached" and w["api"]["status"] == "disconnected"  # API fails, old reading shown
appmod.open_meteo = real
appmod.WEATHER_CACHE.clear()
assert c.get("/api/weather", headers=H).json["current"]["source"] in ("sample", "live")
r = c.post("/api/roof/calculate", json={"length_m": 8, "width_m": 6, "obstacle_area": 8, "access_area": 6,
                                        "shading": "none", "edge_clearance": 0.5, "obstruction_height": 6,
                                        "obstruction_distance": 3}, headers=H)
assert r.json["result"]["usable_area"] == 21 and r.json["result"]["shadow"]["level"] == "High", r.json
assert c.post("/api/roof/calculate", json={"length_m": 2, "width_m": 2, "edge_clearance": 1, "shading": "none"},
              headers=H).status_code == 400
h = c.get("/api/solar/health", headers=H).json
assert h["simulated"] and len(h["daily"]) == 60
if h["alerts"]:
    assert c.post(f"/api/solar/health/alerts/{h['alerts'][0]['id']}/resolve", json={}, headers=H).json["alert"]["resolved"]
assert c.get("/api/community", headers=H).json["sample_data"]
d = c.get("/api/dashboard", headers=H).json
assert d["savings"]["monthly_savings"] == 1612.5 and d["recommendation"]["capacity_kw"] > 0
assert d["subsidy"]["amount"] == 78000 and d["subsidy"]["net_cost"] == 102000 and d["shadow"]["level"] == "High"
assert 0 <= d["score"]["score"] <= 100 and len(d["cost_breakdown"]) == 6
# dashboard, savings endpoint and simulator must agree for the same household
sim3 = c.post("/api/solar/simulate", json={"scenarios": [{"capacity_kw": 3, "weather": "sunny"}]}, headers=H).json
assert sim3["results"][0]["results"]["monthly_savings"] == d["savings"]["monthly_savings"]
assert sim3["results"][0]["results"]["generation"]["monthly_kwh"] == d["generation"]["monthly_kwh"]
r = c.post("/api/reports/generate", headers=H)
assert r.status_code == 200 and r.data[:4] == b"%PDF" and r.data.rstrip().endswith(b"%%EOF")
assert r.headers["Content-Type"] == "application/pdf" and "attachment" in r.headers["Content-Disposition"]
import base64, re, zlib  # noqa: E401,E402


def unpack(s):  # ReportLab streams: ASCII85 then Flate
    s = s.strip()
    s = base64.a85decode(s[:-2]) if s.endswith(b"~>") else s
    try:
        return zlib.decompress(s)
    except zlib.error:
        return b""


pdf_text = b"".join(unpack(s) for s in re.findall(rb"stream\r?\n(.*?)\s*endstream", r.data, re.S))
for needle in (b"Prepared for T ", b"300 kWh", b"Rs 1,612", b"78,000", b"Shadow risk: High", b"Without battery"):
    assert needle in pdf_text, needle  # PDF carries this user's numbers
assert c.get(f"/api/reports/{c.get('/api/reports', headers=H).json['reports'][0]['id']}", headers=H).data[:4] == b"%PDF"
assert c.delete(f"/api/scenarios/{sid}", headers=H).json["ok"]
assert c.post("/api/auth/login", json={"email": "demo@solartwin.app", "password": "Demo@1234"}).status_code == 200
print("api ok")

