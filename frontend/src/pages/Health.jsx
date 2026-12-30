import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { api, useApi } from '../api'
import { Badge, Card, CHART, ErrorText, Loading, NoProfile, Notice, num, PageHeader, Stat } from '../components/ui'

export default function Health() {
  const { data, error, loading, reload } = useApi('/solar/health')
  const [filter, setFilter] = useState('open')
  const [range, setRange] = useState(30)
  if (loading && !data) return <Loading />
  if (error) return error.includes('Household') ? <NoProfile /> : <ErrorText>{error}</ErrorText>

  const toggle = (id) => api(`/solar/health/alerts/${id}/resolve`, { method: 'POST', body: { toggle: true } }).then(reload)
  const alerts = data.alerts.filter((a) => (filter === 'all' ? true : filter === 'open' ? !a.resolved : a.resolved))
  const daily = data.daily.slice(-range).map((d) => ({ ...d, label: d.day.slice(5) }))
  const s = data.summary

  return (
    <>
      <PageHeader title="Solar Health Monitor" badge={<Badge tone="amber">Simulated data</Badge>}
        subtitle="Prototype readings generated from your expected output with simulated weather and dust. No inverter is connected." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Expected (last 30 days)" value={`${num(s.expected_kwh)} kWh`} />
        <Stat label="Actual (simulated)" value={`${num(s.actual_kwh)} kWh`} />
        <Stat accent label="Performance" value={`${s.performance_pct}%`} hint={s.performance_pct < 80 ? 'Below expected' : 'Within normal range'} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Daily performance"
          action={<div className="flex gap-1 text-xs">{[14, 30, 60].map((r) => <button key={r} onClick={() => setRange(r)} className={`rounded-md px-2 py-1 ${range === r ? 'bg-forest text-white' : 'text-muted hover:bg-cream'}`}>{r}d</button>)}</div>}>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={daily}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={36} />
              <Tooltip formatter={(v) => `${v} kWh`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line dataKey="expected" name="Expected" stroke={CHART.sand} strokeWidth={2} strokeDasharray="5 4" dot={false} />
              <Line dataKey="actual" name="Actual (simulated)" stroke={CHART.forest} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Monthly history">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data.monthly}>
              <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip formatter={(v) => `${v} kWh`} />
              <Bar dataKey="expected" name="Expected" fill={CHART.sand} radius={[4, 4, 0, 0]} />
              <Bar dataKey="actual" name="Actual" fill={CHART.brand} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <Card className="mt-6" title="Alerts" subtitle="Raised when simulated generation falls below 70% of expected"
        action={<div className="flex gap-1 text-xs">{['open', 'resolved', 'all'].map((f) => <button key={f} onClick={() => setFilter(f)} className={`rounded-md px-2.5 py-1 capitalize ${filter === f ? 'bg-forest text-white' : 'text-muted hover:bg-cream'}`}>{f}</button>)}</div>}>
        {alerts.length === 0 ? <p className="text-sm text-muted">No {filter === 'all' ? '' : filter} alerts.</p> : (
          <ul className="divide-y divide-line">
            {alerts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start gap-3 py-3">
                {a.resolved ? <CheckCircle2 size={18} className="mt-0.5 text-brand" /> : <AlertTriangle size={18} className={`mt-0.5 ${a.severity === 'high' ? 'text-red-600' : 'text-amber-600'}`} />}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{a.title} <span className="ml-2 text-xs font-normal text-muted">{a.day}</span></div>
                  <p className="mt-0.5 text-xs text-muted">{a.message}</p>
                </div>
                <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => toggle(a.id)}>{a.resolved ? 'Reopen' : 'Mark resolved'}</button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <div className="mt-6"><Notice>All readings on this page are simulated for demonstration. Connecting a real inverter or smart meter would replace them with measured data.</Notice></div>
    </>
  )
}
