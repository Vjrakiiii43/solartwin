import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BatteryCharging, Lightbulb } from 'lucide-react'
import { api, useLive } from '../api'
import { useHousehold } from '../components/Layout'
import { Card, CHART, ErrorText, Field, inr, NoProfile, Notice, NumberInput, PageHeader, Select, Slider, yrs } from '../components/ui'

export default function Battery() {
  const { household: hh } = useHousehold()
  const [f, setF] = useState({ battery_kwh: 5, round_trip_eff: 0.9, evening_pct: 35, battery_cost: 90000, configuration: 'hybrid' })
  const { data, error } = useLive('/solar/battery', { ...f, battery_cost: f.battery_cost || 0 }, !!hh)
  const [msg, setMsg] = useState('')
  if (!hh) return <NoProfile />
  const set = (k) => (v) => { setF({ ...f, [k]: v }); setMsg('') }
  const r = data?.result
  const A = r?.without_battery, B = r?.with_battery

  const chart = r ? [
    { name: 'Upfront cost', a: A.initial_cost, b: B.initial_cost },
    { name: 'Annual savings', a: A.annual_savings, b: B.annual_savings },
  ] : []

  const rows = r ? [
    ['Initial installation cost', inr(A.initial_cost), inr(B.initial_cost)],
    ['Estimated monthly savings', inr(A.monthly_savings), inr(B.monthly_savings)],
    ['Estimated payback', yrs(A.payback_years), yrs(B.payback_years)],
    ['Energy exported / month', `${A.exported_kwh} kWh`, `${B.exported_kwh} kWh`],
    ['Solar shifted to evening', '—', `${B.battery_shifted_kwh} kWh/month`],
    ['Simulated backup', 'None', `~${B.backup_hours} h at average load`],
    ['Battery capacity', '—', `${f.battery_kwh} kWh (${B.usable_battery_kwh} kWh usable after depth of discharge and losses)`],
    ['Battery efficiency', '—', `${Math.round(f.round_trip_eff * 100)}% round-trip`],
    ['Additional investment', '—', inr(r.additional_investment)],
  ] : []

  const save = () => api('/solar/battery', { method: 'POST', body: { ...f, save: true } })
    .then(() => setMsg('Comparison saved.')).catch((e) => setMsg(e.message))

  return (
    <>
      <PageHeader title="Battery Advisor" subtitle={`Solar only vs solar + battery for your ${hh.preferred_kw} kW system.`} />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card title="Battery inputs">
          <div className="space-y-5">
            <Slider label="Battery capacity" value={f.battery_kwh} onChange={set('battery_kwh')} min={1} max={20} step={0.5} format={(v) => `${v} kWh`} />
            <Slider label="Round-trip efficiency" value={f.round_trip_eff} onChange={set('round_trip_eff')} min={0.7} max={0.98} step={0.01} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Evening consumption share" value={f.evening_pct} onChange={set('evening_pct')} min={0} max={80} format={(v) => `${v}%`} />
            <Field label="Battery cost (₹)"><NumberInput value={f.battery_cost} onChange={set('battery_cost')} min={0} /></Field>
            <Field label="Installation configuration" hint="Retrofit adds an illustrative ₹15,000 for a battery inverter">
              <Select value={f.configuration} onChange={set('configuration')} options={[{ value: 'hybrid', label: 'Hybrid inverter, installed with solar' }, { value: 'retrofit', label: 'Retrofit to existing on-grid system' }]} />
            </Field>
            <button className="btn-primary w-full" onClick={save} disabled={!r}>Save comparison</button>
            {msg && <p className="text-xs text-brand">{msg}</p>}
          </div>
        </Card>
        <div className="space-y-6">
          <ErrorText>{error}</ErrorText>
          {r && (
            <>
              <div className={`card flex gap-3 p-5 ${r.recommendation.includes('looks financially reasonable') ? 'border-brand bg-lime-soft/60' : ''}`}>
                <Lightbulb className="mt-0.5 shrink-0 text-brand" />
                <div>
                  <div className="font-bold text-forest">{r.recommendation}</div>
                  <div className="mt-1 text-xs text-muted">
                    Extra savings {inr(r.additional_annual_savings)}/year for {inr(r.additional_investment)} more.
                    {r.battery_payback_years ? ` The battery alone pays back in about ${r.battery_payback_years} years.` : ' The battery alone does not pay back under these assumptions.'}
                    {' '}SolarTwin only calls a battery financially reasonable when it pays back within 8 years, well inside a typical ~10-year battery life.
                  </div>
                </div>
              </div>
              <div className="grid gap-6 xl:grid-cols-2">
                <Card title="Side-by-side">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-xs text-muted"><th className="pb-2"></th><th>Solar only</th><th className="text-forest"><span className="inline-flex items-center gap-1"><BatteryCharging size={14} />With battery</span></th></tr></thead>
                    <tbody>{rows.map(([l, a, b]) => <tr key={l} className="border-t border-line"><td className="py-2 text-muted">{l}</td><td>{a}</td><td className="font-medium">{b}</td></tr>)}</tbody>
                  </table>
                </Card>
                <Card title="Cost vs savings">
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={chart}>
                      <CartesianGrid stroke={CHART.grid} vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={60} tickFormatter={(v) => `₹${v / 1000}k`} />
                      <Tooltip formatter={(v) => inr(v)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="a" name="Solar only" fill={CHART.sand} radius={[6, 6, 0, 0]} />
                      <Bar dataKey="b" name="With battery" fill={CHART.forest} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Card>
              </div>
            </>
          )}
          <Notice tone="warn">{r?.note ?? 'Backup figures are simulated.'} Whether backup is possible at all depends on your electrical installation and must be confirmed by an installer.</Notice>
        </div>
      </div>
    </>
  )
}
