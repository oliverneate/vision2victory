import { useNavigate, useSearchParams } from 'react-router-dom'
import { Icon, fmtDate, useData } from '../components'
import { EFFORT, KIND_LABEL, NOTES, PHASES, PLAN, TOTAL_WEEKS, addDays, iso, prescription, restLabel, sessionsFor, weekOf, weekStart } from '../lib/program'
import { suggest, usesWeight } from '../lib/loads'

const LETTERS = 'ABCDEFGH'

export default function Program() {
  const { profile, maxes, history, sessions } = useData()
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const current = weekOf(new Date(), profile.program_start)
  const week = Math.min(TOTAL_WEEKS, Math.max(1, Number(params.get('week')) || Math.min(TOTAL_WEEKS, Math.max(1, current))))
  const { phase, kind } = PLAN[week - 1]
  const start = weekStart(week, profile.program_start)
  const defs = sessionsFor(week)
  const done = (key: string) => sessions.find(s => s.status === 'done' && s.week === week && s.session_key === key)

  return <main className="page">
    <header><div className="eyebrow">{fmtDate(profile.program_start, { day: 'numeric', month: 'short', year: 'numeric' })} → tournament · 4 gym days a week</div><h1>Netball Peak Program</h1></header>

    <div className="strip-wrap"><div className="strip" role="group" aria-label="Weeks">
      {PLAN.map((p, i) => <button key={i} className={`wk${p.kind === 'dl' || p.kind === 'lt' ? ' lite' : ''}${i + 1 === current ? ' now' : ''}`}
        style={{ background: PHASES[p.phase].color }} aria-pressed={i + 1 === week} aria-label={`Week ${i + 1}, ${PHASES[p.phase].name}`}
        onClick={() => setParams({ week: String(i + 1) }, { replace: true })}>{i + 1}</button>)}
    </div></div>

    <header className="banner">
      <div><div className="eyebrow num">{fmtDate(iso(start))} – {fmtDate(iso(addDays(start, 6)), { day: 'numeric', month: 'short', year: 'numeric' })}</div><h1>Week {week}</h1></div>
      <span className="phase-pill" style={{ background: PHASES[phase].color }}>{PHASES[phase].name}{KIND_LABEL[kind] ? ` · ${KIND_LABEL[kind]}` : ''}</span>
    </header>
    <div className="stack" style={{ gap: 4 }}>
      <div className="small"><b>This week:</b> {NOTES[phase][kind]}</div>
      <div className="small"><b>Effort on main lifts:</b> {EFFORT[kind]}</div>
    </div>

    {defs.map(d => <section className="card" key={d.key} aria-label={d.name}>
      <div className="card-head row between">
        <div><h3>{d.name}</h3><div className="muted small">{d.sub}</div></div>
        {done(d.key) ? <button className="chip good" onClick={() => nav(`/session/${done(d.key)!.id}`)}><Icon name="check" size={12} stroke={3} /> Done</button>
          : <button className="btn primary" style={{ minHeight: 38, padding: '6px 12px' }} onClick={() => nav(`/workout/${week}/${d.key}`)}>Start</button>}
      </div>
      {d.groups.map((g, gi) => g.ex.map((ex, ei) => {
        const p = prescription(ex, week, profile.preseason)
        const s = suggest(ex, week, maxes, history)
        return <div key={`${gi}-${ei}`} className={`sess-row${ei === 0 && gi > 0 ? ' group-start' : ''}`}>
          <span className="lab">{LETTERS[gi]}{g.ex.length > 1 ? ei + 1 : ''}</span>
          <span className={ex.t === 'm' ? 'main-lift' : ''}>{ex.name}{ei === 0 && <span className={`tag${g.kind === 'ct' ? ' ct' : ''}`}>{restLabel(g)}</span>}</span>
          <span className="sr num">{p.sets} × {p.reps}</span>
          <span className="kg num">{usesWeight(ex) && s.kg != null ? s.kg : ''}</span>
        </div>
      }))}
    </section>)}
    <p className="muted tiny" style={{ margin: 0 }}>Main lifts are worked out from your maxes. Everything else starts from what you last logged.</p>
  </main>
}
