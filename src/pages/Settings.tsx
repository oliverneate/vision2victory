import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, fmtDate, useData } from '../components'
import { exportWorkbook, readWorkbook, runImport, type ImportPlan } from '../lib/excel'
import { api, type Profile } from '../lib/api'
import { sessionsFor } from '../lib/program'
import { ironStart } from '../lib/ironman'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const GROUPS: { key: string; label: string; week: number }[] = [
  { key: 'four', label: 'Four-day weeks', week: 11 }, { key: 'xmas', label: 'Christmas weeks', week: 9 }, { key: 'peak', label: 'Tournament week', week: 22 },
]

function DataSection() {
  const { sessions, maxRows, reload, profile } = useData()
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setErr(null); setMsg(null); setBusy('Reading the file…')
    try { setPlan(await readWorkbook(f, sessions, profile.program_start)) } catch (e) { setErr((e as Error).message) }
    setBusy(null)
  }
  const go = async () => {
    if (!plan) return
    setErr(null)
    try {
      await runImport(plan, maxRows, i => setBusy(`Importing ${i} of ${plan.sessions.length} sessions…`))
      await reload(); setMsg(`Imported ${plan.sessions.length} sessions and ${plan.sets} sets.`); setPlan(null)
    } catch (e) { setErr(`Import stopped: ${(e as Error).message}. Anything already imported is kept, and running it again skips those sessions.`) }
    setBusy(null)
  }
  const exp = async () => {
    setErr(null); setBusy('Building your spreadsheet…')
    try { const r = await exportWorkbook(); setMsg(`Exported ${r.sessions} sessions and ${r.sets} sets.`) } catch (e) { setErr((e as Error).message) }
    setBusy(null)
  }
  return <section className="section"><h2>Your data</h2>
    <div className="card card-pad stack">
      <p className="small" style={{ margin: 0 }}>Import the old app's export (Workout History) or a Vision2Victory spreadsheet. Sessions already in your log are skipped, so it's safe to import the same file twice.</p>
      <label className="btn block" style={{ cursor: 'pointer' }}>
        <input type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }} />
        Import from Excel
      </label>
      {plan && <div className="notice stack" style={{ gap: 8 }}>
        <div><b>{plan.sessions.length} sessions, {plan.sets} sets</b>{plan.from ? ` from ${fmtDate(plan.from, { day: 'numeric', month: 'short', year: 'numeric' })} to ${fmtDate(plan.to!, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}.
          {plan.skipped ? ` ${plan.skipped} rows skipped because those sessions are already logged.` : ''}{plan.maxes.length ? ` Plus ${plan.maxes.length} tested maxes.` : ''}</div>
        {plan.sessions.length + plan.maxes.length > 0
          ? <button className="btn primary block" onClick={go} disabled={!!busy}>Import {plan.sessions.length} sessions</button>
          : <div className="small">Nothing new to import.</div>}
        <button className="btn ghost" onClick={() => setPlan(null)}>Cancel</button>
      </div>}
      <button className="btn block" onClick={exp} disabled={!!busy}>Export to Excel</button>
      {busy && <div className="small muted">{busy}</div>}
      {msg && <div className="small" style={{ color: 'var(--good)', fontWeight: 700 }}>{msg}</div>}
      {err && <div className="small" style={{ color: 'var(--warn)' }}>{err}</div>}
    </div>
  </section>
}

export default function Settings() {
  const { profile, setProfile } = useData()
  const [p, setP] = useState<Profile>(profile)
  const [email, setEmail] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const iron = p.program === 'ironman'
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
      <label className="f">Program
        <div className="seg">{([['netball', 'Netball Peak'], ['ironman', 'Ironman 2027']] as const).map(([k, l]) =>
          <button key={k} aria-pressed={p.program === k} onClick={() => setP({ ...p, program: k })}>{l}</button>)}</div></label>
      {iron ? <>
        <label className="f">Race day (a Sunday)<input className="input" type="date" value={p.race_date} onChange={e => setP({ ...p, race_date: e.target.value })} /></label>
        <p className="muted small" style={{ margin: 0 }}>The 50-week plan counts back from race day, so it starts {fmtDate(ironStart(p.race_date), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. Gym weights come from your tested maxes on the Progress tab.</p>
      </> : <>
      <label className="f">Program start (a Monday)<input className="input" type="date" value={p.program_start} onChange={e => setP({ ...p, program_start: e.target.value })} /></label>
      </>}
      <div className="row" style={{ gap: 10 }}>
        <label className="f grow">Barbell (kg)<input className="input" type="number" inputMode="decimal" value={p.bar_kg} onChange={e => setP({ ...p, bar_kg: Number(e.target.value) })} /></label>
        <label className="f grow">Trap bar (kg)<input className="input" type="number" inputMode="decimal" value={p.trap_bar_kg} onChange={e => setP({ ...p, trap_bar_kg: Number(e.target.value) })} /></label>
      </div>
      {!iron && <label className="row between" style={{ fontWeight: 700 }}>
        <span>Footy preseason running<br /><span className="muted small" style={{ fontWeight: 400 }}>Drops a set from main lifts in Foundation and Strength</span></span>
        <input type="checkbox" checked={p.preseason} onChange={e => setP({ ...p, preseason: e.target.checked })} style={{ width: 24, height: 24, accentColor: 'var(--accent)' }} />
      </label>}
    </section>

    {!iron && <section className="section"><h2>Training days</h2>
      <div className="card list">{GROUPS.map(g => <div key={g.key} className="stack" style={{ gap: 8 }}>
        <div style={{ fontWeight: 800 }}>{g.label}</div>
        {sessionsFor(g.week).map(s => <label key={s.key} className="row between small"><span>{s.name}</span>
          <select className="input" style={{ width: 120 }} value={dayOf(g.key, s.key)} onChange={e => setDay(g.key, s.key, Number(e.target.value))}>
            <option value={-1}>No set day</option>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>)}
      </div>)}</div>
    </section>}

    <button className="btn primary block" onClick={save}>{saved ? 'Saved' : 'Save settings'}</button>

    <DataSection />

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
