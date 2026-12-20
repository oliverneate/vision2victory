import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, useData } from '../components'
import { api, type Profile } from '../lib/api'
import { sessionsFor } from '../lib/program'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const GROUPS: { key: string; label: string; week: number }[] = [
  { key: 'four', label: 'Four-day weeks', week: 11 }, { key: 'xmas', label: 'Christmas weeks', week: 9 }, { key: 'peak', label: 'Tournament week', week: 22 },
]

export default function Settings() {
  const { profile, setProfile } = useData()
  const [p, setP] = useState<Profile>(profile)
  const [email, setEmail] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => setP(profile), [profile])
  useEffect(() => { api.userEmail().then(setEmail) }, [])

  const dayOf = (group: string, key: string) => (p.day_map[group] ?? []).indexOf(key)
  const setDay = (group: string, key: string, day: number) => {
    const arr = [...(p.day_map[group] ?? Array(7).fill(null))].map(k => (k === key ? null : k))
    if (day >= 0) arr[day] = key
    setP({ ...p, day_map: { ...p.day_map, [group]: arr } })
  }
  const save = async () => { await setProfile(p); setSaved(true); window.setTimeout(() => setSaved(false), 2000) }

  return <main className="page">
    <Link to="/" className="btn ghost" style={{ alignSelf: 'flex-start', paddingLeft: 0 }}><Icon name="back" /> Today</Link>
    <header><h1>Settings</h1></header>

    <section className="card card-pad stack">
      <label className="f">Your name<input className="input" value={p.name} onChange={e => setP({ ...p, name: e.target.value })} /></label>
      <label className="f">Program start (a Monday)<input className="input" type="date" value={p.program_start} onChange={e => setP({ ...p, program_start: e.target.value })} /></label>
      <div className="row" style={{ gap: 10 }}>
        <label className="f grow">Barbell (kg)<input className="input" type="number" inputMode="decimal" value={p.bar_kg} onChange={e => setP({ ...p, bar_kg: Number(e.target.value) })} /></label>
        <label className="f grow">Trap bar (kg)<input className="input" type="number" inputMode="decimal" value={p.trap_bar_kg} onChange={e => setP({ ...p, trap_bar_kg: Number(e.target.value) })} /></label>
      </div>
      <label className="row between" style={{ fontWeight: 700 }}>
        <span>Footy preseason running<br /><span className="muted small" style={{ fontWeight: 400 }}>Drops a set from main lifts in Foundation and Strength</span></span>
        <input type="checkbox" checked={p.preseason} onChange={e => setP({ ...p, preseason: e.target.checked })} style={{ width: 24, height: 24, accentColor: 'var(--accent)' }} />
      </label>
    </section>

    <section className="section"><h2>Training days</h2>
      <div className="card list">{GROUPS.map(g => <div key={g.key} className="stack" style={{ gap: 8 }}>
        <div style={{ fontWeight: 800 }}>{g.label}</div>
        {sessionsFor(g.week).map(s => <label key={s.key} className="row between small"><span>{s.name}</span>
          <select className="input" style={{ width: 120 }} value={dayOf(g.key, s.key)} onChange={e => setDay(g.key, s.key, Number(e.target.value))}>
            <option value={-1}>No set day</option>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>)}
      </div>)}</div>
    </section>

    <button className="btn primary block" onClick={save}>{saved ? 'Saved' : 'Save settings'}</button>

    <section className="section"><h2>Account</h2>
      <div className="card card-pad stack">
        {api.mode === 'device'
          ? <p className="small" style={{ margin: 0 }}>Saving to <b>this phone only</b> until your Supabase project is connected.</p>
          : <><p className="small" style={{ margin: 0 }}>Signed in as <b>{email}</b>. Your data is saved to your account.</p>
            <button className="btn" onClick={() => api.signOut()}>Sign out</button></>}
      </div>
    </section>
  </main>
}
