import json
import os
import random
import re
import secrets
import urllib.parse
import urllib.request
import uuid
from datetime import date, datetime, timedelta, timezone
from functools import wraps

import jwt
from dotenv import load_dotenv
from flask import Flask, g, jsonify, request, send_file, send_from_directory
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash

import calc
import report
import vision
from models import (BatteryComparison, GenerationResult, HealthMonitorRecord, HouseholdProfile, Notification,
                    RoofDetail, RoofImage, SavedReport, SolarScenario, User, WeatherRecord, db)

load_dotenv()
BASE = os.path.dirname(os.path.abspath(__file__))
UPLOADS = os.path.join(BASE, "uploads")
REPORTS = os.path.join(BASE, "reports")
os.makedirs(UPLOADS, exist_ok=True)
os.makedirs(REPORTS, exist_ok=True)

app = Flask(__name__)
app.config["SQLALCHEMY_DATABASE_URI"] = os.getenv("DATABASE_URL") or f"sqlite:///{os.path.join(BASE, 'solartwin.db')}"
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024
JWT_SECRET = os.getenv("JWT_SECRET")
if not JWT_SECRET:
    JWT_SECRET = secrets.token_hex(32)
    print("WARNING: JWT_SECRET not set; using a random one (logins reset on restart). See .env.example")
CORS(app, origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","))
db.init_app(app)

DEMO_EMAIL, DEMO_PASSWORD = "demo@solartwin.app", "Demo@1234"
BATTERY_DEFAULTS = {"battery_kwh": 5, "round_trip_eff": 0.9, "evening_pct": 35, "battery_cost": 90000}
RETROFIT_ADDON = {"hybrid": 0, "retrofit": 15000}  # illustrative extra for adding a battery inverter later
_SHAPE = [0.95, 1.05, 1.10, 1.10, 1.05, 0.85, 0.75, 0.78, 0.85, 0.95, 0.92, 0.90]  # illustrative shape
SEASONAL = [f * 12 / sum(_SHAPE) for f in _SHAPE]  # normalised: the 12 months add up to the engine's annual kWh
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message, self.status = message, status


@app.errorhandler(ApiError)
def _api_error(e):
    return jsonify(error=e.message), e.status


@app.errorhandler(413)
def _too_big(_):
    return jsonify(error="File too large (max 8 MB)"), 413


@app.errorhandler(404)
def _nf(_):
    return jsonify(error="Not found"), 404


def body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("Request body must be a JSON object")
    return data


def num(d, key, lo=0, hi=1e9, default=None):
    v = d.get(key)
    if v is None or v == "":
        if default is None:
            raise ApiError(f"'{key}' is required")
        v = default
    try:
        v = float(v)
    except (TypeError, ValueError):
        raise ApiError(f"'{key}' must be a number")
    if not lo <= v <= hi:
        raise ApiError(f"'{key}' must be between {lo:g} and {hi:g}")
    return v


def text(d, key, maxlen=120, choices=None, required=True):
    v = str(d.get(key) or "").strip()
    if required and not v:
        raise ApiError(f"'{key}' is required")
    if len(v) > maxlen:
        raise ApiError(f"'{key}' is too long")
    if choices and v and v not in choices:
        raise ApiError(f"'{key}' must be one of {', '.join(choices)}")
    return v


def as_dict(row, skip=("password_hash",)):
    if row is None:
        return None
    out = {}
    for c in row.__table__.columns:
        if c.name in skip:
            continue
        v = getattr(row, c.name)
        out[c.name] = v.isoformat() if isinstance(v, (datetime, date)) else v
    return out


def token_for(user):
    return jwt.encode({"sub": str(user.id), "exp": datetime.now(timezone.utc) + timedelta(days=7)}, JWT_SECRET, "HS256")


def auth(fn):
    @wraps(fn)
    def wrapper(*a, **kw):
        h = request.headers.get("Authorization", "")
        if not h.startswith("Bearer "):
            raise ApiError("Authentication required", 401)
        try:
            uid = int(jwt.decode(h[7:], JWT_SECRET, algorithms=["HS256"])["sub"])
        except jwt.PyJWTError:
            raise ApiError("Session expired, please log in again", 401)
        g.user = db.session.get(User, uid)
        if not g.user:
            raise ApiError("User not found", 401)
        return fn(*a, **kw)
    return wrapper


def profile_or_404():
    p = HouseholdProfile.query.filter_by(user_id=g.user.id).first()
    if not p:
        raise ApiError("Household profile not set up yet", 404)
    return p


def latest_roof(uid):
    return RoofDetail.query.filter_by(user_id=uid).order_by(RoofDetail.id.desc()).first()


# ---------- auth ----------
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@app.post("/api/auth/register")
def register():
    d = body()
    name, email = text(d, "full_name"), text(d, "email", 190).lower()
    location, pw = text(d, "location"), str(d.get("password") or "")
    if not EMAIL_RE.match(email):
        raise ApiError("Enter a valid email address")
    if len(pw) < 8 or not re.search(r"\d", pw) or not re.search(r"[A-Za-z]", pw):
        raise ApiError("Password must be at least 8 characters with letters and numbers")
    if pw != d.get("confirm_password"):
        raise ApiError("Passwords do not match")
    if User.query.filter_by(email=email).first():
        raise ApiError("An account with this email already exists", 409)
    u = User(full_name=name, email=email, location=location, password_hash=generate_password_hash(pw))
    db.session.add(u)
    db.session.commit()
    return jsonify(token=token_for(u), user=as_dict(u)), 201


@app.post("/api/auth/login")
def login():
    d = body()
    u = User.query.filter_by(email=str(d.get("email") or "").strip().lower()).first()
    if not u or not check_password_hash(u.password_hash, str(d.get("password") or "")):
        raise ApiError("Incorrect email or password", 401)
    return jsonify(token=token_for(u), user=as_dict(u))


@app.get("/api/auth/me")
@auth
def me():
    return jsonify(user=as_dict(g.user))


@app.put("/api/auth/me")
@auth
def update_me():
    d = body()
    g.user.full_name = text(d, "full_name")
    g.user.location = text(d, "location")
    if d.get("new_password"):
        if not check_password_hash(g.user.password_hash, str(d.get("current_password") or "")):
            raise ApiError("Current password is incorrect", 403)
        if len(d["new_password"]) < 8:
            raise ApiError("New password must be at least 8 characters")
        g.user.password_hash = generate_password_hash(d["new_password"])
    db.session.commit()
    return jsonify(user=as_dict(g.user))


@app.delete("/api/auth/me/data")
@auth
def reset_data():
    for m in (RoofDetail, RoofImage, SolarScenario, GenerationResult, WeatherRecord, BatteryComparison,
              HealthMonitorRecord, Notification, SavedReport, HouseholdProfile):
        m.query.filter_by(user_id=g.user.id).delete()
    g.user.onboarded = False
    db.session.commit()
    return jsonify(ok=True)


# ---------- household ----------
GRID_TYPES = ["Single-phase", "Three-phase", "Off-grid"]


def read_profile(d):
    return dict(
        household_name=text(d, "household_name"), location=text(d, "location"),
        monthly_kwh=num(d, "monthly_kwh", 1, 100000), avg_bill=num(d, "avg_bill", 0, 1e7),
        tariff=num(d, "tariff", 0.1, 100), daytime_pct=num(d, "daytime_pct", 0, 100),
        preferred_kw=num(d, "preferred_kw", 0.5, 100), budget=num(d, "budget", 0, 1e8),
        grid_type=text(d, "grid_type", choices=GRID_TYPES),
        peak_sun_hours=num(d, "peak_sun_hours", 1, 10, 5), performance_ratio=num(d, "performance_ratio", 0.3, 1, 0.75),
        export_rate=num(d, "export_rate", 0, 100, 3), installation_cost=num(d, "installation_cost", 0, 1e8, 180000))


@app.get("/api/household")
@auth
def get_household():
    return jsonify(household=as_dict(HouseholdProfile.query.filter_by(user_id=g.user.id).first()))


@app.route("/api/household", methods=["POST", "PUT"])
@auth
def save_household():
    fields = read_profile(body())
    p = HouseholdProfile.query.filter_by(user_id=g.user.id).first()
    if request.method == "POST" and p:
        raise ApiError("Profile already exists; use PUT to edit", 409)
    if request.method == "PUT" and not p:
        raise ApiError("No profile to update; use POST", 404)
    p = p or HouseholdProfile(user_id=g.user.id)
    for k, v in fields.items():
        setattr(p, k, v)
    db.session.add(p)
    g.user.onboarded = True
    db.session.commit()
    return jsonify(household=as_dict(p)), 201 if request.method == "POST" else 200


# ---------- roof ----------
@app.post("/api/roof/calculate")
@auth
def roof_calculate():
    d = body()
    length, width = num(d, "length_m", 0.5, 500), num(d, "width_m", 0.5, 500)
    obstacle, access = num(d, "obstacle_area", 0, 1e5, 0), num(d, "access_area", 0, 1e5, 0)
    clear = num(d, "edge_clearance", 0, 5, 0)
    if 2 * clear >= min(length, width):
        raise ApiError("Edge clearance leaves no roof area; reduce it or check the dimensions")
    if obstacle + access >= (length - 2 * clear) * (width - 2 * clear):
        raise ApiError("Obstacle and access areas exceed the roof area inside the edge clearance")
    shading = text(d, "shading", choices=["none", "partial", "heavy"])
    m2 = num(d, "m2_per_kw", 5, 20, 10)
    oh, od = num(d, "obstruction_height", 0, 100, 0), num(d, "obstruction_distance", 0, 500, 0)
    r = calc.roof(length, width, obstacle, access, shading, m2, clear)
    r["shadow"] = calc.shadow_risk(district_of(g.user.location)[1][0], oh, od, shading)
    if d.get("save", True):
        db.session.add(RoofDetail(user_id=g.user.id, length_m=length, width_m=width, obstacle_area=obstacle,
                                  access_area=access, shading=shading, m2_per_kw=m2, usable_area=r["usable_area"],
                                  estimated_kw=r["estimated_capacity_kw"], suitability=r["suitability"],
                                  edge_clearance=clear, obstruction_height=oh, obstruction_distance=od,
                                  source=text(d, "source", choices=["manual", "image", "satellite"], required=False) or "manual"))
        db.session.commit()
    return jsonify(result=r)


@app.get("/api/roof")
@auth
def roof_latest():
    img = RoofImage.query.filter_by(user_id=g.user.id).order_by(RoofImage.id.desc()).first()
    p = HouseholdProfile.query.filter_by(user_id=g.user.id).first()
    name, (lat, lon) = district_of(p.location if p else g.user.location)
    return jsonify(roof=as_dict(latest_roof(g.user.id)), image=as_dict(img),
                   location={"district": name, "lat": lat, "lon": lon})


@app.post("/api/roof/analyze")
@auth
def roof_analyze():
    f = request.files.get("image")
    if not f or not f.filename:
        raise ApiError("Upload an image file in the 'image' field")
    ext = os.path.splitext(f.filename)[1].lower()
    if ext not in (".jpg", ".jpeg", ".png"):
        raise ApiError("Supported formats: JPG, JPEG, PNG")
    name = f"{uuid.uuid4().hex}{ext}"
    src = os.path.join(UPLOADS, name)
    f.save(src)
    out_name = f"overlay_{uuid.uuid4().hex}.jpg"
    try:
        res = vision.analyze(src, os.path.join(UPLOADS, out_name))
    except ValueError as e:
        os.remove(src)
        raise ApiError(str(e))
    db.session.add(RoofImage(user_id=g.user.id, filename=name, overlay_filename=out_name,
                             regions_detected=res["regions_detected"], roof_fraction=res["roof_fraction"]))
    db.session.commit()
    return jsonify(analysis=res, image_url=f"/api/uploads/{name}", overlay_url=f"/api/uploads/{out_name}",
                   limitation="Image analysis is approximate. A photo has no real-world scale, so enter measured "
                              "roof dimensions (or a known reference length) to estimate area. Detected regions "
                              "are candidate edges, not confirmed obstacles.")


@app.get("/api/uploads/<path:name>")
def uploads(name):
    return send_from_directory(UPLOADS, name)  # random uuid names, no listing


# ---------- solar ----------
def system_inputs(d, p):
    return dict(capacity_kw=num(d, "capacity_kw", 0.1, 100, p.preferred_kw),
                peak_sun_hours=num(d, "peak_sun_hours", 1, 10, p.peak_sun_hours),
                performance_ratio=num(d, "performance_ratio", 0.3, 1, p.performance_ratio))


@app.post("/api/solar/generation")
@auth
def solar_generation():
    d, p = body(), profile_or_404()
    s = system_inputs(d, p)
    weather = text(d, "weather", choices=list(calc.WEATHER_FACTORS), required=False) or "sunny"
    r = calc.generation(s["capacity_kw"], s["peak_sun_hours"], s["performance_ratio"], weather)
    if d.get("save"):
        db.session.add(GenerationResult(user_id=g.user.id, weather=weather, monthly_kwh=r["monthly_kwh"], **s))
        db.session.commit()
    return jsonify(result=r, inputs=s,
                   comparison=calc.weather_comparison(s["capacity_kw"], s["peak_sun_hours"], s["performance_ratio"]))


def savings_inputs(d, p):
    s = system_inputs(d, p)
    gen = d.get("solar_generation")
    if gen in (None, ""):
        gen = calc.generation(s["capacity_kw"], s["peak_sun_hours"], s["performance_ratio"],
                              d.get("weather", "sunny") if d.get("weather") in calc.WEATHER_FACTORS else "sunny")["monthly_kwh"]
    return dict(monthly_usage=num(d, "monthly_usage", 1, 1e5, p.monthly_kwh), solar_generation=num({"solar_generation": gen}, "solar_generation", 0, 1e6),
                tariff=num(d, "tariff", 0.1, 100, p.tariff), export_rate=num(d, "export_rate", 0, 100, p.export_rate),
                installation_cost=num(d, "installation_cost", 0, 1e8, p.installation_cost),
                daytime_pct=num(d, "daytime_pct", 0, 100, p.daytime_pct))


@app.post("/api/solar/savings")
@auth
def solar_savings():
    d, p = body(), profile_or_404()
    i = savings_inputs(d, p)
    r = calc.savings(**i)
    sub = calc.subsidy(num(d, "capacity_kw", 0.1, 100, p.preferred_kw), p.grid_type)
    net = max(i["installation_cost"] - sub["amount"], 0)
    sub.update(net_cost=net, net_payback_years=round(net / r["annual_savings"], 1) if r["annual_savings"] else None)
    return jsonify(result=r, inputs=i, subsidy=sub, cost_breakdown=calc.cost_breakdown(i["installation_cost"]))


@app.post("/api/solar/battery")
@auth
def solar_battery():
    d, p = body(), profile_or_404()
    i = savings_inputs(d, p)
    i.update(battery_kwh=num(d, "battery_kwh", 0.5, 100, 5), round_trip_eff=num(d, "round_trip_eff", 0.5, 1, 0.9),
             evening_pct=num(d, "evening_pct", 0, 100, 35), battery_cost=num(d, "battery_cost", 0, 1e8, 90000))
    config = text(d, "configuration", choices=list(RETROFIT_ADDON), required=False) or "hybrid"
    i["battery_cost"] += RETROFIT_ADDON[config]
    r = calc.battery(**i)
    r["configuration"] = config
    r["configuration_addon"] = RETROFIT_ADDON[config]
    if d.get("save"):
        db.session.add(BatteryComparison(user_id=g.user.id, inputs=i, results=r))
        db.session.commit()
    return jsonify(result=r, inputs=i)


def scenario_inputs(d, p):
    s = system_inputs(d, p)
    s.update(weather=text(d, "weather", choices=list(calc.WEATHER_FACTORS)),
             tariff=num(d, "tariff", 0.1, 100, p.tariff), export_rate=num(d, "export_rate", 0, 100, p.export_rate),
             installation_cost=num(d, "installation_cost", 0, 1e8, p.installation_cost),
             monthly_usage=num(d, "monthly_usage", 1, 1e5, p.monthly_kwh), daytime_pct=num(d, "daytime_pct", 0, 100, p.daytime_pct),
             battery_enabled=bool(d.get("battery_enabled")), battery_kwh=num(d, "battery_kwh", 0.5, 100, 5),
             battery_cost=num(d, "battery_cost", 0, 1e8, 90000), round_trip_eff=num(d, "round_trip_eff", 0.5, 1, 0.9),
             evening_pct=num(d, "evening_pct", 0, 100, 35))
    return s


@app.post("/api/solar/simulate")
@auth
def simulate():
    d, p = body(), profile_or_404()
    scen = d.get("scenarios")
    if not isinstance(scen, list) or not 1 <= len(scen) <= 6:
        raise ApiError("'scenarios' must be a list of 1-6 scenario objects")
    out = []
    for s in scen:
        if not isinstance(s, dict):
            raise ApiError("Each scenario must be an object")
        i = scenario_inputs(s, p)
        out.append({"inputs": i, "results": calc.simulate(i)})
    return jsonify(results=out)


@app.get("/api/scenarios")
@auth
def list_scenarios():
    rows = SolarScenario.query.filter_by(user_id=g.user.id).order_by(SolarScenario.id.desc()).all()
    return jsonify(scenarios=[as_dict(r) for r in rows])


@app.post("/api/scenarios")
@auth
def save_scenario():
    d, p = body(), profile_or_404()
    i = scenario_inputs(d.get("inputs") or {}, p)
    row = SolarScenario(user_id=g.user.id, name=text(d, "name"), inputs=i, results=calc.simulate(i))
    db.session.add(row)
    db.session.commit()
    return jsonify(scenario=as_dict(row)), 201


@app.delete("/api/scenarios/<int:sid>")
@auth
def delete_scenario(sid):
    row = SolarScenario.query.filter_by(id=sid, user_id=g.user.id).first()
    if not row:
        raise ApiError("Scenario not found", 404)
    db.session.delete(row)
    db.session.commit()
    return jsonify(ok=True)


# ---------- weather ----------
# 25 Tamil Nadu districts (headquarters coordinates) for live weather via Open-Meteo (free, no API key)
DISTRICTS = {
    "Chennai": (13.08, 80.27), "Coimbatore": (11.02, 76.96), "Madurai": (9.93, 78.12),
    "Tiruchirappalli": (10.79, 78.70), "Salem": (11.66, 78.15), "Tirunelveli": (8.71, 77.76),
    "Erode": (11.34, 77.72), "Vellore": (12.92, 79.13), "Thoothukudi": (8.76, 78.13),
    "Thanjavur": (10.79, 79.14), "Dindigul": (10.36, 77.98), "Kanchipuram": (12.83, 79.70),
    "Tiruppur": (11.11, 77.34), "Kanyakumari": (8.08, 77.54), "Cuddalore": (11.75, 79.75),
    "Karur": (10.96, 78.08), "Namakkal": (11.22, 78.17), "Krishnagiri": (12.52, 78.21),
    "Dharmapuri": (12.13, 78.16), "Nilgiris": (11.41, 76.70), "Ramanathapuram": (9.37, 78.83),
    "Sivaganga": (9.85, 78.48), "Pudukkottai": (10.38, 78.82), "Villupuram": (11.94, 79.49),
    "Nagapattinam": (10.77, 79.84),
}
SAMPLE_WEATHER = ("sunny", 31, 20)  # only used if the live service is unreachable
WMO = {0: "clear sky", 1: "mainly clear", 2: "partly cloudy", 3: "overcast", 45: "fog", 48: "fog",
       51: "light drizzle", 53: "drizzle", 55: "dense drizzle", 61: "light rain", 63: "rain", 65: "heavy rain",
       80: "rain showers", 81: "rain showers", 82: "violent showers", 95: "thunderstorm", 96: "thunderstorm", 99: "thunderstorm"}


def condition_from(clouds, rain):
    return "rainy" if rain else "sunny" if clouds < 35 else "cloudy"


def district_of(loc):
    """Match free-text location to a listed district; unknown places fall back to Chennai."""
    loc = (loc or "").strip().lower()
    name = next((d for d in DISTRICTS if loc and (d.lower() in loc or loc in d.lower())), "Chennai")
    return name, DISTRICTS[name]


WEATHER_CACHE = {}  # district -> (fetched_at, payload); ponytail: in-process cache, use Redis if running several workers
CACHE_FRESH, CACHE_MAX = timedelta(minutes=15), timedelta(hours=24)


def open_meteo(lat, lon):
    url = "https://api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode({
        "latitude": lat, "longitude": lon, "timezone": "Asia/Kolkata", "forecast_days": 7,
        "current": "temperature_2m,cloud_cover,precipitation,weather_code,relative_humidity_2m,wind_speed_10m",
        "daily": "shortwave_radiation_sum,weather_code,temperature_2m_max,precipitation_sum,cloud_cover_mean"})
    with urllib.request.urlopen(url, timeout=8) as r:
        return json.load(r)


@app.get("/api/weather")
@auth
def weather():
    p = profile_or_404()
    district, coords = district_of((request.args.get("location") or p.location)[:120])
    rec, forecast, source, fetched, api_error = None, [], "live", None, None
    now = datetime.now(timezone.utc)
    hit = WEATHER_CACHE.get(district)
    try:
        if hit and now - hit[0] < CACHE_FRESH and not request.args.get("refresh"):
            fetched, w, source = hit[0], hit[1], "cached"
        else:
            try:
                w, fetched = open_meteo(*coords), now
                WEATHER_CACHE[district] = (now, w)
            except Exception as e:
                if not (hit and now - hit[0] < CACHE_MAX):
                    raise
                app.logger.warning("live weather failed, using cache: %s", e)
                fetched, w, source, api_error = hit[0], hit[1], "cached", str(e)
        c = w["current"]
        code = c.get("weather_code", 0)
        rain = c.get("precipitation", 0) > 0 or code >= 51
        rec = dict(location=district, condition=condition_from(c["cloud_cover"], rain), temperature_c=c["temperature_2m"],
                   cloud_pct=c["cloud_cover"], humidity=c.get("relative_humidity_2m"), wind_kmh=c.get("wind_speed_10m"),
                   observed_at=c.get("time"), fetched_at=fetched.isoformat(), source=source,
                   description=WMO.get(code, "—"))
        d = w["daily"]
        for i, day in enumerate(d["time"]):
            psh = round((d["shortwave_radiation_sum"][i] or 0) / 3.6, 2)  # MJ/m² -> kWh/m² = peak sun hours
            gen = calc.generation(p.preferred_kw, psh, p.performance_ratio)["daily_kwh"]  # radiation already reflects weather
            forecast.append({"day": day, "peak_sun_hours": psh, "expected_kwh": gen, "description": WMO.get(d["weather_code"][i], "—"),
                             "temp_max": d["temperature_2m_max"][i], "rain_mm": d["precipitation_sum"][i], "cloud_pct": d["cloud_cover_mean"][i]})
    except Exception as e:  # fall back to clearly labelled sample data
        app.logger.warning("live weather failed: %s", e)
        api_error = str(e) or e.__class__.__name__
        cond, temp, clouds = SAMPLE_WEATHER
        forecast = []
        rec = dict(location=district, condition=cond, temperature_c=temp, cloud_pct=clouds, source="sample",
                   description="Sample data - live weather service unreachable")
    db.session.add(WeatherRecord(user_id=g.user.id, **{k: rec[k] for k in ("location", "condition", "temperature_c", "cloud_pct", "source")}))
    db.session.commit()
    comp = calc.weather_comparison(p.preferred_kw, p.peak_sun_hours, p.performance_ratio)
    today = (calc.generation(p.preferred_kw, forecast[0]["peak_sun_hours"], p.performance_ratio) if forecast
             else calc.generation(p.preferred_kw, p.peak_sun_hours, p.performance_ratio, rec["condition"]))
    # connected = the data shown came from a successful Open-Meteo response (this request, or one < 15 min ago)
    api = {"provider": "Open-Meteo", "status": "disconnected" if api_error else "connected",
           "checked_at": now.isoformat(), "last_success": fetched.isoformat() if fetched else None,
           "error": api_error}
    return jsonify(current=rec, comparison=comp, districts=list(DISTRICTS), forecast=forecast, expected_today=today, api=api)


# ---------- health monitor (SIMULATED) ----------
def ensure_health(p, days=60):
    today = date.today()
    have = {r.day for r in HealthMonitorRecord.query.filter_by(user_id=g.user.id).all()}
    expected = calc.generation(p.preferred_kw, p.peak_sun_hours, p.performance_ratio)["daily_kwh"]
    for k in range(days, 0, -1):
        day = today - timedelta(days=k)
        if day in have:
            continue
        rng = random.Random(f"{g.user.id}-{day}")
        weather = rng.choices([1.0, 0.85, 0.65, 0.45], [55, 25, 14, 6])[0]
        dust = 1 - min((day.toordinal() % 21) * 0.006, 0.12)  # slow soiling, cleaned every 21 days
        actual = round(expected * weather * dust * rng.uniform(0.95, 1.03), 2)
        db.session.add(HealthMonitorRecord(user_id=g.user.id, day=day, expected_kwh=expected, actual_kwh=actual))
        ratio = actual / expected if expected else 1
        if ratio < 0.7:
            db.session.add(Notification(
                user_id=g.user.id, day=day, severity="high" if ratio < 0.55 else "medium",
                title=f"Generation {ratio * 100:.0f}% of expected",
                message=f"Expected {expected:.1f} kWh, simulated actual {actual:.1f} kWh. Solar generation is below the "
                        "expected level. Possible reasons include dust, shading, weather conditions, or equipment issues."))
    db.session.commit()


@app.get("/api/solar/health")
@auth
def health():
    p = profile_or_404()
    ensure_health(p)
    rows = HealthMonitorRecord.query.filter_by(user_id=g.user.id).order_by(HealthMonitorRecord.day).all()
    daily = [{"day": r.day.isoformat(), "expected": r.expected_kwh, "actual": r.actual_kwh,
              "pct": round(r.actual_kwh / r.expected_kwh * 100, 1) if r.expected_kwh else 0} for r in rows]
    monthly = {}
    for r in rows:
        m = monthly.setdefault(r.day.strftime("%Y-%m"), {"month": r.day.strftime("%b %Y"), "expected": 0, "actual": 0})
        m["expected"] += r.expected_kwh
        m["actual"] += r.actual_kwh
    monthly = [{**m, "expected": round(m["expected"], 1), "actual": round(m["actual"], 1)} for m in monthly.values()]
    last30 = daily[-30:]
    exp, act = sum(x["expected"] for x in last30), sum(x["actual"] for x in last30)
    alerts = Notification.query.filter_by(user_id=g.user.id).order_by(Notification.day.desc()).all()
    return jsonify(simulated=True, daily=daily, monthly=monthly,
                   summary={"expected_kwh": round(exp, 1), "actual_kwh": round(act, 1),
                            "performance_pct": round(act / exp * 100, 1) if exp else 0},
                   alerts=[as_dict(a) for a in alerts])


@app.post("/api/solar/health/alerts/<int:aid>/resolve")
@auth
def resolve_alert(aid):
    a = Notification.query.filter_by(id=aid, user_id=g.user.id).first()
    if not a:
        raise ApiError("Alert not found", 404)
    a.resolved = not a.resolved if body().get("toggle") else True
    db.session.commit()
    return jsonify(alert=as_dict(a))


# ---------- community (SAMPLE DATA) ----------
SAMPLE_HOUSEHOLDS = [
    ("Household A", 2.0, 210, 26), ("Household B", 3.0, 280, 38), ("Household C", 3.0, 340, 40),
    ("Household D", 4.0, 420, 52), ("Household E", 5.0, 520, 64), ("Household F", 2.5, 250, 30),
    ("Household G", 3.5, 380, 44), ("Household H", 1.5, 160, 18),
]


@app.get("/api/community")
@auth
def community():
    p = profile_or_404()
    rows = []
    for name, kw, use, area in SAMPLE_HOUSEHOLDS:
        gen = calc.generation(kw, 5, 0.75)["monthly_kwh"]
        sv = calc.savings(use, gen, 7, 3, kw * 60000, 50)
        rows.append({"name": name, "capacity_kw": kw, "monthly_generation": gen, "monthly_consumption": use,
                     "monthly_savings": sv["monthly_savings"], "roof_area": area, "you": False})
    gen = calc.generation(p.preferred_kw, p.peak_sun_hours, p.performance_ratio)["monthly_kwh"]
    sv = calc.savings(p.monthly_kwh, gen, p.tariff, p.export_rate, p.installation_cost, p.daytime_pct)
    r = latest_roof(g.user.id)
    you = {"name": "You (estimate)", "capacity_kw": p.preferred_kw, "monthly_generation": gen,
           "monthly_consumption": p.monthly_kwh, "monthly_savings": sv["monthly_savings"],
           "roof_area": r.usable_area if r else None, "you": True}
    avg = {k: round(sum(x[k] for x in rows) / len(rows), 1) for k in
           ("capacity_kw", "monthly_generation", "monthly_consumption", "monthly_savings", "roof_area")}
    pct = round(sum(x["monthly_savings"] < you["monthly_savings"] for x in rows) / len(rows) * 100)
    return jsonify(sample_data=True, households=rows, you=you, average=avg, savings_percentile=pct)


# ---------- dashboard / recommendation ----------
def assessment(p):
    r = latest_roof(g.user.id)
    cost_per_kw = p.installation_cost / p.preferred_kw if p.preferred_kw else 60000
    rec = calc.recommend(p.monthly_kwh, r.usable_area if r else 0, p.budget, p.tariff, p.export_rate, p.daytime_pct,
                         p.peak_sun_hours, p.performance_ratio, cost_per_kw, r.m2_per_kw if r else 10, roof_known=bool(r))
    gen = calc.generation(p.preferred_kw, p.peak_sun_hours, p.performance_ratio)
    sv = calc.savings(p.monthly_kwh, gen["monthly_kwh"], p.tariff, p.export_rate, p.installation_cost, p.daytime_pct)
    bt = calc.battery(p.monthly_kwh, gen["monthly_kwh"], p.tariff, p.export_rate, p.installation_cost, p.daytime_pct,
                      **BATTERY_DEFAULTS)
    sub = calc.subsidy(p.preferred_kw, p.grid_type)
    net = max(p.installation_cost - sub["amount"], 0)
    sub.update(net_cost=net, net_payback_years=round(net / sv["annual_savings"], 1) if sv["annual_savings"] else None)
    lat = district_of(p.location)[1][0]
    shadow = calc.shadow_risk(lat, r.obstruction_height, r.obstruction_distance, r.shading) if r else None
    score = calc.suitability_score(r.estimated_kw if r else 0, rec["need_kw"], r.shading if r else "partial",
                                   p.peak_sun_hours, sv["payback_years"], roof_known=bool(r))
    return dict(roof=as_dict(r), recommendation=rec, generation={**gen, "capacity_kw": p.preferred_kw}, savings=sv,
                subsidy=sub, cost_breakdown=calc.cost_breakdown(p.installation_cost), shadow=shadow, score=score,
                battery=bt, weather=calc.weather_comparison(p.preferred_kw, p.peak_sun_hours, p.performance_ratio),
                monthly_chart=[{"month": m, "kwh": round(gen["monthly_kwh"] * f, 1)} for m, f in zip(MONTHS, SEASONAL)])


@app.get("/api/dashboard")
@auth
def dashboard():
    p = HouseholdProfile.query.filter_by(user_id=g.user.id).first()
    if not p:
        return jsonify(user=as_dict(g.user), household=None)
    ensure_health(p)
    scen = SolarScenario.query.filter_by(user_id=g.user.id).order_by(SolarScenario.id.desc()).limit(5).all()
    alerts = Notification.query.filter_by(user_id=g.user.id, resolved=False).order_by(Notification.day.desc()).limit(4).all()
    return jsonify(user=as_dict(g.user), household=as_dict(p), **assessment(p),
                   scenarios=[as_dict(s) for s in scen], alerts=[as_dict(a) for a in alerts],
                   open_alerts=Notification.query.filter_by(user_id=g.user.id, resolved=False).count())


@app.get("/api/recommendation")
@auth
def recommendation():
    return jsonify(assessment(profile_or_404())["recommendation"])


# ---------- reports ----------
@app.post("/api/reports/generate")
@auth
def generate_report():
    p = profile_or_404()
    a = assessment(p)
    scen = SolarScenario.query.filter_by(user_id=g.user.id).order_by(SolarScenario.id.desc()).limit(6).all()
    fname = f"solartwin_report_{g.user.id}_{datetime.now():%Y%m%d_%H%M%S}.pdf"
    report.build(os.path.join(REPORTS, fname), dict(user=g.user.full_name, household=as_dict(p),
                                                    scenarios=[as_dict(s) for s in scen], **a))
    db.session.add(SavedReport(user_id=g.user.id, filename=fname))
    db.session.commit()
    return send_file(os.path.join(REPORTS, fname), mimetype="application/pdf", as_attachment=True, download_name=fname)


@app.get("/api/reports")
@auth
def list_reports():
    rows = SavedReport.query.filter_by(user_id=g.user.id).order_by(SavedReport.id.desc()).all()
    return jsonify(reports=[as_dict(r) for r in rows])


@app.get("/api/reports/<int:rid>")
@auth
def download_report(rid):
    r = SavedReport.query.filter_by(id=rid, user_id=g.user.id).first()
    if not r:
        raise ApiError("Report not found", 404)
    return send_file(os.path.join(REPORTS, r.filename), mimetype="application/pdf", as_attachment=True,
                     download_name=r.filename)


@app.get("/api/health")
def ping():
    return jsonify(ok=True, database=db.engine.url.get_backend_name())


# ---------- setup ----------
def seed_demo():
    if User.query.filter_by(email=DEMO_EMAIL).first():
        return
    u = User(full_name="Demo Homeowner", email=DEMO_EMAIL, location="Chennai",
             password_hash=generate_password_hash(DEMO_PASSWORD), onboarded=True)
    db.session.add(u)
    db.session.flush()
    db.session.add(HouseholdProfile(user_id=u.id, household_name="Demo Household", location="Chennai",
                                    monthly_kwh=300, avg_bill=2100, tariff=7, daytime_pct=50, preferred_kw=3,
                                    budget=200000, grid_type="Single-phase", peak_sun_hours=5, performance_ratio=0.75,
                                    export_rate=3, installation_cost=180000))
    r = calc.roof(8, 6, 8, 6)
    db.session.add(RoofDetail(user_id=u.id, length_m=8, width_m=6, obstacle_area=8, access_area=6, shading="none",
                              m2_per_kw=10, usable_area=r["usable_area"], estimated_kw=r["estimated_capacity_kw"],
                              suitability=r["suitability"]))
    db.session.commit()


def add_missing_columns():
    """create_all() never alters existing tables; add columns introduced after a DB was first created."""
    insp = db.inspect(db.engine)
    for table in db.metadata.sorted_tables:
        if not insp.has_table(table.name):
            continue
        have = {c["name"] for c in insp.get_columns(table.name)}
        for col in table.columns:
            if col.name not in have:
                kind = col.type.compile(db.engine.dialect)
                default = col.default.arg if col.default is not None and not callable(col.default.arg) else None
                ddl = f"ALTER TABLE {table.name} ADD COLUMN {col.name} {kind}"
                if default is not None:
                    ddl += f" NOT NULL DEFAULT {default!r}"
                with db.engine.begin() as cx:
                    cx.exec_driver_sql(ddl)


with app.app_context():
    db.create_all()
    add_missing_columns()
    seed_demo()

if __name__ == "__main__":
    app.run(port=int(os.getenv("PORT", 5000)), debug=os.getenv("FLASK_DEBUG") == "1")
