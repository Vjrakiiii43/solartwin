import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import {
  ArrowRight, Ruler, Sun, CloudSun, Wallet, BatteryCharging, FlaskConical, Activity, Users, FileText, Lightbulb,
  ShieldCheck, Database, Cpu, Server,
} from 'lucide-react'
import { api, useAuth } from '../api'
import { Logo } from '../components/ui'
import RooftopVisual from '../components/RooftopVisual'

const FEATURES = [
  [Ruler, 'Roof intelligence', 'Measure usable area manually or run a photo through OpenCV edge and contour analysis.'],
  [Sun, 'Generation estimate', 'Capacity × sun hours × performance ratio, adjusted for weather. Transparent formula.'],
  [CloudSun, 'Weather scenarios', 'See how sunny, cloudy and rainy months change output, with live data when configured.'],
  [Wallet, 'Savings & payback', 'Separates self-consumed from exported energy, so savings are not overstated.'],
  [BatteryCharging, 'Battery advisor', 'Compares with and without storage, and tells you when a battery is not worth it.'],
  [FlaskConical, 'What-If simulator', 'Run two configurations side by side and save the ones worth discussing.'],
  [Activity, 'Health monitor', 'Simulated expected-vs-actual tracking with alerts for under-performance.'],
  [Users, 'Community insights', 'Compare your plan against anonymous sample households.'],
  [Lightbulb, 'Recommendations', 'Rule-based sizing that weighs roof, budget and consumption, with its reasons.'],
  [FileText, 'Assessment report', 'A clean PDF of your numbers, assumptions and limitations to share with installers.'],
]

export async function demoLogin(signIn, nav) {
  const d = await api('/auth/login', { method: 'POST', body: { email: 'demo@solartwin.app', password: 'Demo@1234' } })
  signIn(d.token, d.user)
  nav('/dashboard')
}

export default function Landing() {
  const { user, signIn } = useAuth()
  const nav = useNavigate()
  const [err, setErr] = useState('')
  const explore = () => (user ? nav('/dashboard') : demoLogin(signIn, nav).catch((e) => setErr(e.message)))

  return (
    <div className="bg-cream">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-8">
        <Logo />
        <nav className="hidden gap-8 text-sm font-medium text-muted md:flex">
          <a href="#features" className="hover:text-ink">Features</a>
          <a href="#how" className="hover:text-ink">How it works</a>
          <a href="#tech" className="hover:text-ink">Technology</a>
        </nav>
        <div className="flex gap-2">
          <Link to="/login" className="btn-ghost">Log in</Link>
          <Link to="/register" className="btn-primary hidden sm:inline-flex">Get started</Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-8 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-14">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-forest">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" /> Rooftop solar digital twin for homeowners
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] text-forest md:text-[56px]">
            Make Your Rooftop Solar-Ready Before You Invest.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            Understand your roof, estimate your solar generation, compare savings, and discover the right solar configuration with SolarTwin.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn-primary px-5 py-3 text-[15px]">Get Started <ArrowRight size={16} /></Link>
            <button onClick={explore} className="btn-ghost px-5 py-3 text-[15px]">Explore Dashboard</button>
          </div>
          {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
          <p className="mt-4 text-xs text-muted">Explore opens a demo household (300 kWh/month, 3 kW, Chennai). No sign-up needed.</p>
        </div>

        <div className="relative">
          <div className="aspect-[680/560] overflow-hidden rounded-3xl border border-line shadow-xl">
            <RooftopVisual />
          </div>
          <div className="card absolute -bottom-6 left-4 w-64 p-4 shadow-lg md:-left-8">
            <div className="text-xs font-medium text-muted">Demo household · 3 kW</div>
            <div className="mt-1 font-display text-2xl font-bold text-forest">338 kWh<span className="text-sm font-medium text-muted"> /month</span></div>
            <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[11px]">
              {[['Sunny', 100], ['Cloudy', 65], ['Rainy', 40]].map(([w, h]) => (
                <div key={w}><div className="mx-auto flex h-12 w-full items-end rounded bg-cream"><div className="w-full rounded bg-brand" style={{ height: `${h}%` }} /></div><div className="mt-1 text-muted">{w}</div></div>
              ))}
            </div>
          </div>
          <div className="card absolute -top-4 right-4 hidden p-3 shadow-lg sm:block md:-right-6">
            <div className="text-[11px] text-muted">Est. payback</div>
            <div className="font-display text-lg font-bold">9.3 years</div>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-14 md:grid-cols-3 md:px-8">
          <div className="md:col-span-1">
            <h2 className="text-2xl font-bold text-forest">One model of your home, used everywhere.</h2>
          </div>
          <p className="text-muted md:col-span-2">
            Enter your household once. SolarTwin turns it into a working twin of your roof, consumption and tariff, then
            every module — generation, savings, battery, simulations and the final report — runs on the same calculation
            engine. Numbers are preliminary planning estimates, and the app says so wherever it matters.
          </p>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-5 py-20 md:px-8">
        <h2 className="text-3xl font-bold text-forest">Everything you need before calling an installer</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {FEATURES.map(([Icon, t, d]) => (
            <div key={t} className="card p-5">
              <Icon size={20} className="text-brand" strokeWidth={1.8} />
              <h3 className="mt-3 text-sm font-bold">{t}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="bg-forest py-20 text-white">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <h2 className="text-3xl font-bold">How it works</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-4">
            {[['Describe your home', 'Consumption, bill, tariff, daytime usage and budget.'],
              ['Measure the roof', 'Dimensions and obstacles, or an approximate photo analysis.'],
              ['Simulate options', 'Compare capacities, weather, tariffs and battery choices.'],
              ['Take the report', 'Download a PDF with your numbers and assumptions.']].map(([t, d], i) => (
              <div key={t} className="border-t border-white/20 pt-5">
                <div className="font-display text-sm font-bold text-lime">0{i + 1}</div>
                <h3 className="mt-2 text-lg font-bold">{t}</h3>
                <p className="mt-1 text-sm text-white/70">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-20 md:grid-cols-2 md:px-8">
        <div>
          <h2 className="text-3xl font-bold text-forest">Honest numbers, clearly labelled</h2>
          <p className="mt-4 text-muted">Solar sales pitches tend to assume every unit becomes a rupee saved. SolarTwin doesn't.</p>
        </div>
        <ul className="space-y-4 text-sm">
          {['Exported energy is valued at the export rate, not your tariff.',
            'Batteries are recommended only when evening use or payback justifies them.',
            'Photo analysis is labelled approximate and always asks for real dimensions.',
            'Simulated monitoring and sample community data are marked as such, everywhere.'].map((b) => (
            <li key={b} className="flex gap-3"><ShieldCheck size={18} className="shrink-0 text-brand" />{b}</li>
          ))}
        </ul>
      </section>

      <section id="tech" className="border-t border-line bg-white">
        <div className="mx-auto max-w-7xl px-5 py-16 md:px-8">
          <h2 className="text-2xl font-bold text-forest">Technology</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[[Cpu, 'React + Vite', 'Tailwind CSS, Recharts, React Router'], [Server, 'Python Flask API', 'JWT auth, REST, ReportLab PDF'],
              [Database, 'MySQL', 'SQLite fallback for local demos'], [Ruler, 'OpenCV + Pillow', 'Edge & contour roof analysis']].map(([I, t, d]) => (
              <div key={t} className="rounded-xl border border-line p-4"><I size={18} className="text-brand" /><div className="mt-2 text-sm font-bold">{t}</div><div className="text-xs text-muted">{d}</div></div>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-ink py-10 text-white/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 text-xs md:px-8">
          <Logo light size={26} />
          <p>Preliminary planning tool. Always obtain a professional site survey before installing solar.</p>
          <p>© {new Date().getFullYear()} SolarTwin prototype</p>
        </div>
      </footer>
    </div>
  )
}
