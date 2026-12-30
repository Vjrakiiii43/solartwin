import { useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { useLive } from '../api'
import { useHousehold } from '../components/Layout'
import { Card, CHART, ErrorText, Field, inr, NoProfile, Notice, num, NumberInput, PageHeader, Row, Stat, yrs } from '../components/ui'

export default function Savings() {
  const { household: hh } = useHousehold()
  const [f, setF] = useState(() => hh && ({
    monthly_usage: hh.monthly_kwh, solar_generation: '', // blank = engine estimate for your preferred system
    tariff: hh.tariff, export_rate: hh.export_rate, installation_cost: hh.installation_cost, daytime_pct: hh.daytime_pct,
  }))
  const valid = f && Object.entries(f).every(([k, v]) => k === 'solar_generation' || v !== '')
  const { data, error } = useLive('/solar/savings', f, !!hh && valid)
  if (!hh) return <NoProfile />
  const set = (k) => (v) => setF({ ...f, [k]: v })
  const r = data?.result
  const pie = r ? [{ name: 'Self-consumed', v: r.self_consumed_kwh, c: CHART.forest }, { name: 'Exported', v: r.exported_kwh, c: CHART.lime }] : []

  return (
    <>
      <PageHeader title="Savings Calculator" subtitle="Self-consumed solar saves at your tariff; surplus exported to the grid earns the export rate." />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card title="Inputs" subtitle="Pre-filled from your household and generation estimate">
          <div className="grid gap-4">
            <Field label="Monthly consumption (kWh)"><NumberInput value={f.monthly_usage} onChange={set('monthly_usage')} /></Field>
            <Field label="Solar generation (kWh/month)" hint={`Leave blank to use the estimate for your ${hh.preferred_kw} kW system (sunny)`}>
              <NumberInput value={f.solar_generation} onChange={set('solar_generation')} placeholder={data ? `${data.inputs.solar_generation} (auto)` : ''} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tariff (₹/unit)"><NumberInput value={f.tariff} onChange={set('tariff')} step={0.1} /></Field>
              <Field label="Export rate (₹/unit)"><NumberInput value={f.export_rate} onChange={set('export_rate')} step={0.1} /></Field>
            </div>
            <Field label="Installation cost (₹)"><NumberInput value={f.installation_cost} onChange={set('installation_cost')} /></Field>
            <Field label="Daytime usage (%)"><NumberInput value={f.daytime_pct} onChange={set('daytime_pct')} min={0} max={100} /></Field>
            {!valid && <p className="text-xs text-red-600">Fill in every field.</p>}
          </div>
        </Card>
        <div className="space-y-6">
          <ErrorText>{error}</ErrorText>
          {r && (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Stat accent label="Monthly savings" value={inr(r.monthly_savings)} />
                <Stat label="Annual savings" value={inr(r.annual_savings)} />
                <Stat label="Investment" value={inr(r.installation_cost)} />
                <Stat label="Simple payback" value={yrs(r.payback_years)} />
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <Card title="Where your solar goes">
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={pie} dataKey="v" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                        {pie.map((p) => <Cell key={p.name} fill={p.c} />)}
                      </Pie>
                      <Tooltip formatter={(v) => `${v} kWh`} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex justify-center gap-5 text-xs">
                    {pie.map((p) => <span key={p.name} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.c }} />{p.name} {num(p.v)} kWh</span>)}
                  </div>
                </Card>
                <Card title="Breakdown">
                  <Row label="Original estimated bill (energy)" value={inr(r.original_cost)} />
                  <Row label="Estimated daytime consumption" value={`${num(r.daytime_consumption)} kWh`} />
                  <Row label="Solar self-consumed" value={`${num(r.self_consumed_kwh)} kWh × ₹${f.tariff}`} />
                  <Row label="Exported to grid" value={`${num(r.exported_kwh)} kWh × ₹${f.export_rate}`} />
                  <Row label="Still bought from grid" value={`${num(r.grid_import_kwh)} kWh`} />
                  <Row label="Monthly savings" value={inr(r.monthly_savings)} strong />
                </Card>
                <Card title="Installation cost breakdown" subtitle="Illustrative split of a typical residential quote, not a quotation">
                  {data.cost_breakdown.map((c) => (
                    <div key={c.item} className="py-1.5">
                      <div className="flex justify-between text-sm"><span className="text-muted">{c.item}</span><span className="font-medium">{inr(c.amount)}</span></div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cream"><div className="h-full bg-forest" style={{ width: `${c.share_pct}%` }} /></div>
                    </div>
                  ))}
                </Card>
                <Card title="Government subsidy (indicative)" subtitle={data.subsidy.scheme}>
                  <Row label={`Subsidy for ${hh.preferred_kw} kW`} value={inr(data.subsidy.amount)} />
                  <Row label="Net cost after subsidy" value={inr(data.subsidy.net_cost)} strong />
                  <Row label="Payback after subsidy" value={yrs(data.subsidy.net_payback_years)} />
                  <p className="mt-2 text-[11px] text-muted">{data.subsidy.rule}</p>
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-muted">{data.subsidy.eligibility.map((e) => <li key={e}>{e}</li>)}</ul>
                </Card>
              </div>
            </>
          )}
          <Notice>Simplified financial model. Not every generated unit becomes a direct saving: exports are valued at the export rate. Fixed charges, taxes, slab tariffs and net-metering rules are not included. Confirm your actual tariff with your utility.</Notice>
        </div>
      </div>
    </>
  )
}
