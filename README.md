# SolarTwin — Rooftop Solar Digital Twin & Decision Support

A working prototype that helps homeowners plan rooftop solar before investing: roof area, generation,
weather impact, savings, battery choice, what-if simulation, simulated health monitoring, sample community
comparison, a rule-based recommendation and a downloadable PDF assessment.

All numbers are **preliminary planning estimates**. Monitoring readings are **simulated**, community data is
**sample data**, and weather is **sample data** unless an API key is configured. A professional site survey is
always required.

## Architecture

```
React (Vite, Tailwind, Recharts) ──/api proxy──▶ Flask REST API (JWT) ──SQLAlchemy──▶ MySQL (or SQLite fallback)
                                                   ├─ calc.py    single calculation engine for every number
                                                   ├─ vision.py  OpenCV roof photo analysis
                                                   └─ report.py  ReportLab PDF
```

```
solartwin/
├─ backend/
│  ├─ app.py            REST API, auth, validation, demo seed
│  ├─ calc.py           calculation engine (roof, generation, savings, battery, simulate, recommend) + self-check
│  ├─ models.py         11 tables: users, household_profiles, roof_details, roof_images, solar_scenarios,
│  │                    generation_results, weather_records, battery_comparisons, health_monitor_records,
│  │                    notifications, saved_reports
│  ├─ vision.py         OpenCV preprocessing → Canny edges → contours → overlay
│  ├─ report.py         PDF assessment report
│  ├─ schema.sql        MySQL DDL (generated from models.py)
│  ├─ test_api.py       end-to-end API check
│  ├─ requirements.txt
│  └─ .env.example
└─ frontend/
   └─ src/
      ├─ api.jsx                 fetch wrapper, auth context, live-calculation hooks
      ├─ main.jsx                routes + protected routes
      ├─ components/             Layout (sidebar), ui kit, HouseholdForm, RooftopVisual
      └─ pages/                  Landing, Auth, Onboarding, Dashboard, Household, Roof, Generation, Weather,
                                 Savings, Battery, Simulator, Health, Community, Reports, Settings
```

The frontend never computes results itself: every figure comes from `calc.py` through the API, so the
dashboard, simulator and PDF always agree.

## Run locally

Requirements: Python 3.10+, Node 18+. MySQL 8 optional.

**Backend** (terminal 1):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env            # then set JWT_SECRET
python app.py                     # http://localhost:5000
```

> Windows: if you see `DLL load failed ... filename or extension is too long`, the project folder path is
> too long. Create the venv at a short path instead, e.g. `python -m venv C:\venvs\solartwin`.

**Frontend** (terminal 2):

```powershell
cd frontend
npm install
npm run dev                       # http://localhost:5173 (proxies /api to :5000)
```

**Demo login:** `demo@solartwin.app` / `Demo@1234` — or click **Explore Dashboard** on the landing page.
The demo household uses the brief's sample values (300 kWh/month, 50% daytime, 8 × 6 m roof, 8 m² obstacles,
6 m² access, 3 kW, 5 peak sun hours, PR 0.75, ₹7 tariff, ₹3 export, ₹1,80,000 cost).

## Database

**MySQL (recommended):**

```sql
CREATE DATABASE solartwin CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'solartwin'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT ALL ON solartwin.* TO 'solartwin'@'localhost';
```

Then in `backend/.env`:
`DATABASE_URL=mysql+pymysql://solartwin:choose-a-password@localhost:3306/solartwin`

Tables are created automatically on start; `schema.sql` holds the same DDL if you prefer to create them by hand.

**SQLite fallback:** leave `DATABASE_URL` empty. Data goes to `backend/solartwin.db`. Nothing else changes.

## Environment variables (`backend/.env`)

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Signs login tokens. Required for stable sessions (random per start if unset). |
| `DATABASE_URL` | MySQL URL; empty = SQLite fallback. |
| (none needed for weather) | Live weather for 25 Tamil Nadu districts comes from Open-Meteo (free, no key). If it's unreachable, labelled sample data is shown. |
| `CORS_ORIGINS` | Allowed frontend origins. |

## Tests

```powershell
cd backend
python calc.py       # engine self-check against the brief's worked example (3 kW → 337.5 kWh, etc.)
python test_api.py   # every endpoint end to end on an in-memory DB, including image upload and PDF
```

## API

| Method | Path | |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | JWT auth |
| GET/PUT | `/api/auth/me`, DELETE `/api/auth/me/data` | settings, reset data |
| GET/POST/PUT | `/api/household` | household profile |
| POST | `/api/roof/calculate`, `/api/roof/analyze` · GET `/api/roof` | roof area, image analysis |
| POST | `/api/solar/generation`, `/api/solar/savings`, `/api/solar/battery`, `/api/solar/simulate` | calculators |
| GET/POST/DELETE | `/api/scenarios` | saved what-if scenarios |
| GET | `/api/weather?location=` | live or sample weather |
| GET | `/api/solar/health` · POST `/api/solar/health/alerts/<id>/resolve` | simulated monitor |
| GET | `/api/community`, `/api/dashboard`, `/api/recommendation` | |
| POST | `/api/reports/generate` · GET `/api/reports`, `/api/reports/<id>` | PDF reports |

Errors are JSON `{"error": "..."}` with 400 / 401 / 403 / 404 / 409 / 413 status codes.

## Model assumptions and limitations

- Monthly generation = capacity × peak sun hours × performance ratio × 30 × weather factor
  (sunny 1.00, cloudy 0.65, rainy 0.40 — illustrative).
- Roof capacity uses ~10 m²/kW (adjustable), reduced 15% / 40% for partial / heavy shading.
- Savings = self-consumed × tariff + exported × export rate. No fixed charges, taxes, slabs or net-metering rules.
- Battery: daily surplus charges the battery (90% depth of discharge), delivered energy is capped by evening
  demand and reduced by round-trip efficiency. Backup hours are at average load and are not an electrical
  feasibility check.
- Image analysis cannot measure real dimensions (no scale) and cannot reliably detect every obstacle;
  users always enter or correct dimensions.
- The recommendation is rule-based (min of consumption need, roof space and budget, rounded to 0.5 kW) and not
  professionally certified.
