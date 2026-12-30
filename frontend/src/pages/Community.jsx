import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useApi } from '../api'
import { Badge, Card, CHART, ErrorText, inr, Loading, NoProfile, Notice, num, PageHeader, Select, Stat } from '../components/ui'

const METRICS = [
  { value: 'monthly_savings', label: 'Monthly savings (₹)' }, { value: 'monthly_generation', label: 'Monthly generation (kWh)' },
  { value: 'capacity_kw', label: 'Solar capacity (kW)' }, { value: 'monthly_consumption', label: 'Monthly consumption (kWh)' },
  { value: 'roof_area', label: 'Roof area (m²)' },
]

export default function Community() {
  const { data, error, loading } = useApi('/community')
  const [metric, setMetric] = useState('monthly_savings')
  if (loading) return <Loading />
  if (error) return error.includes('Household') ? <NoProfile /> : <ErrorText>{error}</ErrorText>
  const all = [...data.households, data.you].filter((h) => h[metric] != null).sort((a, b) => a[metric] - b[metric])
  const { you, average: avg } = data

  return (
    <>
      <PageHeader title="Community Insights" badge={<Badge tone="amber">Sample data</Badge>}
        subtitle="How your estimated configuration compares with 8 fictional demonstration households. Their figures come from the same SolarTwin engine (5 sun hours, PR 0.75, ₹7 tariff, ₹3 export, 50% daytime use, ₹60,000/kW), not from real homes." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat accent label="Your monthly savings" value={inr(you.monthly_savings)} hint={`Sample avg ${inr(avg.monthly_savings)}`} />
        <Stat label="Savings rank" value={`Top ${100 - data.savings_percentile}%`} hint={`Higher than ${data.savings_percentile}% of samples`} />
        <Stat label="Your generation" value={`${num(you.monthly_generation)} kWh`} hint={`Sample avg ${num(avg.monthly_generation)} kWh`} />
        <Stat label="Your capacity" value={`${you.capacity_kw} kW`} hint={`Sample avg ${avg.capacity_kw} kW`} />
      </div>
      <Card className="mt-6" title="Comparison chart" action={<div className="w-56"><Select value={metric} onChange={setMetric} options={METRICS} /></div>}>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={all}>
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} interval={0} angle={-20} textAnchor="end" height={50} />
            <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={50} />
            <Tooltip />
            <Bar dataKey={metric} name={METRICS.find((m) => m.value === metric).label} radius={[6, 6, 0, 0]}>
              {all.map((h) => <Cell key={h.name} fill={h.you ? CHART.forest : CHART.lime} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        {metric === 'roof_area' && you.roof_area == null && <p className="text-xs text-muted">Measure your roof to appear in this chart.</p>}
      </Card>
      <Card className="mt-6" title="Sample households">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted"><th className="pb-2">Household</th><th>Capacity</th><th>Generation</th><th>Consumption</th><th>Savings / month</th><th>Roof area</th></tr></thead>
            <tbody>
              {[you, ...data.households].map((h) => (
                <tr key={h.name} className={`border-t border-line ${h.you ? 'bg-lime-soft/50 font-semibold' : ''}`}>
                  <td className="py-2">{h.name}</td><td>{h.capacity_kw} kW</td><td>{num(h.monthly_generation)} kWh</td>
                  <td>{num(h.monthly_consumption)} kWh</td><td>{inr(h.monthly_savings)}</td><td>{h.roof_area != null ? `${h.roof_area} m²` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="mt-6"><Notice>SAMPLE DATA: community households are illustrative profiles, not real users. No personal information about other users is shown or stored here.</Notice></div>
    </>
  )
}
