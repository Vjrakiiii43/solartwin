import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const TOKEN = 'solartwin_token'
export const getToken = () => localStorage.getItem(TOKEN)
export const setToken = (t) => (t ? localStorage.setItem(TOKEN, t) : localStorage.removeItem(TOKEN))

export async function api(path, { method = 'GET', body, raw } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let payload = body
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  let res
  try {
    res = await fetch(`/api${path}`, { method, headers, body: payload })
  } catch {
    throw new Error('Cannot reach the SolarTwin server. Is the backend running on port 5000?')
  }
  if (res.status === 401 && token) {
    setToken(null)
    window.location.assign('/login')
  }
  if (raw && res.ok) return res
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}

/** GET on mount (and on reload()). */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true }))
    return api(path)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((e) => setState({ data: null, error: e.message, loading: false }))
  }, [path])
  useEffect(() => { load() }, [load])
  return { ...state, reload: load }
}

/** POST whenever `body` changes (debounced) so results update instantly as inputs change. */
export function useLive(path, body, enabled = true) {
  const [state, setState] = useState({ data: null, error: null })
  const key = JSON.stringify(body)
  useEffect(() => {
    if (!enabled) return
    const t = setTimeout(() => {
      api(path, { method: 'POST', body: JSON.parse(key) })
        .then((data) => setState({ data, error: null }))
        .catch((e) => setState((s) => ({ ...s, error: e.message })))
    }, 200)
    return () => clearTimeout(t)
  }, [path, key, enabled])
  return state
}

export async function downloadBlob(res, fallbackName) {
  const blob = await res.blob()
  if (!blob.size || !(res.headers.get('Content-Type') || '').includes('pdf')) throw new Error('The server did not return a PDF. Please try again.')
  const name = res.headers.get('Content-Disposition')?.match(/filename="?([^";]+)"?/)?.[1] || fallbackName
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
  // the link must be in the document (Firefox) and the URL must outlive the click (Safari/Edge cancel otherwise)
  const a = Object.assign(document.createElement('a'), { href: url, download: name, rel: 'noopener' })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(!getToken())
  useEffect(() => {
    if (!getToken()) return
    api('/auth/me').then((d) => setUser(d.user)).catch(() => setToken(null)).finally(() => setReady(true))
  }, [])
  const signIn = (token, u) => { setToken(token); setUser(u) }
  const signOut = () => { setToken(null); setUser(null) }
  return <AuthCtx.Provider value={{ user, setUser, ready, signIn, signOut }}>{children}</AuthCtx.Provider>
}
