import { useState } from 'react'
import { api } from '../api'
import { ErrorText, Field, NumberInput, Select } from './ui'

export const DEMO_PROFILE = {
  household_name: 'My Household', location: '', monthly_kwh: 300, avg_bill: 2100, tariff: 7, daytime_pct: 50,
  preferred_kw: 3, budget: 200000, grid_type: 'Single-phase', peak_sun_hours: 5, performance_ratio: 0.75,
  export_rate: 3, installation_cost: 180000,
}

const RULES = {
  monthly_kwh: [1, 100000], avg_bill: [0, 1e7], tariff: [0.1, 100], daytime_pct: [0, 100], preferred_kw: [0.5, 100],
  budget: [0, 1e8], peak_sun_hours: [1, 10], performance_ratio: [0.3, 1], export_rate: [0, 100], installation_cost: [0, 1e8],
}

export default function HouseholdForm({ initial, exists, onSaved, submitLabel = 'Save household' }) {
  const [f, setF] = useState(initial)
  const [errors, setErrors] = useState({})
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => { setF((p) => ({ ...p, [k]: v })); setSaved(false) }

  const validate = () => {
    const e = {}
    if (!String(f.household_name).trim()) e.household_name = 'Required'
    if (!String(f.location).trim()) e.location = 'Required'
    for (const [k, [lo, hi]] of Object.entries(RULES)) {
      if (f[k] === '' || f[k] == null || isNaN(f[k])) e[k] = 'Required'
      else if (f[k] < lo || f[k] > hi) e[k] = `Between ${lo} and ${hi}`
    }
    setErrors(e)
    return !Object.keys(e).length
  }

  const submit = async (ev) => {
    ev.preventDefault()
    if (!validate()) return
    setBusy(true); setErr('')
    try {
      const d = await api('/household', { method: exists ? 'PUT' : 'POST', body: f })
      setSaved(true)
      onSaved?.(d.household)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  const n = (k, label, hint, step) => (
    <Field label={label} hint={hint} error={errors[k]}><NumberInput value={f[k]} onChange={set(k)} step={step} /></Field>
  )

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div>
        <h3 className="mb-3 text-sm font-bold text-forest">Household</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Household name" error={errors.household_name}><input className="input" value={f.household_name} onChange={(e) => set('household_name')(e.target.value)} /></Field>
          <Field label="Location" error={errors.location}><input className="input" value={f.location} onChange={(e) => set('location')(e.target.value)} placeholder="City" /></Field>
          <Field label="Grid connection type"><Select value={f.grid_type} onChange={set('grid_type')} options={['Single-phase', 'Three-phase', 'Off-grid']} /></Field>
        </div>
      </div>
      <div>
        <h3 className="mb-3 text-sm font-bold text-forest">Electricity use</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {n('monthly_kwh', 'Monthly consumption (kWh)')}
          {n('avg_bill', 'Average bill (₹)')}
          {n('tariff', 'Tariff (₹ per unit)', null, 0.1)}
          {n('daytime_pct', 'Daytime usage (%)', 'Share used between ~9am and 5pm')}
        </div>
      </div>
      <div>
        <h3 className="mb-3 text-sm font-bold text-forest">Solar plan</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {n('preferred_kw', 'Preferred capacity (kW)', null, 0.5)}
          {n('budget', 'Installation budget (₹)')}
          {n('installation_cost', 'Quoted / assumed cost (₹)', 'Illustrative if no quote yet')}
          {n('export_rate', 'Export rate (₹ per unit)', 'Paid for energy sent to grid', 0.1)}
        </div>
      </div>
      <details className="rounded-xl border border-line bg-cream/60 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-forest">Planning assumptions</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {n('peak_sun_hours', 'Peak sun hours', 'Typical 4–6 in much of India', 0.1)}
          {n('performance_ratio', 'Performance ratio', 'System losses; 0.75 is a common planning value', 0.01)}
        </div>
      </details>
      <ErrorText>{err}</ErrorText>
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {saved && <span className="text-sm font-medium text-brand">Saved. All modules now use these values.</span>}
      </div>
    </form>
  )
}
