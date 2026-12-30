"""Solar assessment PDF built with ReportLab from the user's calculated results."""
from datetime import date
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

FOREST = colors.HexColor("#14532d")
EMERALD = colors.HexColor("#059669")
LIME = colors.HexColor("#ecfccb")
GREY = colors.HexColor("#374151")

ss = getSampleStyleSheet()
H1 = ParagraphStyle("h1", parent=ss["Title"], textColor=FOREST, alignment=0, fontSize=22)
H2 = ParagraphStyle("h2", parent=ss["Heading2"], textColor=FOREST, spaceBefore=10)
BODY = ParagraphStyle("b", parent=ss["BodyText"], textColor=GREY, fontSize=9.5, leading=13)
SMALL = ParagraphStyle("s", parent=BODY, fontSize=8, leading=11)


def rs(x):
    return "-" if x is None else f"Rs {x:,.0f}"


def table(rows, widths=None):
    t = Table(rows, colWidths=widths, hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), FOREST), ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTSIZE", (0, 0), (-1, -1), 9), ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f7f7f2")]),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#d6d3c4")), ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def kv(pairs):
    return table([["Item", "Value"]] + [[k, v] for k, v in pairs], [70 * mm, 100 * mm])


def build(path, d):
    """d keys: user, household, roof (or None), recommendation, generation, weather, savings, battery, scenarios"""
    hh, rec, sv, bt = d["household"], d["recommendation"], d["savings"], d["battery"]
    el = [
        Paragraph("SolarTwin", ParagraphStyle("brand", parent=BODY, textColor=EMERALD, fontSize=11)),
        Paragraph("Rooftop Solar Assessment Report", H1),
        Paragraph(f"Prepared for {d['user']} &middot; {date.today():%d %b %Y} &middot; Preliminary planning estimate", BODY),
        Spacer(1, 8),
        Paragraph("1. Household information", H2),
        kv([("Household", hh["household_name"]), ("Location", hh["location"]),
            ("Monthly consumption", f"{hh['monthly_kwh']:.0f} kWh"), ("Average bill", rs(hh["avg_bill"])),
            ("Tariff", f"Rs {hh['tariff']}/kWh"), ("Daytime usage", f"{hh['daytime_pct']:.0f}%"),
            ("Budget", rs(hh["budget"])), ("Grid connection", hh["grid_type"])]),
        Paragraph("2. Roof analysis and usable area", H2),
    ]
    r = d.get("roof")
    if r:
        el.append(kv([("Roof dimensions", f"{r['length_m']} m x {r['width_m']} m"),
                      ("Total area", f"{r['length_m'] * r['width_m']:.1f} m²"),
                      ("Edge clearance", f"{r.get('edge_clearance') or 0} m on every edge"),
                      ("Obstacle area", f"{r['obstacle_area']} m²"), ("Access/safety area", f"{r['access_area']} m²"),
                      ("Usable area", f"{r['usable_area']} m²"), ("Shading", r["shading"]),
                      ("Estimated capacity", f"{r['estimated_kw']} kW (at {r['m2_per_kw']} m²/kW assumption)"),
                      ("Suitability", r["suitability"])]))
    else:
        el.append(Paragraph("No roof measurements saved yet. Capacity was not checked against roof space.", BODY))
    sh, sc = d.get("shadow"), d["score"]
    if sh:
        el.append(Paragraph(f"<b>Shadow risk: {sh['level']}</b> ({sh['basis']})"
                            + (f". Winter noon shadow {sh['noon_shadow_m']} m, ~9 am shadow {sh['morning_shadow_m']} m."
                               if sh.get("noon_shadow_m") is not None else "."), BODY))
    el += [
        Paragraph(f"<b>Solar suitability score: {sc['score']}/100 ({sc['rating']})</b>", BODY),
        table([["Factor", "Points", "Max"]] + [[x["factor"], x["points"], x["max"]] for x in sc["parts"]],
              [90 * mm, 40 * mm, 40 * mm]),
        Paragraph(sc["note"], SMALL),
    ]
    el += [
        Paragraph("3. Recommended solar capacity", H2),
        Paragraph(rec["headline"], BODY),
        *[Paragraph(f"&bull; {x}", BODY) for x in rec["reasons"]],
        Paragraph("4. Generation estimation and weather comparison", H2),
        table([["Weather", "Factor", "Daily kWh", "Monthly kWh", "Annual kWh"]] +
              [[w["weather"].title(), w["weather_factor"], w["daily_kwh"], w["monthly_kwh"], w["annual_kwh"]]
               for w in d["weather"]]),
        Paragraph(f"Capacity {d['generation']['capacity_kw']} kW, {hh['peak_sun_hours']} peak sun hours, "
                  f"performance ratio {hh['performance_ratio']}.", SMALL),
        Paragraph("5. Electricity savings", H2),
        kv([("Original monthly cost", rs(sv["original_cost"])), ("Self-consumed solar", f"{sv['self_consumed_kwh']} kWh"),
            ("Exported energy", f"{sv['exported_kwh']} kWh"), ("Monthly savings", rs(sv["monthly_savings"])),
            ("Annual savings", rs(sv["annual_savings"])), ("Installation cost", rs(sv["installation_cost"])),
            ("Simple payback", f"{sv['payback_years']} years" if sv["payback_years"] else "-")]),
        Paragraph("Installation cost breakdown (illustrative split)", ParagraphStyle("h3", parent=BODY, fontName="Helvetica-Bold")),
        table([["Component", "Share", "Amount"]] + [[c["item"], f"{c['share_pct']}%", rs(c["amount"])]
                                                     for c in d["cost_breakdown"]], [90 * mm, 30 * mm, 50 * mm]),
        Paragraph("Government subsidy (indicative)", ParagraphStyle("h3b", parent=BODY, fontName="Helvetica-Bold")),
        kv([("Scheme", d["subsidy"]["scheme"]), ("Rule applied", d["subsidy"]["rule"]),
            ("Indicative subsidy", rs(d["subsidy"]["amount"])), ("Net cost after subsidy", rs(d["subsidy"]["net_cost"])),
            ("Payback after subsidy", f"{d['subsidy']['net_payback_years']} years" if d["subsidy"]["net_payback_years"] else "-")]),
        *[Paragraph(f"&bull; {x}", SMALL) for x in d["subsidy"]["eligibility"]],
        Paragraph("6. Battery comparison", H2),
        table([["", "Without battery", "With battery"],
               ["Initial cost", rs(bt["without_battery"]["initial_cost"]), rs(bt["with_battery"]["initial_cost"])],
               ["Monthly savings", rs(bt["without_battery"]["monthly_savings"]), rs(bt["with_battery"]["monthly_savings"])],
               ["Payback (years)", bt["without_battery"]["payback_years"], bt["with_battery"]["payback_years"]],
               ["Simulated backup (h)", 0, bt["with_battery"]["backup_hours"]],
               ["Usable battery energy", "-", f"{bt['with_battery']['usable_battery_kwh']} kWh"],
               ["Round-trip efficiency", "-", f"{bt['round_trip_efficiency'] * 100:.0f}%"]], [50 * mm, 60 * mm, 60 * mm]),
        Paragraph(bt["recommendation"], BODY),
        Paragraph("7. What-If scenarios", H2),
    ]
    if d["scenarios"]:
        el.append(table([["Scenario", "kW", "Weather", "Monthly kWh", "Monthly savings", "Payback"]] +
                        [[s["name"], s["inputs"]["capacity_kw"], s["inputs"]["weather"],
                          s["results"]["generation"]["monthly_kwh"], rs(s["results"]["monthly_savings"]),
                          s["results"]["payback_years"]] for s in d["scenarios"]]))
    else:
        el.append(Paragraph("No saved scenarios yet.", BODY))
    el += [
        Paragraph("8. Recommendations and warnings", H2),
        *[Paragraph(f"&bull; {w}", BODY) for w in rec["warnings"]],
        Paragraph("9. Assumptions", H2),
        *[Paragraph(f"&bull; {a}", BODY) for a in [
            "Monthly generation = capacity x peak sun hours x performance ratio x 30 x weather factor.",
            "Illustrative weather factors: sunny 1.00, cloudy 0.65, rainy 0.40.",
            "Roof capacity uses a simplified planning assumption of about 10 m² per kW (adjustable).",
            "Savings count only self-consumed solar at the tariff and exported solar at the export rate.",
            "Fixed charges, taxes, slab tariffs and net-metering rules are not modelled.",
            "Annual figures use 12 x 30-day months. Cost breakdown shares are illustrative, not a quotation.",
            "Shadow risk uses winter-solstice sun angles for the district latitude and the obstruction you entered."]],
        Paragraph("10. Limitations", H2),
        Paragraph("Image analysis is approximate and cannot determine real dimensions without a known scale. "
                  "Health monitor and community figures in the app are simulated/sample data.", BODY),
        Spacer(1, 6),
        Table([[Paragraph("<b>Professional site survey required.</b> This report is a preliminary, rule-based "
                          "estimate and is not a certified design, quotation or guarantee of generation or savings. "
                          "Consult a qualified solar installer before investing.", BODY)]],
              colWidths=[170 * mm], style=[("BACKGROUND", (0, 0), (-1, -1), LIME), ("BOX", (0, 0), (-1, -1), 0.5, EMERALD),
                                           ("LEFTPADDING", (0, 0), (-1, -1), 8), ("TOPPADDING", (0, 0), (-1, -1), 8),
                                           ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]),
    ]

    def footer(c, doc):
        c.setFont("Helvetica", 7.5)
        c.setFillColor(GREY)
        c.drawString(20 * mm, 10 * mm, "SolarTwin - preliminary rooftop solar assessment")
        c.drawRightString(190 * mm, 10 * mm, f"Page {doc.page}")

    SimpleDocTemplate(path, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm, topMargin=18 * mm,
                      bottomMargin=18 * mm, title="SolarTwin Assessment").build(el, onFirstPage=footer, onLaterPages=footer)
