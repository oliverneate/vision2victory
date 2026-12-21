import { useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Bars, Icon, LineChart, Sheet, Spark, fmtDate, useData } from '../components'
import { api } from '../lib/api'
import { MAX_LIFTS, canonical, e1rm, type MaxLift } from '../lib/loads'
import { iso } from '../lib/program'

type Agg = { name: string; points: { x: string; y: number; kg: number; reps: number }[]; best: number; bestKg: number; count: number }

function useLifts(): Agg[] {
  const { history } = useData()
  return useMemo(() => {
    const by = new Map<string, Map<string, { e: number; kg: number; reps: number }>>()
    for (const h of history) {
      if (!h.kg || !h.reps || !h.date) continue
      const name = canonical(h.exercise); const e = e1rm(h.kg, h.reps)
      const m = by.get(name) ?? new Map(); by.set(name, m)
      const cur = m.get(h.date); if (!cur || e > cur.e) m.set(h.date, { e, kg: h.kg, reps: h.reps })
    }
    return [...by.entries()].map(([name, m]) => {
      const points = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([x, v]) => ({ x, y: Math.round(v.e * 10) / 10, kg: v.kg, reps: v.reps }))
      return { name, points, best: Math.max(...points.map(p => p.y)), bestKg: Math.max(...points.map(p => p.kg)), count: points.length }
    }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }, [history])
}

export function Progress({ top }: { top?: ReactNode } = {}) {
  const { maxRows, reload, history } = useData()
  const lifts = useLifts()
  const [add, setAdd] = useState(false)
  const [lift, setLift] = useState<MaxLift>('squat')
  const [kg, setKg] = useState('')
  const [date, setDate] = useState(iso(new Date()))
  const [q, setQ] = useState('')

  const weekly = useMemo(() => {
    const vol = new Map<string, number>()
    for (const h of history) {
      if (!h.kg || !h.reps || !h.date) continue
      const [y, m, d] = h.date.split('-').map(Number); const dt = new Date(y, m - 1, d); dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7))
      const k = iso(dt); vol.set(k, (vol.get(k) ?? 0) + h.kg * h.reps)
    }
    return [...vol.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-12).map(([k, v]) => ({ label: `${Number(k.slice(8))}/${Number(k.slice(5, 7))}`, v }))
  }, [history])

  const save = async () => { const v = Number(kg); if (!v) return; await api.addMax({ lift, kg: v, tested_on: date, note: null }); await reload(); setAdd(false); setKg('') }

  return <main className="page">
    <header><div className="eyebrow">Your numbers</div><h1>Progress</h1></header>
    {top}

    <section className="section">
      <div className="row between"><h2>Tested maxes</h2><button className="btn ghost small" onClick={() => setAdd(true)}><Icon name="plus" size={16} /> New max</button></div>
      <div className="card"><table className="tbl"><thead><tr><th>Lift</th><th className="r">1RM</th><th className="r">Tested</th><th className="r">Change</th></tr></thead><tbody>
        {MAX_LIFTS.map(l => {
          const rows = maxRows.filter(r => r.lift === l.key)
          const [cur, prev] = rows
          return <tr key={l.key}><td style={{ fontWeight: 700 }}>{l.name}</td><td className="r" style={{ fontWeight: 800 }}>{cur ? `${Number(cur.kg)} kg` : '—'}</td>
            <td className="r muted">{cur ? fmtDate(cur.tested_on) : ''}</td>
            <td className="r" style={{ color: 'var(--good)', fontWeight: 700 }}>{cur && prev ? `${Number(cur.kg) - Number(prev.kg) >= 0 ? '+' : ''}${Number(cur.kg) - Number(prev.kg)}` : ''}</td></tr>
        })}
      </tbody></table></div>
      <p className="muted tiny" style={{ margin: 0 }}>Your main-lift weights in the program update from these straight away.</p>
    </section>

    <section className="section"><h2>Weekly volume</h2><div className="card card-pad"><Bars data={weekly} /></div></section>

    <section className="section">
      <div className="row between"><h2>Every lift</h2></div>
      <input className="input" placeholder="Search lifts" value={q} onChange={e => setQ(e.target.value)} aria-label="Search lifts" />
      <div className="card list">
        {lifts.filter(l => l.name.toLowerCase().includes(q.toLowerCase())).map(l => <Link key={l.name} to={`/lift/${encodeURIComponent(l.name)}`} className="list-link">
          <div className="grow"><div style={{ fontWeight: 800 }}>{l.name}</div><div className="muted small num">Best {l.bestKg} kg · est. 1RM {Math.round(l.best)} kg · {l.count} sessions</div></div>
          <Spark values={l.points.map(p => p.y)} /><Icon name="next" size={16} /></Link>)}
        {!lifts.length && <div className="empty">Log a workout to see your lifts here.</div>}
      </div>
    </section>

    <Sheet open={add} onClose={() => setAdd(false)} label="New max">
      <h3>New tested max</h3>
      <label className="f">Lift<select className="input" value={lift} onChange={e => setLift(e.target.value as MaxLift)}>{MAX_LIFTS.map(l => <option key={l.key} value={l.key}>{l.name}</option>)}</select></label>
      <div className="row" style={{ gap: 10 }}>
        <label className="f grow">1RM (kg)<input className="input" inputMode="decimal" type="number" value={kg} onChange={e => setKg(e.target.value)} /></label>
        <label className="f grow">Date<input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      </div>
      <button className="btn primary block" onClick={save} disabled={!Number(kg)}>Save max</button>
    </Sheet>
  </main>
}

export function Lift() {
  const { name = '' } = useParams()
  const lift = useLifts().find(l => l.name === decodeURIComponent(name))
  if (!lift) return <main className="page"><Link to="/progress" className="btn ghost" style={{ alignSelf: 'flex-start', paddingLeft: 0 }}><Icon name="back" /> Progress</Link><div className="empty">No logged sets for this lift yet.</div></main>
  let run = 0
  const pts = lift.points.map(p => { const hi = p.y > run; run = Math.max(run, p.y); return { ...p, hi } })
  const first = lift.points[0], last = lift.points[lift.points.length - 1]
  return <main className="page">
    <Link to="/progress" className="btn ghost" style={{ alignSelf: 'flex-start', paddingLeft: 0 }}><Icon name="back" /> Progress</Link>
    <header><div className="eyebrow">{lift.count} sessions · since {fmtDate(first.x, { day: 'numeric', month: 'short', year: 'numeric' })}</div><h1>{lift.name}</h1></header>
    <div className="card stat-grid">
      <div className="stat"><div className="muted small">Best est. 1RM</div><div className="v">{Math.round(lift.best)} kg</div></div>
      <div className="stat"><div className="muted small">Heaviest set</div><div className="v">{lift.bestKg} kg</div></div>
      <div className="stat"><div className="muted small">First logged</div><div className="v">{first.kg} × {first.reps}</div></div>
      <div className="stat"><div className="muted small">Latest</div><div className="v">{last.kg} × {last.reps}</div></div>
    </div>
    <section className="section"><h2>Estimated 1RM</h2><div className="card card-pad"><LineChart points={pts} />
      <p className="muted tiny" style={{ margin: '6px 0 0' }}>Best set each session, worked out as weight × (1 + reps ÷ 30). Gold dots are new bests.</p></div></section>
    <section className="section"><h2>History</h2><div className="card"><table className="tbl"><thead><tr><th>Date</th><th className="r">Top set</th><th className="r">Est. 1RM</th></tr></thead><tbody>
      {[...pts].reverse().map(p => <tr key={p.x}><td>{fmtDate(p.x, { day: 'numeric', month: 'short', year: '2-digit' })}{p.hi && <span className="pr-badge">PR</span>}</td><td className="r" style={{ fontWeight: 700 }}>{p.kg} × {p.reps}</td><td className="r">{Math.round(p.y)}</td></tr>)}
    </tbody></table></div></section>
  </main>
}
