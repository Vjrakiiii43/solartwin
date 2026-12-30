import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, IndianRupee, Sun, Zap } from 'lucide-react'
import { useApi } from '../api'
import { Badge, Card, CHART, ErrorText, inr, Loading, NoProfile, num, PageHeader, Row, Stat, yrs } from '../components/ui'

const suitTone = { High: 'green', Moderate: 'amber', Low: 'red' }

export default function Dashboard() {
  const { data, error, loading } = useApi('/dashboard')
  if (loading) return <Loading />
  if (error) return <ErrorText>{error}</ErrorText>
  if (!data.household) return <NoProfile />
  const { user, household: hh, generation: gen, savings: sv, battery: bt, recommendation: rec, roof, score, subsidy: sub, shadow } = data

  const battData = [
    { name: 'Upfront cost', none: bt.without_battery.initial_cost, batt: bt.with_battery.initial_cost },
    { name: 'Annual savings', none: bt.without_battery.annual_savings, batt: bt.with_battery.annual_savings },
  ]

  return (
    <>
      <PageHeader title={`Welcome back, ${user.full_name.split(' ')[0]}`}
        subtitle={`${hh.household_name} · ${hh.location} · ${num(hh.monthly_kwh)} kWh/month at ₹${hh.tariff}/unit. All figures are preliminary estimates.`}
        actions={<><Link to="/simulator" className="btn-ghost">Run a simulation</Link><Link to="/reports" className="btn-primary">Download report</Link></>} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat accent label="Solar capacity" value={`${gen.capacity_kw} kW`} hint="Your preferred system" icon={Zap} />
        <Stat label="Est. monthly generation" value={`${num(gen.monthly_kwh)} kWh`} hint={`${gen.daily_kwh} kWh/day · ${num(gen.annual_kwh)} kWh/yr, sunny`} icon={Sun} />
        <Stat label="Monthly savings" value={inr(sv.monthly_savings)} hint={`${inr(sv.annual_savings)} per year`} icon={IndianRupee} />
        <Stat label="Payback period" value={yrs(sv.payback_years)} hint={`on ${inr(sv.installation_cost)} · ${yrs(sub.net_payback_years)} after subsidy`} icon={CalendarClock} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Monthly solar generation" subtitle="Your system with an illustrative seasonal profile (not measured data)">
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={data.monthly_chart}>
              <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={CHART.brand} stopOpacity={0.25} /><stop offset="100%" stopColor={CHART.brand} stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={40} />
              <Tooltip formatter={(v) => `${v} kWh`} />
              <Area dataKey="kwh" name="Generation" stroke={CHART.forest} strokeWidth={2} fill="url(#g)" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Recommended configuration" subtitle={rec.disclaimer}>
          <div className="font-display text-3xl font-bold text-forest">{rec.capacity_kw} kW</div>
          <p className="mt-2 text-sm text-ink">{rec.headline}</p>
          <ul className="mt-3 space-y-1.5 text-xs text-muted">
            {rec.reasons.slice(0, 3).map((r) => <li key={r} className="flex gap-2"><CheckCircle2 size={14} className="mt-0.5 shrink-0 text-brand" />{r}</li>)}
          </ul>
          <div className="mt-3 text-[11px] text-amber-700">{rec.warnings[0]}</div>
        </Card>

        <Card title="Weather comparison" subtitle="Monthly kWh by condition">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={data.weather.map((w) => ({ name: w.weather, kwh: w.monthly_kwh }))}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={36} />
              <Tooltip formatter={(v) => `${v} kWh`} />
              <Bar dataKey="kwh" fill={CHART.brand} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Battery vs no battery" subtitle={`${bt.with_battery.usable_battery_kwh} kWh usable · default 5 kWh battery`} action={<Link to="/battery" className="text-xs font-semibold text-brand">Adjust</Link>}>
          <ResponsiveContainer width="100%" height={170}>
            <BarChart data={battData}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip formatter={(v) => inr(v)} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="none" name="No battery" fill={CHART.sand} radius={[4, 4, 0, 0]} />
              <Bar dataKey="batt" name="With battery" fill={CHART.forest} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <p className="mt-2 text-xs text-muted">{bt.recommendation}</p>
        </Card>

        <Card title="Performance alerts" subtitle="From the simulated health monitor" action={<Badge tone="grey">Simulated</Badge>}>
          {data.alerts.length === 0 ? <p className="text-sm text-muted">No open alerts.</p> : (
            <ul className="space-y-2.5">
              {data.alerts.map((a) => (
                <li key={a.id} className="flex gap-2.5 text-sm">
                  <AlertTriangle size={15} className={`mt-0.5 shrink-0 ${a.severity === 'high' ? 'text-red-600' : 'text-amber-600'}`} />
                  <div><div className="font-medium">{a.title}</div><div className="text-xs text-muted">{a.day}</div></div>
                </li>
              ))}
            </ul>
          )}
          <Link to="/health" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand">{data.open_alerts} open · View monitor <ArrowRight size={12} /></Link>
        </Card>

        <Card title="Roof suitability" action={roof && <Badge tone={suitTone[roof.suitability]}>{roof.suitability}</Badge>}>
          {roof ? (
            <>
              <Row label="Roof area" value={`${num(roof.length_m * roof.width_m, 1)} m²`} />
              <Row label="Usable area" value={`${roof.usable_area} m²`} strong />
              <Row label="Supports approx." value={`${roof.estimated_kw} kW`} />
              <Row label="Shading" value={roof.shading} />
              {shadow && <Row label="Shadow risk" value={<Badge tone={{ Low: 'green', Moderate: 'amber', High: 'red' }[shadow.level]}>{shadow.level}</Badge>} />}
            </>
          ) : (
            <p className="text-sm text-muted">No roof measured yet. <Link to="/roof" className="font-semibold text-brand">Measure your roof</Link> so recommendations can check space.</p>
          )}
        </Card>

        <Card title="Solar suitability score" subtitle={score.note} action={<Badge tone={suitTone[score.rating]}>{score.rating}</Badge>}>
          <div className="font-display text-4xl font-bold text-forest">{score.score}<span className="text-lg text-muted">/100</span></div>
          <div className="mt-3 space-y-2">
            {score.parts.map((p) => (
              <div key={p.factor}>
                <div className="flex justify-between text-xs"><span className="text-muted">{p.factor}</span><span className="font-semibold">{p.points}/{p.max}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream"><div className="h-full bg-brand" style={{ width: `${(p.points / p.max) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Cost & subsidy" subtitle="Indicative; confirm with an installer and the official portal" action={<Link to="/savings" className="text-xs font-semibold text-brand">Details</Link>}>
          <Row label="Installation cost" value={inr(hh.installation_cost)} />
          <Row label="Indicative central subsidy" value={`− ${inr(sub.amount)}`} />
          <Row label="Net cost" value={inr(sub.net_cost)} strong />
          <Row label="Payback after subsidy" value={yrs(sub.net_payback_years)} />
          <p className="mt-2 text-[11px] text-muted">{sub.rule}</p>
        </Card>

        <Card className="lg:col-span-2" title="Recent simulations" action={<Link to="/simulator" className="text-xs font-semibold text-brand">Open simulator</Link>}>
          {data.scenarios.length === 0 ? <p className="text-sm text-muted">No saved scenarios yet. Save one from the What-If Simulator.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-muted"><th className="pb-2">Scenario</th><th>kW</th><th>Weather</th><th>Battery</th><th>kWh/month</th><th>Savings/month</th><th>Payback</th></tr></thead>
                <tbody>
                  {data.scenarios.map((s) => (
                    <tr key={s.id} className="border-t border-line">
                      <td className="py-2 font-medium">{s.name}</td><td>{s.inputs.capacity_kw}</td><td className="capitalize">{s.inputs.weather}</td>
                      <td>{s.inputs.battery_enabled ? `${s.inputs.battery_kwh} kWh` : '—'}</td>
                      <td>{num(s.results.generation.monthly_kwh)}</td><td>{inr(s.results.monthly_savings)}</td><td>{yrs(s.results.payback_years)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  )
}
