import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, useAuth } from '../api'
import { Card, ErrorText, Field, PageHeader } from '../components/ui'

export default function Settings() {
  const { user, setUser, signOut } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ full_name: user.full_name, location: user.location || '', current_password: '', new_password: '' })
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const save = async (e) => {
    e.preventDefault()
    setMsg(''); setErr('')
    if (f.new_password && f.new_password.length < 8) return setErr('New password must be at least 8 characters')
    try {
      const d = await api('/auth/me', { method: 'PUT', body: f })
      setUser(d.user)
      setF({ ...f, current_password: '', new_password: '' })
      setMsg('Settings saved.')
    } catch (e) { setErr(e.message) }
  }

  const reset = async () => {
    if (!window.confirm('Delete your household, roof, scenarios, monitor history and reports? Your account stays. This cannot be undone.')) return
    try {
      await api('/auth/me/data', { method: 'DELETE' })
      setUser({ ...user, onboarded: false })
      nav('/onboarding')
    } catch (e) { setErr(e.message) }
  }

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-4xl gap-6">
        <Card title="Account">
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
            <Field label="Full name"><input className="input" value={f.full_name} onChange={set('full_name')} /></Field>
            <Field label="Location"><input className="input" value={f.location} onChange={set('location')} /></Field>
            <Field label="Email"><input className="input bg-cream" value={user.email} disabled /></Field>
            <div />
            <Field label="Current password" hint="Only needed to change password"><input className="input" type="password" value={f.current_password} onChange={set('current_password')} /></Field>
            <Field label="New password"><input className="input" type="password" value={f.new_password} onChange={set('new_password')} /></Field>
            <div className="flex items-center gap-3 sm:col-span-2">
              <button className="btn-primary">Save settings</button>
              {msg && <span className="text-sm text-brand">{msg}</span>}
            </div>
            <div className="sm:col-span-2"><ErrorText>{err}</ErrorText></div>
          </form>
        </Card>
        <Card title="Data">
          <p className="text-sm text-muted">Start over with a fresh household assessment. Your login remains active.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="btn border border-red-200 bg-red-50 text-red-700 hover:bg-red-100" onClick={reset}>Reset my solar data</button>
            <button className="btn-ghost" onClick={() => { signOut(); nav('/login') }}>Log out</button>
          </div>
        </Card>
      </div>
    </>
  )
}
