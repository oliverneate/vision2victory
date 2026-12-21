import { useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { DataProvider, TabBar, useData } from './components'
import { api } from './lib/api'
import Today from './pages/Today'
import Workout from './pages/Workout'
import Program from './pages/Program'
import { Lift, Progress } from './pages/Progress'
import { History, SessionView } from './pages/History'
import Settings from './pages/Settings'
import { IronHistory, IronHours, IronPlan, IronToday } from './pages/Iron'

// The Ironman program swaps in its own Today, Program and History screens.
const useIron = () => useData().profile.program === 'ironman'
function Home() { return useIron() ? <IronToday /> : <Today /> }
function Plan() { return useIron() ? <IronPlan /> : <Program /> }
function Log() { return useIron() ? <IronHistory /> : <History /> }
function Numbers() { return <Progress top={useIron() ? <IronHours /> : undefined} /> }

function Login() {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('')
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false)
  const go = async (fn: 'signIn' | 'signUp') => { setBusy(true); setErr(await api[fn](email, pw)); setBusy(false) }
  return <main className="page" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 18vh)' }}>
    <div className="wordmark" style={{ fontSize: 30 }}>VISION<b>2</b>VICTORY</div>
    <p className="muted" style={{ margin: 0 }}>Sign in to your training log.</p>
    <form className="card card-pad stack" onSubmit={e => { e.preventDefault(); go('signIn') }}>
      <label className="f">Email<input className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
      <label className="f">Password<input className="input" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} required minLength={6} /></label>
      {err && <div className="small" style={{ color: 'var(--warn)' }}>{err}</div>}
      <button className="btn primary block" disabled={busy}>Sign in</button>
      <button type="button" className="btn block" disabled={busy || !email || pw.length < 6} onClick={() => go('signUp')}>Create account</button>
    </form>
  </main>
}

export default function App() {
  const [authed, setAuthed] = useState<boolean | null>(null)
  useEffect(() => {
    api.userEmail().then(e => setAuthed(a => (a === true ? true : !!e))).catch(() => setAuthed(a => a ?? false))
    // Only an actual sign-out (or Supabase rejecting the saved sign-in) shows the sign-in screen again.
    return api.onAuth((event, signedIn) => {
      if (event === 'SIGNED_OUT') setAuthed(false)
      else if (signedIn) setAuthed(true)
    })
  }, [])
  if (authed === null) return <main className="page"><div className="wordmark">VISION<b>2</b>VICTORY</div><p className="muted">Loading…</p><p className="muted small">Stuck here? <button className="btn ghost small" onClick={() => { try { Object.keys(localStorage).filter(k => k.startsWith('sb-')).forEach(k => localStorage.removeItem(k)) } catch { /* blocked */ } location.reload() }}>Reset sign-in</button></p></main>
  if (!authed) return <Login />
  return <BrowserRouter><DataProvider>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/workout/:week/:key" element={<Workout />} />
      <Route path="/program" element={<Plan />} />
      <Route path="/progress" element={<Numbers />} />
      <Route path="/lift/:name" element={<Lift />} />
      <Route path="/history" element={<Log />} />
      <Route path="/session/:id" element={<SessionView />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="*" element={<Home />} />
    </Routes>
    <TabBar />
  </DataProvider></BrowserRouter>
}
