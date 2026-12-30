import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api, useAuth } from '../api'
import { ErrorText, Field, Logo } from '../components/ui'
import { demoLogin } from './Landing'

function Shell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-forest p-12 text-white lg:flex">
        <Link to="/"><Logo light /></Link>
        <div>
          <h2 className="max-w-md text-3xl font-bold leading-tight">Plan rooftop solar with numbers you can explain.</h2>
          <p className="mt-4 max-w-md text-white/70">Roof area, generation, savings, battery and payback — all from one household profile.</p>
        </div>
        <p className="text-xs text-white/50">Estimates are preliminary and require a professional site survey.</p>
      </div>
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="lg:hidden"><Logo /></Link>
          <h1 className="mt-6 text-2xl font-bold lg:mt-0">{title}</h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  )
}

export function Login() {
  const { signIn } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [f, setF] = useState({ email: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!f.email || !f.password) return setErr('Enter your email and password')
    setBusy(true); setErr('')
    try {
      const d = await api('/auth/login', { method: 'POST', body: f })
      signIn(d.token, d.user)
      nav(d.user.onboarded ? loc.state?.from || '/dashboard' : '/onboarding')
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <Shell title="Welcome back" subtitle="Log in to your SolarTwin workspace.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email"><input className="input" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password"><input className="input" type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <ErrorText>{err}</ErrorText>
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <button type="button" className="btn-ghost w-full py-2.5" disabled={busy}
          onClick={() => demoLogin(signIn, nav).catch((e) => setErr(e.message))}>Use demo account</button>
        <p className="text-center text-xs text-muted">Demo: demo@solartwin.app / Demo@1234</p>
      </form>
      <p className="mt-6 text-center text-sm text-muted">New to SolarTwin? <Link to="/register" className="font-semibold text-brand">Create an account</Link></p>
    </Shell>
  )
}

export function Register() {
  const { signIn } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ full_name: '', email: '', password: '', confirm_password: '', location: '' })
  const [errors, setErrors] = useState({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const validate = () => {
    const e = {}
    if (!f.full_name.trim()) e.full_name = 'Enter your name'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) e.email = 'Enter a valid email'
    if (f.password.length < 8 || !/\d/.test(f.password) || !/[a-z]/i.test(f.password)) e.password = 'At least 8 characters with letters and numbers'
    if (f.password !== f.confirm_password) e.confirm_password = 'Passwords do not match'
    if (!f.location.trim()) e.location = 'Enter your city'
    setErrors(e)
    return !Object.keys(e).length
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setBusy(true); setErr('')
    try {
      const d = await api('/auth/register', { method: 'POST', body: f })
      signIn(d.token, d.user)
      nav('/onboarding')
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <Shell title="Create your account" subtitle="Start your household's solar assessment.">
      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <Field label="Full name" error={errors.full_name}><input className="input" value={f.full_name} onChange={set('full_name')} /></Field>
        <Field label="Email" error={errors.email}><input className="input" type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Location (city)" error={errors.location}><input className="input" value={f.location} onChange={set('location')} placeholder="e.g. Chennai" /></Field>
        <Field label="Password" error={errors.password}><input className="input" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
        <Field label="Confirm password" error={errors.confirm_password}><input className="input" type="password" autoComplete="new-password" value={f.confirm_password} onChange={set('confirm_password')} /></Field>
        <ErrorText>{err}</ErrorText>
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">Already have an account? <Link to="/login" className="font-semibold text-brand">Log in</Link></p>
    </Shell>
  )
}
