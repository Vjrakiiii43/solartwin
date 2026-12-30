import { Link } from 'react-router-dom'
import { AlertTriangle, Info } from 'lucide-react'

export const inr = (n) => (n == null ? '—' : '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }))
export const num = (n, d = 0) => (n == null ? '—' : Number(n).toLocaleString('en-IN', { maximumFractionDigits: d }))
export const yrs = (n) => (n == null ? 'Not recovered' : `${n} yrs`)

export const CHART = { forest: '#14432a', brand: '#059669', lime: '#b5e36b', sand: '#d8cfb8', grid: '#ece8dd', warn: '#d97706' }

export function Logo({ light = false, size = 32 }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src="/logo.svg" width={size} height={size} alt="" />
      <span className={`font-display text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-forest'}`}>
        Solar<span className="text-brand">Twin</span>
      </span>
    </span>
  )
}

export function PageHeader({ title, subtitle, badge, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-ink md:text-[28px]">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ title, subtitle, children, className = '', action }) {
  return (
    <section className={`card p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && <h3 className="text-[15px] font-bold text-ink">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Stat({ label, value, hint, icon: Icon, accent }) {
  return (
    <div className={`card p-4 ${accent ? 'bg-forest text-white border-forest' : ''}`}>
      <div className={`flex items-center justify-between text-xs font-medium ${accent ? 'text-lime' : 'text-muted'}`}>
        {label}
        {Icon && <Icon size={16} className={accent ? 'text-lime' : 'text-brand'} />}
      </div>
      <div className="mt-2 font-display text-2xl font-bold">{value}</div>
      {hint && <div className={`mt-0.5 text-xs ${accent ? 'text-white/70' : 'text-muted'}`}>{hint}</div>}
    </div>
  )
}

export function Field({ label, hint, error, children }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-red-600">{error}</span>
        : hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </label>
  )
}

export function NumberInput({ value, onChange, step = 'any', min, max, ...rest }) {
  return (
    <input type="number" className="input" value={value ?? ''} step={step} min={min} max={max}
      onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} {...rest} />
  )
}

export function Slider({ label, value, onChange, min, max, step = 1, format = (v) => v }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span className="font-medium text-muted">{label}</span><span className="font-semibold text-ink">{format(value)}</span></div>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  )
}

export function Select({ value, onChange, options }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option>
        : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  )
}

export function Badge({ children, tone = 'green' }) {
  const tones = {
    green: 'bg-lime-soft text-forest', amber: 'bg-amber-100 text-amber-800', red: 'bg-red-100 text-red-700',
    grey: 'bg-stone-100 text-stone-600', dark: 'bg-forest text-lime', blue: 'bg-sky-100 text-sky-800',
  }
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${tones[tone]}`}>{children}</span>
}

export function Notice({ children, tone = 'info' }) {
  const warn = tone === 'warn'
  const Icon = warn ? AlertTriangle : Info
  return (
    <div className={`flex gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed ${warn ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-line bg-cream text-muted'}`}>
      <Icon size={15} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}

export function ErrorText({ children }) {
  return children ? <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{children}</div> : null
}

export function Loading() {
  return <div className="py-16 text-center text-sm text-muted">Loading…</div>
}

export function NoProfile() {
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <h2 className="text-xl font-bold">Set up your household first</h2>
      <p className="mt-2 text-sm text-muted">SolarTwin uses your consumption, tariff and budget in every module. It takes about a minute.</p>
      <Link to="/onboarding" className="btn-primary mt-5">Start onboarding</Link>
    </div>
  )
}

export function Row({ label, value, strong }) {
  return (
    <div className="flex items-center justify-between border-b border-line/70 py-2 text-sm last:border-0">
      <span className="text-muted">{label}</span>
      <span className={strong ? 'font-bold text-forest' : 'font-medium'}>{value}</span>
    </div>
  )
}
