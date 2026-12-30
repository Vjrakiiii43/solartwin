"""SolarTwin calculation engine. The single source of truth for every number the app shows.

All models are simplified planning estimates, not engineering or financial guarantees.
"""

import math

WEATHER_FACTORS ={"sunny": 1.00, "cloudy": 0.65, "rainy": 0.40}  # illustrative
DAYS_PER_MONTH = 30
BATTERY_DOD = 0.9  # usable depth of discharge, simplified
BATTERY_PAYBACK_LIMIT = 8  # years; must be comfortably inside a typical ~10-year battery life


def _r(x, n=2):
    return round(float(x), n)


def roof(length, width, obstacle_area=0, access_area=0, shading="none", m2_per_kw=10, edge_clearance=0):
    total = length * width
    # edge clearance: a setback strip kept free along every roof edge (safety / wind / access)
    inner = max(length - 2 * edge_clearance, 0) * max(width - 2 * edge_clearance, 0)
    clearance_area = total - inner
    usable = max(inner - obstacle_area - access_area, 0)
    shade_factor = {"none": 1.0, "partial": 0.85, "heavy": 0.6}.get(shading, 1.0)
    capacity = usable / m2_per_kw * shade_factor if m2_per_kw > 0 else 0
    ratio = usable / total if total else 0
    if usable < 10 or shading == "heavy":
        suitability = "Low"
    elif usable >= 25 and ratio >= 0.5 and shading == "none":
        suitability = "High"
    else:
        suitability = "Moderate"
    return {
        "total_area": _r(total), "obstacle_area": _r(obstacle_area), "access_area": _r(access_area),
        "edge_clearance_m": edge_clearance, "clearance_area": _r(clearance_area),
        "usable_area": _r(usable), "usable_ratio": _r(ratio * 100, 1), "shading": shading,
        "m2_per_kw": m2_per_kw, "estimated_capacity_kw": _r(capacity), "suitability": suitability,
    }


def generation(capacity_kw, peak_sun_hours, performance_ratio, weather="sunny"):
    factor = WEATHER_FACTORS[weather]
    daily = capacity_kw * peak_sun_hours * performance_ratio * factor
    return {"weather": weather, "weather_factor": factor, "daily_kwh": _r(daily),
            "monthly_kwh": _r(daily * DAYS_PER_MONTH), "annual_kwh": _r(daily * DAYS_PER_MONTH * 12)}


def weather_comparison(capacity_kw, peak_sun_hours, performance_ratio):
    return [generation(capacity_kw, peak_sun_hours, performance_ratio, w) for w in WEATHER_FACTORS]


def savings(monthly_usage, solar_generation, tariff, export_rate, installation_cost, daytime_pct):
    daytime = monthly_usage * daytime_pct / 100
    self_consumed = min(solar_generation, daytime)
    exported = max(solar_generation - self_consumed, 0)
    monthly = self_consumed * tariff + exported * export_rate
    annual = monthly * 12
    return {
        "original_cost": _r(monthly_usage * tariff), "daytime_consumption": _r(daytime),
        "self_consumed_kwh": _r(self_consumed), "exported_kwh": _r(exported),
        "grid_import_kwh": _r(monthly_usage - self_consumed),
        "monthly_savings": _r(monthly), "annual_savings": _r(annual),
        "installation_cost": _r(installation_cost),
        "payback_years": _r(installation_cost / annual, 1) if annual > 0 else None,
    }


def battery(monthly_usage, solar_generation, tariff, export_rate, installation_cost, daytime_pct,
            battery_kwh, round_trip_eff, evening_pct, battery_cost):
    base = savings(monthly_usage, solar_generation, tariff, export_rate, installation_cost, daytime_pct)
    surplus_daily = base["exported_kwh"] / DAYS_PER_MONTH
    evening_daily = monthly_usage * evening_pct / 100 / DAYS_PER_MONTH
    charged_daily = min(surplus_daily, battery_kwh * BATTERY_DOD)
    delivered_daily = min(charged_daily * round_trip_eff, evening_daily)
    # only the energy actually drawn needs charging; the rest stays exported
    charged_daily = delivered_daily / round_trip_eff if round_trip_eff else 0
    shifted = delivered_daily * DAYS_PER_MONTH
    exported = base["exported_kwh"] - charged_daily * DAYS_PER_MONTH
    monthly = base["self_consumed_kwh"] * tariff + shifted * tariff + exported * export_rate
    total_cost = installation_cost + battery_cost
    avg_load_kw = monthly_usage / DAYS_PER_MONTH / 24
    with_batt = {
        "initial_cost": _r(total_cost), "monthly_savings": _r(monthly), "annual_savings": _r(monthly * 12),
        "payback_years": _r(total_cost / (monthly * 12), 1) if monthly > 0 else None,
        "battery_shifted_kwh": _r(shifted), "exported_kwh": _r(exported),
        "usable_battery_kwh": _r(battery_kwh * BATTERY_DOD * round_trip_eff),
        "backup_hours": _r(battery_kwh * BATTERY_DOD * round_trip_eff / avg_load_kw, 1) if avg_load_kw else 0,
    }
    without = {"initial_cost": base["installation_cost"], "monthly_savings": base["monthly_savings"],
               "annual_savings": base["annual_savings"], "payback_years": base["payback_years"],
               "exported_kwh": base["exported_kwh"], "backup_hours": 0}
    extra_annual = with_batt["annual_savings"] - without["annual_savings"]
    battery_payback = battery_cost / extra_annual if extra_annual > 0 else None
    # recommend on the numbers only: the battery must pay for itself well within a typical ~10-year battery life
    worthwhile = battery_payback is not None and battery_payback <= BATTERY_PAYBACK_LIMIT
    if worthwhile:
        rec = (f"A battery looks financially reasonable: its extra cost pays back in about {battery_payback:.1f} years "
               "from evening savings under these assumptions.")
    elif evening_pct >= 40:
        rec = ("A battery is not financially justified under these assumptions, even with your high evening use. "
               "Consider it only if you need backup power during outages.")
    else:
        rec = "A battery may not be financially necessary under the current assumptions."
    return {"without_battery": without, "with_battery": with_batt,
            "additional_investment": _r(battery_cost), "additional_annual_savings": _r(extra_annual),
            "battery_payback_years": _r(battery_payback, 1) if battery_payback else None,
            "round_trip_efficiency": round_trip_eff, "recommendation": rec,
            "note": "Backup hours are simulated at average household load; actual backup depends on "
                    "inverter type, wiring and which circuits are connected."}


def simulate(s):
    """One full scenario run. s: dict of inputs (see SCENARIO_FIELDS)."""
    gen = generation(s["capacity_kw"], s["peak_sun_hours"], s["performance_ratio"], s["weather"])
    cost = s["installation_cost"]
    if s.get("battery_enabled"):
        b = battery(s["monthly_usage"], gen["monthly_kwh"], s["tariff"], s["export_rate"], cost,
                    s["daytime_pct"], s["battery_kwh"], s.get("round_trip_eff", 0.9),
                    s.get("evening_pct", 35), s.get("battery_cost", 0))["with_battery"]
        fin = {"monthly_savings": b["monthly_savings"], "annual_savings": b["annual_savings"],
               "payback_years": b["payback_years"], "total_cost": b["initial_cost"],
               "backup_hours": b["backup_hours"]}
    else:
        sv = savings(s["monthly_usage"], gen["monthly_kwh"], s["tariff"], s["export_rate"], cost, s["daytime_pct"])
        fin = {"monthly_savings": sv["monthly_savings"], "annual_savings": sv["annual_savings"],
               "payback_years": sv["payback_years"], "total_cost": sv["installation_cost"], "backup_hours": 0}
    return {"generation": gen, **fin}


def recommend(monthly_usage, usable_area, budget, tariff, export_rate, daytime_pct, peak_sun_hours,
              performance_ratio, cost_per_kw, m2_per_kw=10, roof_known=True):
    yield_per_kw = peak_sun_hours * performance_ratio * DAYS_PER_MONTH
    need_kw = monthly_usage / yield_per_kw if yield_per_kw else 0
    roof_kw = usable_area / m2_per_kw if roof_known else need_kw
    budget_kw = budget / cost_per_kw if budget and cost_per_kw else need_kw
    kw = max(min(need_kw, roof_kw, budget_kw), 0)
    kw = max(round(kw * 2) / 2, 0.5) if kw >= 0.5 else round(kw, 1)  # nearest 0.5 kW
    gen = generation(kw, peak_sun_hours, performance_ratio)
    sv = savings(monthly_usage, gen["monthly_kwh"], tariff, export_rate, kw * cost_per_kw, daytime_pct)
    limiter = min((need_kw, "consumption"), (roof_kw, "roof"), (budget_kw, "budget"))[1]
    reasons = []
    if roof_known:
        reasons.append(f"Fits the estimated usable roof area ({usable_area:.0f} m² supports about {roof_kw:.1f} kW).")
    reasons.append(f"Your consumption of {monthly_usage:.0f} kWh/month would need about {need_kw:.1f} kW to offset fully.")
    if budget:
        reasons.append(f"Your budget covers about {budget_kw:.1f} kW at the assumed ₹{cost_per_kw:,.0f}/kW.")
    reasons.append(f"Estimated {gen['monthly_kwh']:.0f} kWh/month on sunny days, saving about ₹{sv['monthly_savings']:,.0f}/month.")
    warnings = ["Roof inspection required.", "Shading needs verification.", "Installation quotation required.",
                "Actual electricity tariff needs confirmation."]
    if not roof_known:
        warnings.insert(0, "Roof area not yet measured: capacity is not checked against roof space.")
    return {"capacity_kw": kw, "limited_by": limiter, "need_kw": _r(need_kw), "roof_kw": _r(roof_kw),
            "budget_kw": _r(budget_kw), "generation": gen, "savings": sv,
            "headline": f"Based on your monthly electricity consumption and "
                        f"{'available rooftop area' if roof_known else 'budget'}, a {kw:g} kW system is worth evaluating.",
            "reasons": reasons, "warnings": warnings,
            "disclaimer": "Rule-based preliminary guidance, not a professionally certified design."}


def _sun_altitude(lat, hour_angle, decl=-23.44):
    """Solar altitude (deg) at winter solstice (Dec, lowest sun in the northern hemisphere)."""
    la, d, h = (math.radians(x) for x in (lat, decl, hour_angle))
    return math.degrees(math.asin(math.sin(la) * math.sin(d) + math.cos(la) * math.cos(d) * math.cos(h)))


def shadow_risk(lat, obstruction_height=0, obstruction_distance=0, shading="none"):
    """Geometric worst-case check: does a nearby obstruction's shadow reach the panels in winter?
    Only as good as the height/distance the user enters; no 3D model, no terrain."""
    if obstruction_height <= 0 or obstruction_distance <= 0:
        level = {"none": "Low", "partial": "Moderate", "heavy": "High"}[shading]
        return {"level": level, "basis": "shading condition only (no obstruction entered)",
                "noon_shadow_m": None, "morning_shadow_m": None}
    noon, morning = _sun_altitude(lat, 0), _sun_altitude(lat, 45)  # 12:00 and ~09:00/15:00 solar time
    s_noon = obstruction_height / math.tan(math.radians(noon))
    s_morn = obstruction_height / math.tan(math.radians(morning))
    level = "High" if s_noon >= obstruction_distance else "Moderate" if s_morn >= obstruction_distance else "Low"
    if shading == "heavy" or (shading == "partial" and level == "Low"):
        level = "High" if shading == "heavy" else "Moderate"
    return {"level": level, "basis": "winter-solstice sun geometry for your district latitude",
            "noon_altitude_deg": _r(noon, 1), "morning_altitude_deg": _r(morning, 1),
            "noon_shadow_m": _r(s_noon, 1), "morning_shadow_m": _r(s_morn, 1)}


# PM Surya Ghar: Muft Bijli Yojana central financial assistance for residential rooftop solar (as announced 2024).
SUBSIDY_SOURCE = "PM Surya Ghar: Muft Bijli Yojana (pmsuryaghar.gov.in), central assistance as announced in 2024"


def subsidy(capacity_kw, grid_type="Single-phase"):
    if grid_type == "Off-grid":
        amt, note = 0, "Off-grid systems are not covered; the scheme is for grid-connected rooftop solar."
    else:
        amt = min(capacity_kw, 2) * 30000 + max(min(capacity_kw, 3) - 2, 0) * 18000
        note = "Rs 30,000/kW for the first 2 kW and Rs 18,000 for the 3rd kW; capped at Rs 78,000 for 3 kW and above."
    return {"amount": _r(amt, 0), "scheme": SUBSIDY_SOURCE, "rule": note,
            "eligibility": ["Residential household with its own roof and a valid grid electricity connection.",
                            "Grid-connected system installed by a vendor registered on the national portal.",
                            "Household has not already received a rooftop solar subsidy.",
                            "Scheme rules, amounts and state top-ups change: confirm on the official portal "
                            "and with your DISCOM before relying on this figure."]}


# Illustrative split of a residential rooftop quote; real quotes vary by brand, roof and state.
COST_SHARES = [("Solar panels (modules)", 0.45), ("Inverter", 0.20), ("Mounting structure", 0.12),
               ("Cables, protection & balance of system", 0.10), ("Installation labour", 0.08),
               ("Net meter, approvals & commissioning", 0.05)]


def cost_breakdown(total_cost):
    return [{"item": k, "share_pct": int(s * 100), "amount": _r(total_cost * s, 0)} for k, s in COST_SHARES]


def suitability_score(roof_kw, need_kw, shading, peak_sun_hours, payback_years, roof_known=True):
    """Transparent rule-based 0-100 score; each part is returned so the UI can explain it."""
    parts = [
        ("Roof space vs need", 30, min(roof_kw / need_kw, 1) if roof_known and need_kw else 0.5),
        ("Shading", 25, {"none": 1, "partial": 0.6, "heavy": 0.2}.get(shading, 0.6)),
        ("Solar resource", 20, min(peak_sun_hours / 5.5, 1)),
        ("Payback", 25, 0 if not payback_years else max(min((15 - payback_years) / 10, 1), 0)),
    ]
    items = [{"factor": n, "max": m, "points": round(m * f)} for n, m, f in parts]
    score = sum(i["points"] for i in items)
    return {"score": score, "rating": "High" if score >= 75 else "Moderate" if score >= 50 else "Low",
            "parts": items, "note": "Rule-based planning score, not a certified assessment."
                                    + ("" if roof_known else " Roof not measured yet: roof part scored at half.")}


if __name__ == "__main__":
    # demo household from the brief
    r = roof(8, 6, 8, 6)
    assert r["total_area"] == 48 and r["usable_area"] == 34 and r["estimated_capacity_kw"] == 3.4
    g = generation(3, 5, 0.75)
    assert g["monthly_kwh"] == 337.5
    assert [x["monthly_kwh"] for x in weather_comparison(3, 5, 0.75)] == [337.5, 219.38, 135.0]
    s = savings(300, 337.5, 7, 3, 180000, 50)
    assert s["self_consumed_kwh"] == 150 and s["exported_kwh"] == 187.5
    assert s["monthly_savings"] == 1612.5 and s["annual_savings"] == 19350 and s["payback_years"] == 9.3
    b = battery(300, 337.5, 7, 3, 180000, 50, 5, 0.9, 35, 90000)
    assert b["with_battery"]["monthly_savings"] > s["monthly_savings"]
    assert b["with_battery"]["exported_kwh"] >= 0
    rec = recommend(300, 34, 200000, 7, 3, 50, 5, 0.75, 60000)
    assert 2.5 <= rec["capacity_kw"] <= 3.4, rec["capacity_kw"]
    # edge clearance: 0.5 m strip on 8x6 leaves 7x5=35, minus 8+6 -> 21
    assert roof(8, 6, 8, 6, edge_clearance=0.5)["usable_area"] == 21
    # battery not recommended when payback is poor, even with high evening use
    b2 = battery(300, 337.5, 7, 3, 180000, 50, 5, 0.9, 60, 300000)
    assert "not financially justified" in b2["recommendation"], b2["recommendation"]
    assert subsidy(1)["amount"] == 30000 and subsidy(3)["amount"] == 78000 and subsidy(5)["amount"] == 78000
    assert subsidy(3, "Off-grid")["amount"] == 0
    assert sum(c["amount"] for c in cost_breakdown(180000)) == 180000
    # Chennai ~13N: winter noon sun ~53.6 deg -> 5 m wall casts ~3.7 m shadow
    sr = shadow_risk(13.08, 5, 3)
    assert sr["level"] == "High" and 3.5 < sr["noon_shadow_m"] < 3.9, sr
    assert shadow_risk(13.08, 5, 20)["level"] == "Low"
    sc = suitability_score(3.4, 2.7, "none", 5, 9.3)
    assert sc["score"] == 30 + 25 + 18 + 14 and sc["rating"] == "High", sc
    print("calc ok", rec["capacity_kw"], b["with_battery"]["monthly_savings"])
