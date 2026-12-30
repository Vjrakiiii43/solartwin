import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './index.css'
import { AuthProvider, useAuth } from './api'
import Layout from './components/Layout'
import { Loading } from './components/ui'
import Landing from './pages/Landing'
import { Login, Register } from './pages/Auth'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Household from './pages/Household'
import Roof from './pages/Roof'
import Generation from './pages/Generation'
import Weather from './pages/Weather'
import Savings from './pages/Savings'
import Battery from './pages/Battery'
import Simulator from './pages/Simulator'
import Health from './pages/Health'
import Community from './pages/Community'
import Reports from './pages/Reports'
import Settings from './pages/Settings'

function Protected({ children }) {
  const { user, ready } = useAuth()
  const loc = useLocation()
  if (!ready) return <Loading />
  return user ? children : <Navigate to="/login" replace state={{ from: loc.pathname }} />
}

const pages = [
  ['dashboard', Dashboard], ['household', Household], ['roof', Roof], ['generation', Generation],
  ['weather', Weather], ['savings', Savings], ['battery', Battery], ['simulator', Simulator],
  ['health', Health], ['community', Community], ['reports', Reports], ['settings', Settings],
]

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/onboarding" element={<Protected><Onboarding /></Protected>} />
          <Route element={<Protected><Layout /></Protected>}>
            {pages.map(([p, C]) => <Route key={p} path={`/${p}`} element={<C />} />)}
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>,
)
