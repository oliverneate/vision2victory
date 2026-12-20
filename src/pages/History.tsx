import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Icon, Sheet, fmtDate, feelingLabel, useData } from '../components'
import { api, type SetRow } from '../lib/api'
import { PHASES, type PhaseKey } from '../lib/program'

export function History() {
  const { sessions, history } = useData()
  const vol = useMemo(() => {
    const m = new Map<string, number>()
    for (const h of history) if (h.kg && h.reps) m.set(h.session_id, (m.get(h.session_id) ?? 0) + h.kg * h.reps)
    return m
  }, [history])
  const done = sessions.filter(s => s.status === 'done')
  const months = new Map<string, typeof done>()
  done.forEach(s => { const k = s.date.slice(0, 7); months.set(k, [...(months.get(k) ?? []), s]) })
  return <main className="page">
    <header><div className="eyebrow">{done.length} sessions</div><h1>History</h1></header>
    {[...months.entries()].map(([k, list]) => <section className="section" key={k}>
      <h2>{fmtDate(k + '-01', { month: 'long', year: 'numeric' })}</h2>
      <div className="card list">{list.map(s => <Link key={s.id} to={`/session/${s.id}`} className="list-link">
        <div className="grow"><div style={{ fontWeight: 800 }}>{s.title}</div>
          <div className="muted small num">{fmtDate(s.date, { weekday: 'short', day: 'numeric' })}{vol.get(s.id) ? ` · ${Math.round(vol.get(s.id)!).toLocaleString()} kg` : ''}{s.feeling ? ` · ${feelingLabel(s.feeling)}` : ''}</div></div>
        <Icon name="next" size={16} /></Link>)}</div>
    </section>)}
    {!done.length && <div className="card empty">Finished workouts will show here.</div>}
  </main>
}

export function SessionView() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { sessions, reload } = useData()
  const s = sessions.find(x => x.id === id)
  const [sets, setSets] = useState<SetRow[] | null>(null)
  const [del, setDel] = useState(false)
  useEffect(() => { api.sessionSets(id).then(setSets).catch(() => setSets([])) }, [id])
  if (!s) return <main className="page"><Link to="/history" className="btn ghost" style={{ alignSelf: 'flex-start', paddingLeft: 0 }}><Icon name="back" /> History</Link><div className="empty">Loading…</div></main>
  const byEx: { name: string; rows: SetRow[] }[] = []
  ;(sets ?? []).forEach(r => { const last = byEx[byEx.length - 1]; if (last && last.name === r.exercise) last.rows.push(r); else byEx.push({ name: r.exercise, rows: [r] }) })
  const vol = (sets ?? []).reduce((a, r) => a + (r.volume_override ?? (r.kg ?? 0) * (r.reps ?? 0)), 0)
  const prs = (sets ?? []).filter(r => r.pr)
  const mins = s.started_at && s.finished_at ? Math.round((new Date(s.finished_at).getTime() - new Date(s.started_at).getTime()) / 60000) : null
  const phase = s.phase as PhaseKey | null
  return <main className="page">
    <Link to={params.get('new') ? '/' : '/history'} className="btn ghost" style={{ alignSelf: 'flex-start', paddingLeft: 0 }}><Icon name="back" /> {params.get('new') ? 'Today' : 'History'}</Link>
    {params.get('new') && <div className="notice"><b>Saved.</b> {prs.length ? `${prs.length} new PR${prs.length > 1 ? 's' : ''} today.` : 'Nice work.'}</div>}
    <header className="banner">
      <div><div className="eyebrow">{fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div><h1>{s.title}</h1></div>
      {phase && PHASES[phase] && <span className="phase-pill" style={{ background: PHASES[phase].color }}>{s.week ? `Week ${s.week}` : PHASES[phase].name}</span>}
    </header>
    <div className="card stat-grid">
      <div className="stat"><div className="muted small">Volume</div><div className="v">{Math.round(vol).toLocaleString()} kg</div></div>
      <div className="stat"><div className="muted small">{mins != null ? 'Time' : 'Feeling'}</div><div className="v">{mins != null ? `${mins} min` : feelingLabel(s.feeling) || '—'}</div></div>
    </div>
    {s.notes && <div className="card card-pad small">{s.notes}</div>}
    {prs.length > 0 && <div className="card card-pad stack" style={{ gap: 6 }}><h2 style={{ color: 'var(--gold)' }}>New PRs</h2>
      {prs.map(r => <div key={r.id} className="small num"><b>{r.exercise}</b> · {r.kg} × {r.reps}</div>)}</div>}
    <div className="card list">{byEx.map(e => <div key={e.name} className="stack" style={{ gap: 4 }}>
      <div style={{ fontWeight: 800 }}>{e.name}</div>
      <div className="small num">{e.rows.map(r => `${r.kg != null ? `${r.kg} × ` : ''}${r.reps ?? '–'}`).join(' · ')}{e.rows.some(r => r.pr) && <span className="pr-badge">PR</span>}</div>
      {e.rows[0].note && <div className="muted small">{e.rows[0].note}</div>}
    </div>)}
      {sets && !sets.length && <div className="empty">No sets saved.</div>}</div>
    {s.source === 'import' && <p className="muted tiny" style={{ margin: 0 }}>Imported from the old app: only your top set for each exercise came across.</p>}
    <button className="btn danger" onClick={() => setDel(true)}><Icon name="trash" size={18} /> Delete session</button>
    <Sheet open={del} onClose={() => setDel(false)} label="Delete session">
      <h3>Delete this session?</h3><p className="muted" style={{ margin: 0 }}>This removes {s.title} on {fmtDate(s.date)} and its sets. It can't be undone.</p>
      <button className="btn danger block" onClick={async () => { await api.deleteSession(s.id); await reload(); nav('/history', { replace: true }) }}>Delete session</button>
      <button className="btn block" onClick={() => setDel(false)}>Keep it</button>
    </Sheet>
  </main>
}
