import { createContext, useContext, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Home, Ruler, Sun, CloudSun, Wallet, BatteryCharging, FlaskConical, Activity, Users,
  FileText, Settings, LogOut, Menu, X,
} from 'lucide-react'
import { useApi, useAuth } from '../api'
import { Logo, Loading } from './ui'

const NAV = [
  ['/dashboard', 'Overview', LayoutDashboard],
  ['/household', 'My Household', Home],
  ['/roof', 'Roof Intelligence', Ruler],
  ['/generation', 'Solar Generation', Sun],
  ['/weather', 'Weather Analysis', CloudSun],
  ['/savings', 'Savings Calculator', Wallet],
  ['/battery', 'Battery Advisor', BatteryCharging],
  ['/simulator', 'What-If Simulator', FlaskConical],
  ['/health', 'Health Monitor', Activity],
  ['/community', 'Community Insights', Users],
  ['/reports', 'Reports', FileText],
  ['/settings', 'Settings', Settings],
]

const HouseholdCtx = createContext(null)
/** { household, reload } — the saved profile every module reads its defaults from. */
export const useHousehold = () => useContext(HouseholdCtx)

export default function Layout() {
  const { user, signOut } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const hh = useApi('/household')

  const sidebar = (
    <aside className="flex h-full w-64 flex-col bg-forest text-white">
      <div className="flex items-center justify-between px-5 py-5">
        <Logo light />
        <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {NAV.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition ${isActive ? 'bg-white/12 text-lime' : 'text-white/75 hover:bg-white/6 hover:text-white'}`}>
            <Icon size={17} strokeWidth={1.8} /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-4">
        <div className="truncate text-sm font-semibold">{user?.full_name}</div>
        <div className="truncate text-xs text-white/60">{user?.email}</div>
        <button className="mt-3 flex items-center gap-2 text-xs text-white/70 hover:text-white"
          onClick={() => { signOut(); nav('/login') }}>
          <LogOut size={14} /> Log out
        </button>
      </div>
    </aside>
  )

  return (
    <HouseholdCtx.Provider value={{ household: hh.data?.household ?? null, reload: hh.reload }}>
      <div className="flex min-h-screen">
        <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">{sidebar}</div>
        {open && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            {sidebar}
            <div className="flex-1 bg-black/40" onClick={() => setOpen(false)} />
          </div>
        )}
        <div className="min-w-0 flex-1 lg:pl-64">
          <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-cream/90 px-4 py-3 backdrop-blur lg:hidden">
            <button onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
            <Logo size={26} />
          </header>
          <main className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8">
            {hh.loading && !hh.data ? <Loading /> : <Outlet />}
          </main>
        </div>
      </div>
    </HouseholdCtx.Provider>
  )
}
