import { useNavigate } from 'react-router-dom'
import { useAuth } from '../api'
import HouseholdForm, { DEMO_PROFILE } from '../components/HouseholdForm'
import { Logo, Notice } from '../components/ui'

export default function Onboarding() {
  const { user, setUser } = useAuth()
  const nav = useNavigate()
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white px-5 py-4 md:px-8"><Logo /></header>
      <div className="mx-auto max-w-4xl px-5 py-10">
        <p className="text-sm font-semibold text-brand">Step 1 of 1</p>
        <h1 className="mt-1 text-3xl font-bold text-forest">Tell us about your home, {user?.full_name?.split(' ')[0]}</h1>
        <p className="mt-2 text-muted">You'll enter this once — every module reuses it. Values are pre-filled with a typical demo household; replace them with your own.</p>
        <div className="mt-4"><Notice>Find consumption and tariff on your latest electricity bill. You can edit everything later under My Household.</Notice></div>
        <div className="card mt-6 p-6">
          <HouseholdForm initial={{ ...DEMO_PROFILE, location: user?.location || '' }} exists={false} submitLabel="Save and open dashboard"
            onSaved={() => { setUser({ ...user, onboarded: true }); nav('/dashboard') }} />
        </div>
      </div>
    </div>
  )
}
