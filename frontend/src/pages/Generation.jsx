import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, useLive } from '../api'
import { useHousehold } from '../components/Layout'
import { Card, CHART, ErrorText, Field, NoProfile, Notice, num, PageHeader, Select, Slider, Stat } from '../components/ui'

export default function Generation() {
  const { household: hh } = useHousehold()
  const [f, setF] = useState(() => ({ capacity_kw: hh?.preferred_kw ?? 3, peak_sun_hours: hh?.peak_sun_hours ?? 5, performance_ratio: hh?.performance_ratio ?? 0.75, weather: 'sunny' }))
  const { data, error } = useLive('/solar/generation', f, !!hh)
  const [msg, setMsg] = useState('')
  if (!hh) return <NoProfile />
  const set = (k) => (v) => { setF({ ...f, [k]: v }); setMsg('') }
  const r = data?.result

  const save = () => api('/solar/generation', { method: 'POST', body: { ...f, save: true } })
    .then(() => setMsg('Result saved to your history.')).catch((e) => setMsg(e.message))

  return (
    <>
      <PageHeader title="Solar Generation" subtitle="Monthly generation = capacity × peak sun hours × performance ratio × 30 × weather factor." />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card title="Inputs">
          <div className="space-y-5">
            <Slider label="System capacity" value={f.capacity_kw} onChange={set('capacity_kw')} min={0.5} max={15} step={0.5} format={(v) => `${v} kW`} />
            <Slider label="Peak sun hours" value={f.peak_sun_hours} onChange={set('peak_sun_hours')} min={2} max={8} step={0.1} format={(v) => `${v} h`} />
            <Slider label="Performance ratio" value={f.performance_ratio} onChange={set('performance_ratio')} min={0.5} max={0.95} step={0.01} />
            <Field label="Weather condition"><Select value={f.weather} onChange={set('weather')} options={[{ value: 'sunny', label: 'Sunny (×1.00)' }, { value: 'cloudy', label: 'Cloudy (×0.65)' }, { value: 'rainy', label: 'Rainy (×0.40)' }]} /></Field>
            <button className="btn-primary w-full" onClick={save} disabled={!r}>Save result</button>
            {msg && <p className="text-xs text-brand">{msg}</p>}
          </div>
        </Card>
        <div className="space-y-6">
          <ErrorText>{error}</ErrorText>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat accent label="Monthly generation" value={r ? `${num(r.monthly_kwh)} kWh` : '—'} hint={`${f.weather}, factor ${r?.weather_factor ?? ''}`} />
            <Stat label="Daily generation" value={r ? `${r.daily_kwh} kWh` : '—'} />
            <Stat label="Annual estimate" value={r ? `${num(r.annual_kwh)} kWh` : '—'} hint="Same condition all year" />
          </div>
          <Card title="Weather comparison" subtitle="Monthly kWh for the same system under each condition">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data?.comparison.map((c) => ({ name: c.weather, monthly: c.monthly_kwh, daily: c.daily_kwh })) ?? []}>
                <CartesianGrid stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={40} />
                <Tooltip formatter={(v, n) => [`${v} kWh`, n === 'monthly' ? 'Monthly' : 'Daily']} />
                <Bar dataKey="monthly" radius={[6, 6, 0, 0]}>
                  {(data?.comparison ?? []).map((c) => <Cell key={c.weather} fill={c.weather === f.weather ? CHART.forest : CHART.lime} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-2 grid grid-cols-3 text-center text-xs text-muted">
              {data?.comparison.map((c) => <div key={c.weather}><b className="text-ink">{c.daily_kwh}</b> kWh/day</div>)}
            </div>
          </Card>
          <Notice>These are simplified estimates, not guaranteed generation values. Real output depends on orientation, tilt, temperature, shading, soiling and equipment. Weather factors are illustrative.</Notice>
        </div>
      </div>
    </>
  )
}
