import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, RotateCcw, Save, Trash2 } from 'lucide-react'
import { api, useApi, useLive } from '../api'
import { useHousehold } from '../components/Layout'
import { Badge, Card, CHART, ErrorText, inr, NoProfile, Notice, num, NumberInput, PageHeader, Select, Slider, yrs } from '../components/ui'

const FIELDS = ['capacity_kw', 'tariff', 'weather', 'installation_cost', 'battery_enabled', 'battery_kwh', 'battery_cost']
const COLORS = { A: CHART.forest, B: CHART.brand }

function defaults(hh) {
  const perKw = hh.installation_cost / hh.preferred_kw
  const b = Math.max(hh.preferred_kw - 1, 1)
  return {
    A: { capacity_kw: hh.preferred_kw, tariff: hh.tariff, weather: 'sunny', installation_cost: hh.installation_cost, battery_enabled: false, battery_kwh: 5, battery_cost: 90000 },
    B: { capacity_kw: b, tariff: hh.tariff, weather: 'sunny', installation_cost: Math.round(perKw * b), battery_enabled: false, battery_kwh: 5, battery_cost: 90000 },
  }
}

function ScenarioPanel({ id, s, set, onSave }) {
  const [name, setName] = useState('')
  const u = (k) => (v) => set({ ...s, [k]: v })
  return (
    <Card title={<span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[id] }} />Scenario {id}</span>}>
      <div className="space-y-4">
        <Slider label="Solar capacity" value={s.capacity_kw} onChange={u('capacity_kw')} min={0.5} max={15} step={0.5} format={(v) => `${v} kW`} />
        <Slider label="Electricity tariff" value={s.tariff} onChange={u('tariff')} min={2} max={15} step={0.5} format={(v) => `₹${v}/unit`} />
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Weather</span><Select value={s.weather} onChange={u('weather')} options={['sunny', 'cloudy', 'rainy']} /></label>
          <label><span className="label">Installation cost (₹)</span><NumberInput value={s.installation_cost} onChange={u('installation_cost')} min={0} /></label>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={s.battery_enabled} onChange={(e) => u('battery_enabled')(e.target.checked)} className="accent-[#059669]" /> Include battery</label>
        {s.battery_enabled && (
          <div className="grid grid-cols-2 gap-3">
            <label><span className="label">Battery (kWh)</span><NumberInput value={s.battery_kwh} onChange={u('battery_kwh')} min={0.5} /></label>
            <label><span className="label">Battery cost (₹)</span><NumberInput value={s.battery_cost} onChange={u('battery_cost')} min={0} /></label>
          </div>
        )}
        <div className="flex gap-2 border-t border-line pt-4">
          <input className="input" placeholder={`Name, e.g. "${s.capacity_kw} kW ${s.weather}"`} value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn-ghost shrink-0" onClick={() => onSave(name || `${s.capacity_kw} kW · ${s.weather}${s.battery_enabled ? ' · battery' : ''}`, s).then(() => setName(''))}><Save size={15} />Save</button>
        </div>
      </div>
    </Card>
  )
}

const SIZES = [2, 3, 5]

function SizeSweep({ hh, base }) {
  const perKw = hh.installation_cost / hh.preferred_kw
  const scen = SIZES.flatMap((kw) => [false, true].map((b) => ({
    capacity_kw: kw, tariff: base.tariff, weather: base.weather, installation_cost: Math.round(perKw * kw),
    battery_enabled: b, battery_kwh: base.battery_kwh || 5, battery_cost: base.battery_cost || 90000,
  })))
  const { data, error } = useLive('/solar/simulate', { scenarios: scen })
  const rows = data?.results ?? []
  const chart = SIZES.map((kw) => {
    const [n, b] = rows.filter((r) => r.inputs.capacity_kw === kw).map((r) => r.results)
    return { kw: `${kw} kW`, gen: n?.generation.monthly_kwh, none: n?.annual_savings, batt: b?.annual_savings, pbNone: n?.payback_years, pbBatt: b?.payback_years }
  })
  return (
    <Card className="mt-6" title="2 kW vs 3 kW vs 5 kW, with and without battery"
      subtitle={`Same engine, your household. Cost scaled at ${inr(perKw)}/kW · tariff ₹${base.tariff} · ${base.weather} · battery ${base.battery_kwh || 5} kWh for ${inr(base.battery_cost || 90000)} (from Scenario A)`}>
      <ErrorText>{error}</ErrorText>
      {!rows.length ? <p className="text-sm text-muted">Calculating…</p> : (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted"><th className="pb-2">System</th><th>kWh/month</th><th>Savings/yr</th><th>Cost</th><th>Payback</th><th>Backup</th></tr></thead>
              <tbody>
                {rows.map(({ inputs: i, results: r }) => (
                  <tr key={`${i.capacity_kw}${i.battery_enabled}`} className="border-t border-line">
                    <td className="py-2 font-medium">{i.capacity_kw} kW {i.battery_enabled ? <Badge>battery</Badge> : <span className="text-xs text-muted">no battery</span>}</td>
                    <td>{num(r.generation.monthly_kwh)}</td><td>{inr(r.annual_savings)}</td><td>{inr(r.total_cost)}</td>
                    <td>{yrs(r.payback_years)}</td><td>{r.backup_hours ? `~${r.backup_hours} h` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={chart}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="kw" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
              <Tooltip formatter={(v, n, p) => [inr(v), `${n} · payback ${yrs(n === 'No battery' ? p.payload.pbNone : p.payload.pbBatt)}`]} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="none" name="No battery" fill={CHART.sand} radius={[4, 4, 0, 0]} />
              <Bar dataKey="batt" name="With battery" fill={CHART.forest} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}

export default function Simulator() {
  const { household: hh } = useHousehold()
  const [sc, setSc] = useState(() => hh && defaults(hh))
  const valid = sc && ['A', 'B'].every((k) => sc[k].installation_cost !== '' && sc[k].battery_kwh !== '' && sc[k].battery_cost !== '')
  const { data, error } = useLive('/solar/simulate', { scenarios: sc ? [sc.A, sc.B] : [] }, !!hh && valid)
  const saved = useApi('/scenarios')
  const [msg, setMsg] = useState('')
  if (!hh) return <NoProfile />

  const [ra, rb] = data?.results.map((x) => x.results) ?? []
  const save = (name, inputs) => api('/scenarios', { method: 'POST', body: { name, inputs } })
    .then(() => { setMsg(`Saved "${name}".`); saved.reload() }).catch((e) => setMsg(e.message))
  const load = (slot, row) => setSc({ ...sc, [slot]: Object.fromEntries(FIELDS.map((k) => [k, row.inputs[k]])) })
  const remove = (id) => api(`/scenarios/${id}`, { method: 'DELETE' }).then(saved.reload)

  const metrics = ra && [
    ['Monthly generation', `${num(ra.generation.monthly_kwh)} kWh`, `${num(rb.generation.monthly_kwh)} kWh`, rb.generation.monthly_kwh - ra.generation.monthly_kwh, ' kWh'],
    ['Monthly savings', inr(ra.monthly_savings), inr(rb.monthly_savings), rb.monthly_savings - ra.monthly_savings, '₹'],
    ['Annual savings', inr(ra.annual_savings), inr(rb.annual_savings), rb.annual_savings - ra.annual_savings, '₹'],
    ['Total investment', inr(ra.total_cost), inr(rb.total_cost), rb.total_cost - ra.total_cost, '₹'],
    ['Payback period', yrs(ra.payback_years), yrs(rb.payback_years), (rb.payback_years ?? 0) - (ra.payback_years ?? 0), ' yrs'],
    ['Battery backup', ra.backup_hours ? `~${ra.backup_hours} h` : 'None', rb.backup_hours ? `~${rb.backup_hours} h` : 'None', rb.backup_hours - ra.backup_hours, ' h'],
  ]
  const fmtDiff = (d, unit) => {
    if (!d) return 'same'
    const v = unit === '₹' ? inr(Math.abs(d)) : `${num(Math.abs(d), 1)}${unit}`
    return `${d > 0 ? '+' : '−'}${v}`
  }
  const cash = ra && Array.from({ length: 16 }, (_, y) => ({ year: y, A: Math.round(ra.annual_savings * y - ra.total_cost), B: Math.round(rb.annual_savings * y - rb.total_cost) }))

  const exportCsv = () => {
    const lines = [['Metric', 'Scenario A', 'Scenario B'], ...FIELDS.map((k) => [k, sc.A[k], sc.B[k]]),
      ...metrics.map(([l, a, b]) => [l, a, b])].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
    const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'solartwin_comparison.csv' })
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <>
      <PageHeader title="What-If Simulator" subtitle="Change any input — results update instantly from the same engine used everywhere else."
        actions={<>
          <button className="btn-ghost" onClick={() => { setSc(defaults(hh)); setMsg('') }}><RotateCcw size={15} />Reset simulation</button>
          <button className="btn-primary" onClick={exportCsv} disabled={!metrics}><Download size={15} />Export comparison</button>
        </>} />
      {msg && <p className="mb-4 text-sm text-brand">{msg}</p>}
      <ErrorText>{error}</ErrorText>
      <div className="grid gap-6 xl:grid-cols-[1fr_1.25fr_1fr]">
        <ScenarioPanel id="A" s={sc.A} set={(s) => setSc({ ...sc, A: s })} onSave={save} />
        <div className="space-y-6 xl:order-none">
          <Card title="A vs B" subtitle="Difference shown as B relative to A">
            {metrics ? (
              <div className="divide-y divide-line">
                {metrics.map(([l, a, b, d, unit]) => (
                  <div key={l} className="grid grid-cols-[1.2fr_1fr_1fr_0.9fr] items-center gap-2 py-2.5 text-sm">
                    <span className="text-xs text-muted">{l}</span><span className="font-semibold text-forest">{a}</span><span className="font-semibold text-brand">{b}</span>
                    <span className="text-right text-xs text-muted">{fmtDiff(d, unit)}</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-muted">Calculating…</p>}
          </Card>
          {ra && (
            <Card title="Cumulative net position" subtitle="Annual savings × years − investment (no degradation or tariff escalation)">
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={cash}>
                  <CartesianGrid stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="year" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={56} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                  <Tooltip formatter={(v) => inr(v)} labelFormatter={(y) => `Year ${y}`} />
                  <ReferenceLine y={0} stroke="#999" strokeDasharray="3 3" />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line dataKey="A" name="Scenario A" stroke={COLORS.A} strokeWidth={2} dot={false} />
                  <Line dataKey="B" name="Scenario B" stroke={COLORS.B} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}
          {ra && (
            <Card title="Generation & savings">
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={[{ n: 'kWh / month', A: ra.generation.monthly_kwh, B: rb.generation.monthly_kwh }, { n: '₹ saved / month', A: ra.monthly_savings, B: rb.monthly_savings }]}>
                  <XAxis dataKey="n" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip />
                  <Bar dataKey="A" fill={COLORS.A} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="B" fill={COLORS.B} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          )}
        </div>
        <ScenarioPanel id="B" s={sc.B} set={(s) => setSc({ ...sc, B: s })} onSave={save} />
      </div>

      {valid && <SizeSweep hh={hh} base={sc.A} />}

      <Card className="mt-6" title="Saved scenarios" subtitle="Load any two into A and B to compare them.">
        {!saved.data?.scenarios.length ? <p className="text-sm text-muted">Nothing saved yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted"><th className="pb-2">Name</th><th>Setup</th><th>kWh/month</th><th>Savings/month</th><th>Payback</th><th></th></tr></thead>
              <tbody>
                {saved.data.scenarios.map((s) => (
                  <tr key={s.id} className="border-t border-line">
                    <td className="py-2 font-medium">{s.name}</td>
                    <td className="text-xs text-muted">{s.inputs.capacity_kw} kW · {s.inputs.weather} · ₹{s.inputs.tariff} {s.inputs.battery_enabled && <Badge>battery</Badge>}</td>
                    <td>{num(s.results.generation.monthly_kwh)}</td><td>{inr(s.results.monthly_savings)}</td><td>{yrs(s.results.payback_years)}</td>
                    <td className="whitespace-nowrap text-right">
                      <button className="text-xs font-semibold text-forest hover:underline" onClick={() => load('A', s)}>Load A</button>
                      <button className="ml-3 text-xs font-semibold text-brand hover:underline" onClick={() => load('B', s)}>Load B</button>
                      <button className="ml-3 align-middle text-muted hover:text-red-600" onClick={() => remove(s.id)} aria-label="Delete scenario"><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <div className="mt-6"><Notice>Simulations use your household's consumption, daytime share, sun hours and performance ratio. Results are preliminary estimates, not quotations.</Notice></div>
    </>
  )
}
