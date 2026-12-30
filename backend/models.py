from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def now():
    return datetime.now(timezone.utc)


class Stamped:
    created_at = db.Column(db.DateTime, default=now, nullable=False)
    updated_at = db.Column(db.DateTime, default=now, onupdate=now, nullable=False)


def user_fk():
    return db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)


class User(Stamped, db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(190), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    location = db.Column(db.String(120))
    onboarded = db.Column(db.Boolean, default=False, nullable=False)


class HouseholdProfile(Stamped, db.Model):
    __tablename__ = "household_profiles"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    household_name = db.Column(db.String(120), nullable=False)
    location = db.Column(db.String(120), nullable=False)
    monthly_kwh = db.Column(db.Float, nullable=False)
    avg_bill = db.Column(db.Float, nullable=False)
    tariff = db.Column(db.Float, nullable=False)
    daytime_pct = db.Column(db.Float, nullable=False)
    preferred_kw = db.Column(db.Float, nullable=False)
    budget = db.Column(db.Float, nullable=False)
    grid_type = db.Column(db.String(40), nullable=False)
    # planning assumptions, editable by the user
    peak_sun_hours = db.Column(db.Float, default=5, nullable=False)
    performance_ratio = db.Column(db.Float, default=0.75, nullable=False)
    export_rate = db.Column(db.Float, default=3, nullable=False)
    installation_cost = db.Column(db.Float, default=180000, nullable=False)


class RoofDetail(Stamped, db.Model):
    __tablename__ = "roof_details"
    id = db.Column(db.Integer, primary_key=True)
    user_id = user_fk()
    length_m = db.Column(db.Float, nullable=False)
    width_m = db.Column(db.Float, nullable=False)
    obstacle_area = db.Column(db.Float, nullable=False)
    access_area = db.Column(db.Float, nullable=False)
    shading = db.Column(db.String(20), nullable=False)
    m2_per_kw = db.Column(db.Float, nullable=False)
    usable_area = db.Column(db.Float, nullable=False)
    estimated_kw = db.Column(db.Float, nullable=False)
    suitability = db.Column(db.String(20), nullable=False)
    source = db.Column(db.String(20), default="manual", nullable=False)
    edge_clearance = db.Column(db.Float, default=0, nullable=False)
    obstruction_height = db.Column(db.Float, default=0, nullable=False)
    obstruction_distance = db.Column(db.Float, default=0, nullable=False)


class RoofImage(Stamped, db.Model):
    __tablename__ = "roof_images"
    id = db.Column(db.Integer, primary_key=True)
    user_id = user_fk()
    filename = db.Column(db.String(255), nullable=False)
    overlay_filename = db.Column(db.String(255), nullable=False)
    regions_detected = db.Column(db.Integer, nullable=False)
    roof_fraction = db.Column(db.Float, nullable=False)


class SolarScenario(Stamped, db.Model):
    __tablename__ = "solar_scenarios"
    id = db.Column(db.Integer, primary_key=True)
    user_id = user_fk()
    name = db.Column(db.String(120), nullable=False)
    inputs = db.Column(db.JSON, nullable=False)
    results = db.Column(db.JSON, nullable=False)


class GenerationResult(Stamped, db.Model):
    __tablename__ = "generation_results"
    id = db.Column(db.Integer, primary_key=True)
    user_id = user_fk()
    capacity_kw = db.Column(db.Float, nullable=False)
    peak_sun_hours = db.Column(db.Float, nullable=False)
    performance_ratio = db.Column(db.Float, nullable=False)
    weather = db.Column(db.String(20), nullable=False)
    monthly_kwh = db.Column(db.Float, nullable=False)


class WeatherRecord(Stamped, db.Model):
    __tablename__ = "weather_records"
    id = db.Column(db.Integer, primary_key=True)
    user_id = user_fk()
    location = db.Column(db.String(120), nullable=False)
    condition = db.Column(db.String(40), nullable=False)
    temperature_c = db.Column(db.Float)
    cloud_pct = db.Column(db.Float)
    source = db.Column(db.String(20), nullable=False)  # live | cached | sample


class BatteryComparison(Stamped, db.Model):
    __tablename__ = "battery_comparisons"
    id = db.Column(db.Integer, primary_key=True)
    user_id = user_fk()
    inputs = db.Column(db.JSON, nullable=False)
    results = db.Column(db.JSON, nullable=False)


class HealthMonitorRecord(Stamped, db.Model):
    __tablename__ = "health_monitor_records"
    id = db.Column(db.Integer, primary_key=True)
    user_id = user_fk()
    day = db.Column(db.Date, nullable=False)
    expected_kwh = db.Column(db.Float, nullable=False)
    actual_kwh = db.Column(db.Float, nullable=False)  # SIMULATED


class Notification(Stamped, db.Model):
    __tablename__ = "notifications"
    id = db.Column(db.Integer, primary_key=True)
    user_id = user_fk()
    day = db.Column(db.Date, nullable=False)
    title = db.Column(db.String(160), nullable=False)
    message = db.Column(db.Text, nullable=False)
    severity = db.Column(db.String(20), nullable=False)
    resolved = db.Column(db.Boolean, default=False, nullable=False)


class SavedReport(Stamped, db.Model):
    __tablename__ = "saved_reports"
    id = db.Column(db.Integer, primary_key=True)
    user_id = user_fk()
    filename = db.Column(db.String(255), nullable=False)
