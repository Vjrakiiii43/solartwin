import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Cloud, CloudRain, RefreshCw, Sun, Thermometer } from 'lucide-react'
import { useApi } from '../api'
import { useHousehold } from '../components/Layout'
import { Badge, Card, CHART, ErrorText, Loading, NoProfile, Notice, num, PageHeader, Row } from '../components/ui'

const ICON = { sunny: Sun, cloudy: Cloud, rainy: CloudRain }
const EXPLAIN = {
  sunny: 'Clear skies let panels approach their rated output during peak hours.',
  cloudy: 'Clouds scatter sunlight; panels still generate from diffuse light, but noticeably less.',
  rainy: 'Thick cloud and rain cut irradiance sharply; output can fall to well under half.',
}

const STATUS = {
  connected: { dot: 'bg-emerald-500', ring: 'border-emerald-200', text: 'text-forest', title: 'LIVE WEATHER DATA – CONNECTED', label: 'Connected' },
  updating: { dot: 'bg-amber-400 animate-pulse', ring: 'border-amber-200', text: 'text-amber-800', title: 'UPDATING WEATHER DATA…', label: 'Updating' },
  disconnected: { dot: 'bg-red-500', ring: 'border-red-200', text: 'text-red-700', title: 'WEATHER API – DISCONNECTED', label: 'Disconnected' },
}
const SOURCE = { live: 'Live (Open-Meteo)', cached: 'Live (Open-Meteo), cached reading', sample: 'Sample Data – Not Live' }
const fmtTime = (iso) => iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'

function ApiStatus({ state, data, error, onRefresh }) {
  const s = STATUS[state]
  const api = data?.api
  const src = data?.current?.source
  return (
    <div className={`card w-full max-w-sm border ${s.ring} p-4`} role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <div className={`flex items-center gap-2 text-[11px] font-bold tracking-wide ${s.text}`}>
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.dot}`} />{s.title}
        </div>
        <button className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-line px-2 py-1 text-xs font-semibold text-forest hover:bg-cream disabled:opacity-50"
          onClick={onRefresh} disabled={state === 'updating'}>
          <RefreshCw size={12} className={state === 'updating' ? 'animate-spin' : ''} />Refresh Weather
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted">API provider</dt><dd className="font-medium">Open-Meteo</dd>
        <dt className="text-muted">Connection status</dt><dd className={`font-semibold ${s.text}`}>{s.label}</dd>
        <dt className="text-muted">Selected location</dt><dd className="font-medium">{data?.current?.location ?? '—'}</dd>
        <dt className="text-muted">Last updated</dt><dd className="font-medium">{fmtTime(api?.last_success)}</dd>
        <dt className="text-muted">Data source</dt><dd className={`font-medium ${src === 'sample' ? 'text-red-700' : ''}`}>{SOURCE[src] ?? '—'}</dd>
      </dl>
      {state === 'disconnected' && (
        <p className="mt-2 text-[11px] text-red-700">{error ? `Backend unreachable: ${error}` : `Open-Meteo request failed${api?.error ? ` (${api.error})` : ''}.`}</p>
      )}
    </div>
  )
}

export default function Weather() {
  const { household: hh } = useHousehold()
  const [query, setQuery] = useState(hh?.location ?? '')
  const [force, setForce] = useState(0)
  const { data, error, loading } = useApi(`/weather?location=${encodeURIComponent(query)}${force ? `&refresh=${force}` : ''}`)
  if (!hh) return <NoProfile />
  const cur = data?.current
  const forecast = data?.forecast ?? []
  const CurIcon = (cur && ICON[cur.condition]) || Sun
  const SRC = { live: ['green', 'Live data'], cached: ['blue', 'Cached live data'], sample: ['red', 'Sample Data – Not Live'] }
  const [tone, label] = SRC[cur?.source] ?? SRC.sample
  const ageMin = cur?.fetched_at ? Math.max(0, Math.round((Date.now() - Date.parse(cur.fetched_at)) / 60000)) : null
  // only "connected" when the backend confirms a successful Open-Meteo response
  const state = loading ? 'updating' : error || data?.api?.status !== 'connected' ? 'disconnected' : 'connected'

  return (
    <>
      <PageHeader title="Weather Analysis" subtitle={`How weather changes generation for your ${hh.preferred_kw} kW system.`}
        badge={cur && <Badge tone={tone}>{label}</Badge>}
        actions={<ApiStatus state={state} data={data} error={error} onRefresh={() => setForce((n) => n + 1)} />} />
      <Card className="mb-6">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-56 flex-1"><span className="label">District (Tamil Nadu)</span>
            <select className="input" value={data?.current.location ?? ''} onChange={(e) => setQuery(e.target.value)}>
              {(data?.districts ?? []).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
        </div>
        {cur?.observed_at && <p className="mt-2 text-xs text-muted">
          Open-Meteo · observed {cur.observed_at.replace('T', ' ')} IST
          {cur.source === 'cached' && ` · served from cache, fetched ${ageMin} min ago`}
        </p>}
      </Card>
      {loading && !data ? <Loading /> : error ? <ErrorText>{error}</ErrorText> : (
        <div className="space-y-6">
          {cur.source === 'sample' && <Notice tone="warn"><b>Sample Data – Not Live.</b> {cur.description}. The readings below are illustrative values for {cur.location}, not live weather. Check the internet connection and press Refresh Weather.</Notice>}
          {cur.source === 'cached' && ageMin > 15 && <Notice tone="warn">The live weather service did not respond, so the last successful reading from {ageMin} minutes ago is shown.</Notice>}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card title={`Current conditions · ${cur.location}`}>
              <div className="flex items-center gap-4">
                <CurIcon size={44} className="text-brand" strokeWidth={1.5} />
                <div><div className="font-display text-3xl font-bold capitalize">{cur.condition}</div><div className="text-sm text-muted">{cur.description}</div></div>
              </div>
              <div className="mt-4">
                <Row label={<span className="flex items-center gap-1.5"><Thermometer size={14} />Temperature</span>} value={`${num(cur.temperature_c, 1)} °C`} />
                <Row label="Cloud coverage" value={`${cur.cloud_pct}%`} />
                {cur.humidity != null && <Row label="Humidity" value={`${cur.humidity}%`} />}
                {cur.wind_kmh != null && <Row label="Wind" value={`${cur.wind_kmh} km/h`} />}
                {forecast[0] && <Row label="Solar radiation today" value={`${forecast[0].peak_sun_hours} kWh/m² (= peak sun hours)`} />}
                {forecast[0] && <Row label="Rainfall today" value={`${forecast[0].rain_mm} mm`} />}
                <Row label="Expected today" value={`${data.expected_today.daily_kwh} kWh`} strong />
              </div>
            </Card>
            <Card className="lg:col-span-2" title="Generation by scenario" subtitle="Monthly kWh if the whole month had this weather">
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={data.comparison.map((c) => ({ name: c.weather, kwh: c.monthly_kwh }))} layout="vertical">
                  <CartesianGrid stroke={CHART.grid} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={60} />
                  <Tooltip formatter={(v) => `${v} kWh`} />
                  <Bar dataKey="kwh" fill={CHART.brand} radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>
          {forecast.length > 0 && (
            <Card title="7-day live generation forecast" subtitle={`Your ${hh.preferred_kw} kW system, using forecast solar radiation (peak sun hours) for ${cur.location}`}>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={forecast.map((f) => ({ ...f, label: new Date(f.day).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }) }))}>
                  <CartesianGrid stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={36} />
                  <Tooltip formatter={(v) => `${v} kWh`} labelFormatter={(l, p) => `${l} · ${p?.[0]?.payload.description ?? ''} · ${p?.[0]?.payload.peak_sun_hours ?? ''} sun-h · ${p?.[0]?.payload.rain_mm ?? 0} mm rain`} />
                  <Bar dataKey="expected_kwh" name="Expected" fill={CHART.forest} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-2 grid grid-cols-7 text-center text-[11px] text-muted">
                {forecast.map((f) => <div key={f.day} className="capitalize">{f.description}<br />{f.temp_max}° · {f.rain_mm} mm</div>)}
              </div>
              <p className="mt-3 text-xs text-muted">Forecast output = capacity × daily solar radiation × performance ratio {hh.performance_ratio}. Radiation already reflects cloud and rain, so no extra weather factor is applied. Temperature losses are assumed to be inside the performance ratio.</p>
            </Card>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            {data.comparison.map((c) => {
              const I = ICON[c.weather]
              const active = c.weather === cur.condition
              return (
                <div key={c.weather} className={`card p-5 ${active ? 'ring-2 ring-brand' : ''}`}>
                  <div className="flex items-center justify-between"><I className="text-brand" /><span className="text-xs text-muted">factor ×{c.weather_factor}</span></div>
                  <h3 className="mt-3 text-lg font-bold capitalize">{c.weather}{active && <span className="ml-2 text-xs font-medium text-brand">current</span>}</h3>
                  <div className="mt-1 font-display text-2xl font-bold text-forest">{num(c.monthly_kwh)} <span className="text-sm font-medium text-muted">kWh/month</span></div>
                  <div className="text-xs text-muted">{c.daily_kwh} kWh/day · {Math.round(c.weather_factor * 100)}% of sunny output</div>
                  <p className="mt-3 text-xs leading-relaxed text-muted">{EXPLAIN[c.weather]}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </>
  )
}
