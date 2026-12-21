import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon, Sheet, fmtDate, feelingLabel, useData } from '../components'
import { EFFORT, KIND_LABEL, NOTES, PHASES, PLAN, TOTAL_WEEKS, addDays, dayKeyFor, iso, sessionsFor, weekOf, weekStart } from '../lib/program'
import { MAX_LIFTS } from '../lib/loads'
import { loadDraft } from '../lib/draft'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function Today() {
  const { profile, sessions, maxRows, ready } = useData()
  const nav = useNavigate()
  const [pick, setPick] = useState(false)
  const today = new Date(); const todayIso = iso(today)
  const week = weekOf(today, profile.program_start)
  const inProgram = week >= 1 && week <= TOTAL_WEEKS
  const draft = loadDraft()
  const done = useMemo(() => sessions.filter(s => s.status === 'done'), [sessions])

  const plan = inProgram ? PLAN[week - 1] : null
  const defs = inProgram ? sessionsFor(week) : []
  const map = inProgram ? profile.day_map[dayKeyFor(week)] ?? [] : []
  const monday = inProgram ? weekStart(week, profile.program_start) : addDays(today, -((today.getDay() + 6) % 7))
  const dayIdx = (today.getDay() + 6) % 7
  const todayKey = map[dayIdx] ?? null
  const todayDef = defs.find(d => d.key === todayKey)
  const doneThisWeek = (key: string) => done.find(s => s.week === week && s.session_key === key)
  const nextUp = defs.find(d => !doneThisWeek(d.key))

  const start = (key: string) => nav(`/workout/${week}/${key}`)

  return <main className="page">
    <header className="row between">
      <div>
        <div className="wordmark">VISION<b>2</b>VICTORY</div>
        <div className="muted small">{profile.name ? `Hey, ${profile.name}` : today.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      </div>
      <Link to="/settings" className="icon-btn" aria-label="Settings"><Icon name="gear" /></Link>
    </header>

    {draft && <Link to={`/workout/${draft.week}/${draft.key}`} className="notice row between" style={{ color: 'var(--ink)' }}>
      <span><b>{draft.title}</b> is in progress</span><span className="row" style={{ color: 'var(--accent)', fontWeight: 700 }}>Continue <Icon name="next" size={16} /></span>
    </Link>}

    <div className="days" role="list" aria-label="This week">
      {DAYS.map((d, i) => {
        const date = addDays(monday, i); const di = iso(date)
        const planned = !!map[i]; const isDone = done.some(s => s.date === di)
        return <div role="listitem" key={d} className={`day${planned ? ' planned' : ''}${isDone ? ' done' : ''}${di === todayIso ? ' today' : ''}`}>
          <span className="d">{d}</span><span className="n num">{date.getDate()}</span><span className="mark" />
        </div>
      })}
    </div>

    {!ready ? <div className="card card-pad muted">Loading…</div> : !inProgram ? (
      <section className="card hero"><div className="stripe" style={{ background: 'var(--line-strong)' }} />
        <div className="body">
          <div className="eyebrow">{week < 1 ? `Starts ${fmtDate(profile.program_start, { day: 'numeric', month: 'long' })}` : 'Program complete'}</div>
          <h1>{week < 1 ? 'Not started yet' : 'In-season'}</h1>
          <p className="muted small" style={{ margin: 0 }}>{week < 1 ? 'Change the start date in Settings if you want to begin sooner.'
            : 'Two sessions a week: one heavier early in the week, and a short fast primer 2-3 days before a game. Box squats, hang power cleans, Nordics, Copenhagens and calves every week.'}</p>
        </div></section>
    ) : (
      <section className="card hero" aria-label="Today">
        <div className="stripe" style={{ background: PHASES[plan!.phase].color }} />
        <div className="body">
          <div className="row between">
            <div className="eyebrow">Week {week} of {TOTAL_WEEKS} · {PHASES[plan!.phase].name}{KIND_LABEL[plan!.kind] ? ` · ${KIND_LABEL[plan!.kind]}` : ''}</div>
          </div>
          {todayDef ? <>
            <div><h1>{todayDef.name}</h1><div className="muted">{todayDef.sub}</div></div>
            {doneThisWeek(todayDef.key)
              ? <Link className="btn block" to={`/session/${doneThisWeek(todayDef.key)!.id}`}><Icon name="check" /> Done today · view</Link>
              : <button className="btn primary block" onClick={() => start(todayDef.key)}>Start {todayDef.name} <Icon name="next" size={18} /></button>}
          </> : <>
            <div><h1>Rest day</h1><div className="muted">{nextUp ? `Next up: ${nextUp.name}` : 'All sessions done this week. Nice work.'}</div></div>
            <button className="btn block" onClick={() => setPick(true)}>Train anyway</button>
          </>}
          <div className="small"><b>This week:</b> {NOTES[plan!.phase][plan!.kind]}</div>
          <div className="small muted">Main lifts: {EFFORT[plan!.kind]}</div>
        </div>
      </section>
    )}

    {inProgram && <section className="section">
      <div className="row between"><h2>This week</h2><Link to={`/program?week=${week}`} className="small" style={{ fontWeight: 700 }}>Full program</Link></div>
      <div className="card list">
        {[...defs].sort((a, b) => ((map.indexOf(a.key) + 8) % 8) - ((map.indexOf(b.key) + 8) % 8)).map(d => {
          const dn = doneThisWeek(d.key); const dayI = map.indexOf(d.key)
          return <button key={d.key} className="list-link" onClick={() => (dn ? nav(`/session/${dn.id}`) : start(d.key))}>
            <div className="grow"><div style={{ fontWeight: 800 }}>{d.name}</div><div className="muted small">{d.sub}{dayI >= 0 ? ` · ${DAYS[dayI]}` : ''}</div></div>
            {dn ? <span className="chip good"><Icon name="check" size={12} stroke={3} /> Done</span> : d.key === todayKey ? <span className="chip accent">Today</span> : null}
            <Icon name="next" size={16} />
          </button>
        })}
      </div>
    </section>}

    <section className="section">
      <div className="row between"><h2>Maxes</h2><Link to="/progress" className="small" style={{ fontWeight: 700 }}>Update</Link></div>
      <div className="card stat-grid">
        {MAX_LIFTS.slice(0, 4).map(l => {
          const m = maxRows.find(r => r.lift === l.key)
          return <div className="stat" key={l.key}><div className="muted small">{l.name}</div>
            <div className="v">{m ? `${Number(m.kg)} kg` : '—'}</div><div className="muted tiny">{m ? fmtDate(m.tested_on, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Add a tested max'}</div></div>
        })}
      </div>
    </section>

    <section className="section">
      <div className="row between"><h2>Recent sessions</h2><Link to="/history" className="small" style={{ fontWeight: 700 }}>View all</Link></div>
      <div className="card list">
        {done.slice(0, 4).map(s => <Link key={s.id} to={`/session/${s.id}`} className="list-link">
          <div className="grow"><div style={{ fontWeight: 800 }}>{s.title}</div><div className="muted small">{fmtDate(s.date, { weekday: 'short', day: 'numeric', month: 'short' })}{s.feeling ? ` · ${feelingLabel(s.feeling)}` : ''}</div></div>
          <Icon name="next" size={16} /></Link>)}
        {!done.length && <div className="empty">Your finished sessions will show here.</div>}
      </div>
    </section>

    <Sheet open={pick} onClose={() => setPick(false)} label="Pick a session">
      <h3>Pick a session</h3>
      <div className="card list">{defs.map(d => <button key={d.key} className="list-link" onClick={() => start(d.key)}>
        <div className="grow"><div style={{ fontWeight: 800 }}>{d.name}</div><div className="muted small">{d.sub}</div></div>
        {doneThisWeek(d.key) && <span className="chip good">Done</span>}<Icon name="next" size={16} /></button>)}</div>
    </Sheet>
  </main>
}
