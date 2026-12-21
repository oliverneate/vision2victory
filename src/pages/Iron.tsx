// Ironman program screens: today, the 50-week plan, logging swims/rides/runs, history and weekly hours.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Bars, Icon, Sheet, fmtDate, feelingLabel, useData } from '../components'
import { api, uid, type EnduranceRow } from '../lib/api'
import { addDays, iso, weekOf, weekStart } from '../lib/program'
import { loadDraft } from '../lib/draft'
import { IRON_GYM, IRON_PHASES, IRON_WEEKS, KIND_NAME, SPORTS, SPORT_NAME, ironEffort, ironPrescription, ironStart, ironWeek, plannedFor,
  weekNote, type Planned, type Sport } from '../lib/ironman'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const fmtMin = (m: number | null | undefined) => {
  if (m == null) return ''
  const h = Math.floor(m / 60), mm = Math.round(m % 60)
  return h ? `${h}:${String(mm).padStart(2, '0')} h` : `${mm} min`
}
const RPE = ['Very easy', 'Easy', 'Easy', 'Steady', 'Steady', 'Moderately hard', 'Hard', 'Very hard', 'Very, very hard', 'Max']
const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')))

function useIron() {
  const { profile, sessions, endurance } = useData()
  const start = ironStart(profile.race_date)
  const current = weekOf(new Date(), start)
  const doneGym = useMemo(() => sessions.filter(s => s.status === 'done'), [sessions])
  const doneOf = (week: number, p: Planned): { kind: 'gym'; id: string } | { kind: 'end'; row: EnduranceRow } | null => {
    if (p.gymKey) { const s = doneGym.find(x => x.week === week && x.session_key === p.gymKey); return s ? { kind: 'gym', id: s.id } : null }
    const e = endurance.find(x => x.week === week && x.plan_key === p.key); return e ? { kind: 'end', row: e } : null
  }
  const daysToRace = Math.ceil((new Date(profile.race_date + 'T00:00:00').getTime() - new Date(iso(new Date()) + 'T00:00:00').getTime()) / 864e5)
  return { start, current, doneOf, daysToRace, doneGym }
}

function blankLog(week: number | null, p?: Planned, date?: string): EnduranceRow {
  const sport = p && p.sport !== 'gym' ? p.sport : 'run'
  return { id: uid(), date: date ?? iso(new Date()), week, plan_key: p?.key ?? null, sport: sport as EnduranceRow['sport'], title: p?.title ?? '',
    minutes: p ? p.min : null, distance_km: null, avg_hr: null, avg_power: null, rpe: null, notes: null }
}

// ---------------- log a swim, ride, run or race ----------------
export function LogSheet({ row, onClose }: { row: EnduranceRow | null; onClose: () => void }) {
  const { reload, endurance, profile } = useData()
  const existing = !!row && endurance.some(e => e.id === row.id)
  const [f, setF] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [key, setKey] = useState<string | null>(null)
  if (row && key !== row.id) {
    setKey(row.id); setErr(null)
    setF({ date: row.date, sport: row.sport, title: row.title, minutes: row.minutes != null ? String(row.minutes) : '',
      dist: row.distance_km != null ? String(row.sport === 'swim' ? Math.round(row.distance_km * 1000) : row.distance_km) : '',
      hr: row.avg_hr != null ? String(row.avg_hr) : '', power: row.avg_power != null ? String(row.avg_power) : '',
      rpe: row.rpe != null ? String(row.rpe) : '', notes: row.notes ?? '' })
  }
  if (!row) return null
  const set = (k: string, v: string) => setF(x => ({ ...x, [k]: v }))
  const swim = f.sport === 'swim'
  const save = async () => {
    setBusy(true); setErr(null)
    try {
      const d = num(f.dist ?? '')
      const week = f.date ? weekOf(new Date(f.date + 'T12:00:00'), ironStart(profile.race_date)) : row.week
      await api.saveEndurance({ ...row, date: f.date, week: row.plan_key ? row.week : week, sport: f.sport as EnduranceRow['sport'],
        title: f.title || SPORT_NAME[f.sport as Sport] || 'Session', minutes: num(f.minutes ?? ''), distance_km: d == null ? null : swim ? d / 1000 : d,
        avg_hr: num(f.hr ?? ''), avg_power: num(f.power ?? ''), rpe: num(f.rpe ?? ''), notes: f.notes || null })
      await reload(); onClose()
    } catch (e) { setErr(`Couldn't save: ${(e as Error).message}`) }
    setBusy(false)
  }
  const del = async () => { setBusy(true); try { await api.deleteEndurance(row.id); await reload(); onClose() } catch (e) { setErr((e as Error).message) } setBusy(false) }
  return <Sheet open onClose={onClose} label="Log session">
    <div className="row between"><h3>{existing ? 'Edit session' : row.plan_key ? `Log ${row.title}` : 'Log a session'}</h3>
      <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button></div>
    {!row.plan_key && <div className="seg">{(['swim', 'bike', 'run', 'other'] as const).map(s =>
      <button key={s} aria-pressed={f.sport === s} onClick={() => set('sport', s)}>{s === 'other' ? 'Other' : SPORT_NAME[s]}</button>)}</div>}
    <div className="row" style={{ gap: 10 }}>
      <label className="f grow">Date<input className="input" type="date" value={f.date ?? ''} onChange={e => set('date', e.target.value)} /></label>
      <label className="f grow">Minutes<input className="input" type="number" inputMode="numeric" value={f.minutes ?? ''} onChange={e => set('minutes', e.target.value)} /></label>
    </div>
    {!row.plan_key && <label className="f">Title<input className="input" value={f.title ?? ''} placeholder="e.g. Easy run" onChange={e => set('title', e.target.value)} /></label>}
    <div className="row" style={{ gap: 10 }}>
      <label className="f grow">{swim ? 'Distance (m)' : 'Distance (km)'}<input className="input" type="number" inputMode="decimal" value={f.dist ?? ''} onChange={e => set('dist', e.target.value)} /></label>
      <label className="f grow">Avg heart rate<input className="input" type="number" inputMode="numeric" value={f.hr ?? ''} onChange={e => set('hr', e.target.value)} /></label>
    </div>
    {(f.sport === 'bike' || f.sport === 'race') && <label className="f">Avg power (W)<input className="input" type="number" inputMode="numeric" value={f.power ?? ''} onChange={e => set('power', e.target.value)} /></label>}
    <label className="f">How hard was it?
      <select className="input" value={f.rpe ?? ''} onChange={e => set('rpe', e.target.value)}>
        <option value="">Not rated</option>{RPE.map((l, i) => <option key={i} value={i + 1}>{i + 1} · {l}</option>)}</select></label>
    <label className="f">Notes<textarea className="note-input" rows={2} value={f.notes ?? ''} onChange={e => set('notes', e.target.value)} placeholder="Fuelling, how the gut felt, niggles" /></label>
    {err && <div className="small" style={{ color: 'var(--warn)' }}>{err}</div>}
    <button className="btn primary block" onClick={save} disabled={busy || !f.date}>{busy ? 'Saving…' : 'Save'}</button>
    {existing && <button className="btn danger block" onClick={del} disabled={busy}>Delete</button>}
  </Sheet>
}

function SessionLine({ p, week, onLog }: { p: Planned; week: number; onLog: (p: Planned) => void }) {
  const nav = useNavigate()
  const { doneOf } = useIron()
  const d = doneOf(week, p)
  const open = () => {
    if (p.gymKey) nav(d && d.kind === 'gym' ? `/session/${d.id}` : `/workout/${week}/${p.gymKey}`)
    else onLog(p)
  }
  return <button className="list-link" onClick={open}>
    <div className="grow"><div style={{ fontWeight: 800 }}>{p.title}{p.title !== SPORT_NAME[p.sport] && <span className="muted small" style={{ fontWeight: 600 }}> · {SPORT_NAME[p.sport]}</span>}</div>
      <div className="muted small">{p.gymKey ? p.what : fmtMin(p.min)}{d && d.kind === 'end' && d.row.minutes ? ` · did ${fmtMin(d.row.minutes)}` : ''}</div></div>
    {d ? <span className="chip good"><Icon name="check" size={12} stroke={3} /> Done</span> : null}
    <Icon name="next" size={16} />
  </button>
}

// ---------------- today ----------------
export function IronToday() {
  const { profile, ready, endurance } = useData()
  const { start, current: week, doneOf, daysToRace, doneGym } = useIron()
  const [log, setLog] = useState<EnduranceRow | null>(null)
  const draft = loadDraft()
  const today = new Date(); const todayIso = iso(today)
  const inPlan = week >= 1 && week <= IRON_WEEKS
  const plan = inPlan ? plannedFor(week) : []
  const w = inPlan ? ironWeek(week) : null
  const monday = inPlan ? weekStart(week, start) : addDays(today, -((today.getDay() + 6) % 7))
  const dayIdx = (today.getDay() + 6) % 7
  const todays = plan.filter(p => p.day === dayIdx)
  const nextUp = plan.find(p => p.day > dayIdx)
  const logPlanned = (p: Planned) => { const d = doneOf(week, p); setLog(d && d.kind === 'end' ? d.row : blankLog(week, p, iso(addDays(monday, p.day)))) }
  const recent = useMemo(() => [...endurance.map(e => ({ date: e.date, title: e.title, sub: [fmtMin(e.minutes), e.distance_km ? `${e.sport === 'swim' ? Math.round(e.distance_km * 1000) + ' m' : e.distance_km + ' km'}` : ''].filter(Boolean).join(' · '), e })),
    ...doneGym.map(s => ({ date: s.date, title: s.title, sub: feelingLabel(s.feeling), id: s.id }))].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5), [endurance, doneGym])

  return <main className="page">
    <header className="row between">
      <div><div className="wordmark">VISION<b>2</b>VICTORY</div>
        <div className="muted small">{profile.name ? `Hey, ${profile.name}` : ''}{daysToRace > 0 ? ` · ${daysToRace} days to Busselton` : ''}</div></div>
      <Link to="/settings" className="icon-btn" aria-label="Settings"><Icon name="gear" /></Link>
    </header>

    {draft && <Link to={`/workout/${draft.week}/${draft.key}`} className="notice row between" style={{ color: 'var(--ink)' }}>
      <span><b>{draft.title}</b> is in progress</span><span className="row" style={{ color: 'var(--accent)', fontWeight: 700 }}>Continue <Icon name="next" size={16} /></span></Link>}

    <div className="days" role="list" aria-label="This week">
      {DAYS.map((d, i) => {
        const date = addDays(monday, i); const di = iso(date)
        const items = plan.filter(p => p.day === i)
        const allDone = items.length > 0 && items.every(p => doneOf(week, p))
        return <div role="listitem" key={d} className={`day${items.length ? ' planned' : ''}${allDone ? ' done' : ''}${di === todayIso ? ' today' : ''}`}>
          <span className="d">{d}</span><span className="n num">{date.getDate()}</span><span className="mark" /></div>
      })}
    </div>

    {!ready ? <div className="card card-pad muted">Loading…</div> : !inPlan ? (
      <section className="card hero"><div className="stripe" style={{ background: 'var(--line-strong)' }} /><div className="body">
        <div className="eyebrow">{week < 1 ? `Starts ${fmtDate(start, { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Race done'}</div>
        <h1>{week < 1 ? 'Not started yet' : 'Ironman complete'}</h1>
        <p className="muted small" style={{ margin: 0 }}>{week < 1 ? 'The plan counts back 50 weeks from your race date. Change the race date in Settings.' : 'Rest up. Change the race date in Settings to plan the next one.'}</p>
      </div></section>
    ) : <section className="card hero" aria-label="Today">
      <div className="stripe" style={{ background: IRON_PHASES[w!.phase].color }} />
      <div className="body">
        <div className="eyebrow">Week {week} of {IRON_WEEKS} · {IRON_PHASES[w!.phase].name}{KIND_NAME[w!.kind] ? ` · ${KIND_NAME[w!.kind]}` : ''}</div>
        {todays.length ? <>
          <h1>Today</h1>
          <div className="card list">{todays.map(p => <SessionLine key={p.key} p={p} week={week} onLog={logPlanned} />)}</div>
          {todays.filter(p => !p.gymKey).map(p => <p key={p.key} className="small" style={{ margin: 0 }}><b>{p.title}:</b> {p.what}</p>)}
        </> : <>
          <div><h1>Rest day</h1><div className="muted">{nextUp ? `Next up: ${nextUp.title}, ${DAYS[nextUp.day]}` : 'That\'s the week done.'}</div></div>
        </>}
        <div className="small"><b>This week:</b> {weekNote(week)}</div>
        <button className="btn block" onClick={() => setLog(blankLog(week))}><Icon name="plus" size={16} /> Log another session</button>
      </div>
    </section>}

    {inPlan && <section className="section">
      <div className="row between"><h2>This week</h2><Link to={`/program?week=${week}`} className="small" style={{ fontWeight: 700 }}>Full plan</Link></div>
      <WeekHours week={week} />
      <div className="card list">{plan.map(p => <div key={p.key} className="row" style={{ padding: 0 }}>
        <span className="muted tiny" style={{ width: 40, paddingLeft: 14, fontWeight: 800 }}>{DAYS[p.day]}</span>
        <div className="grow"><SessionLine p={p} week={week} onLog={logPlanned} /></div></div>)}</div>
    </section>}

    <section className="section">
      <div className="row between"><h2>Recent</h2><Link to="/history" className="small" style={{ fontWeight: 700 }}>View all</Link></div>
      <div className="card list">
        {recent.map((r, i) => 'e' in r && r.e
          ? <button key={i} className="list-link" onClick={() => setLog(r.e!)}><div className="grow"><div style={{ fontWeight: 800 }}>{r.title}</div>
            <div className="muted small">{fmtDate(r.date, { weekday: 'short', day: 'numeric', month: 'short' })}{r.sub ? ` · ${r.sub}` : ''}</div></div><Icon name="next" size={16} /></button>
          : <Link key={i} to={`/session/${(r as { id: string }).id}`} className="list-link"><div className="grow"><div style={{ fontWeight: 800 }}>{r.title}</div>
            <div className="muted small">{fmtDate(r.date, { weekday: 'short', day: 'numeric', month: 'short' })}{r.sub ? ` · ${r.sub}` : ''}</div></div><Icon name="next" size={16} /></Link>)}
        {!recent.length && <div className="empty">Logged sessions will show here.</div>}
      </div>
    </section>
    <LogSheet row={log} onClose={() => setLog(null)} />
  </main>
}

// planned vs done hours for one week, by sport
function WeekHours({ week }: { week: number }) {
  const { endurance } = useData()
  const plan = plannedFor(week)
  const rows = SPORTS.map(s => ({
    s, plan: plan.filter(p => p.sport === s).reduce((a, p) => a + p.min, 0),
    done: endurance.filter(e => e.week === week && e.sport === s).reduce((a, e) => a + (e.minutes ?? 0), 0),
  }))
  const race = plan.find(p => p.sport === 'race')
  const tp = rows.reduce((a, r) => a + r.plan, 0), td = rows.reduce((a, r) => a + r.done, 0)
  return <div className="card stat-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
    {rows.map(r => <div className="stat" key={r.s} style={{ borderTop: 0, borderRight: '1px solid var(--line)' }}><div className="muted small">{SPORT_NAME[r.s]}</div>
      <div className="v" style={{ fontSize: 17 }}>{(r.done / 60).toFixed(1)}</div><div className="muted tiny">of {(r.plan / 60).toFixed(1)} h</div></div>)}
    <div className="stat" style={{ borderTop: 0, borderRight: 0 }}><div className="muted small">Total</div>
      <div className="v" style={{ fontSize: 17 }}>{(td / 60).toFixed(1)}</div><div className="muted tiny">{race ? 'plus race' : `of ${(tp / 60).toFixed(1)} h`}</div></div>
  </div>
}

// ---------------- the 50-week plan ----------------
export function IronPlan() {
  const { profile } = useData()
  const { start, current, doneOf } = useIron()
  const [params, setParams] = useSearchParams()
  const [log, setLog] = useState<EnduranceRow | null>(null)
  const week = Math.min(IRON_WEEKS, Math.max(1, Number(params.get('week')) || Math.min(IRON_WEEKS, Math.max(1, current))))
  const w = ironWeek(week)
  const ws = weekStart(week, start)
  const plan = plannedFor(week)
  const hours = plan.filter(p => p.sport !== 'gym' && p.sport !== 'race').reduce((a, p) => a + p.min, 0) / 60
  const logPlanned = (p: Planned) => { const d = doneOf(week, p); setLog(d && d.kind === 'end' ? d.row : blankLog(week, p, iso(addDays(ws, p.day)))) }
  const weeks = Array.from({ length: IRON_WEEKS }, (_, i) => ironWeek(i + 1))
  const stripRef = useRef<HTMLDivElement>(null)
  useEffect(() => { stripRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [week])

  return <main className="page">
    <header><div className="eyebrow">{fmtDate(start, { day: 'numeric', month: 'short', year: 'numeric' })} → {fmtDate(profile.race_date, { day: 'numeric', month: 'short', year: 'numeric' })}</div>
      <h1>Ironman Western Australia</h1></header>

    <div className="strip-wrap" ref={stripRef}><div className="strip" role="group" aria-label="Weeks" style={{ gridTemplateColumns: `repeat(${IRON_WEEKS}, minmax(26px, 1fr))`, minWidth: IRON_WEEKS * 29 }}>
      {weeks.map((x, i) => <button key={i} className={`wk${x.kind === 'lighter' || x.kind === 'exam' || x.kind === 'taper' ? ' lite' : ''}${i + 1 === current ? ' now' : ''}`}
        style={{ background: IRON_PHASES[x.phase].color }} aria-pressed={i + 1 === week} aria-label={`Week ${i + 1}, ${IRON_PHASES[x.phase].name}`}
        onClick={() => setParams({ week: String(i + 1) }, { replace: true })}>{i + 1}</button>)}
    </div></div>

    <header className="banner">
      <div><div className="eyebrow num">{fmtDate(iso(ws))} – {fmtDate(iso(addDays(ws, 6)), { day: 'numeric', month: 'short', year: 'numeric' })}</div><h1>Week {week}</h1></div>
      <span className="phase-pill" style={{ background: IRON_PHASES[w.phase].color }}>{IRON_PHASES[w.phase].name}{KIND_NAME[w.kind] ? ` · ${KIND_NAME[w.kind]}` : ''}</span>
    </header>
    <div className="stack" style={{ gap: 4 }}>
      <div className="small"><b>This week:</b> {weekNote(week)}</div>
      <div className="small"><b>Swim, bike and run:</b> {hours.toFixed(1)} h planned{plan.some(p => p.sport === 'race') ? ' plus the race' : ''} · <b>Gym:</b> {ironEffort(week)}</div>
    </div>

    {DAYS.map((d, i) => {
      const items = plan.filter(p => p.day === i)
      return <section className="card" key={d} aria-label={d}>
        <div className="card-head row between"><h3>{d} <span className="muted small" style={{ fontWeight: 600 }}>{fmtDate(iso(addDays(ws, i)))}</span></h3>
          {!items.length && <span className="muted small">Rest</span>}</div>
        {items.map(p => {
          const done = doneOf(week, p)
          const gymDef = p.gymKey ? IRON_GYM.find(g => g.key === p.gymKey) : undefined
          return <div key={p.key} className="stack" style={{ gap: 6, padding: '10px 14px', borderTop: '1px solid var(--line)' }}>
            <div className="row between"><div><b>{p.title}</b> <span className="muted small">{[p.title !== SPORT_NAME[p.sport] ? SPORT_NAME[p.sport] : '', p.gymKey ? '' : fmtMin(p.min)].filter(Boolean).map(x => ` · ${x}`).join('')}</span></div>
              {done ? <span className="chip good"><Icon name="check" size={12} stroke={3} /> Done</span>
                : p.gymKey ? <Link className="btn primary" style={{ minHeight: 34, padding: '4px 12px' }} to={`/workout/${week}/${p.gymKey}`}>Start</Link>
                : <button className="btn" style={{ minHeight: 34, padding: '4px 12px' }} onClick={() => logPlanned(p)}>Log</button>}</div>
            {gymDef ? <div className="small muted">{gymDef.groups.flatMap(g => g.ex).map(ex => { const pr = ironPrescription(ex, week); return `${ex.name} ${pr.sets}×${pr.reps}` }).join(' · ')}</div>
              : <div className="small">{p.what}</div>}
          </div>
        })}
      </section>
    })}
    <p className="muted tiny" style={{ margin: 0 }}>Exam weeks and tune-up races are placeholders. Zones: FTP and threshold pace from your latest tests (retest in lighter weeks).</p>
    <LogSheet row={log} onClose={() => setLog(null)} />
  </main>
}

// ---------------- history ----------------
export function IronHistory() {
  const { endurance, sessions } = useData()
  const [log, setLog] = useState<EnduranceRow | null>(null)
  const items = useMemo(() => [
    ...endurance.map(e => ({ date: e.date, title: e.title, sub: [SPORT_NAME[e.sport as Sport] ?? 'Other', fmtMin(e.minutes),
      e.distance_km ? (e.sport === 'swim' ? `${Math.round(e.distance_km * 1000)} m` : `${e.distance_km} km`) : '', e.avg_power ? `${e.avg_power} W` : '', e.rpe ? `effort ${e.rpe}` : ''].filter(Boolean).join(' · '), e })),
    ...sessions.filter(s => s.status === 'done').map(s => ({ date: s.date, title: s.title, sub: ['Gym', feelingLabel(s.feeling)].filter(Boolean).join(' · '), id: s.id })),
  ].sort((a, b) => b.date.localeCompare(a.date)), [endurance, sessions])
  const months = new Map<string, typeof items>()
  items.forEach(s => { const k = s.date.slice(0, 7); months.set(k, [...(months.get(k) ?? []), s]) })
  return <main className="page">
    <header className="row between"><div><div className="eyebrow">{items.length} sessions</div><h1>History</h1></div>
      <button className="btn" onClick={() => setLog(blankLog(null))}><Icon name="plus" size={16} /> Log</button></header>
    {[...months.entries()].map(([k, list]) => <section className="section" key={k}>
      <h2>{fmtDate(k + '-01', { month: 'long', year: 'numeric' })}</h2>
      <div className="card list">{list.map((s, i) => 'e' in s && s.e
        ? <button key={i} className="list-link" onClick={() => setLog(s.e!)}><div className="grow"><div style={{ fontWeight: 800 }}>{s.title}</div>
          <div className="muted small num">{fmtDate(s.date, { weekday: 'short', day: 'numeric' })} · {s.sub}</div></div><Icon name="next" size={16} /></button>
        : <Link key={i} to={`/session/${(s as { id: string }).id}`} className="list-link"><div className="grow"><div style={{ fontWeight: 800 }}>{s.title}</div>
          <div className="muted small num">{fmtDate(s.date, { weekday: 'short', day: 'numeric' })} · {s.sub}</div></div><Icon name="next" size={16} /></Link>)}</div>
    </section>)}
    {!items.length && <div className="card empty">Logged sessions will show here.</div>}
    <LogSheet row={log} onClose={() => setLog(null)} />
  </main>
}

// ---------------- weekly hours (top of the Progress page) ----------------
export function IronHours() {
  const { endurance } = useData()
  const { start, current } = useIron()
  const data = useMemo(() => {
    const out: { label: string; v: number }[] = []
    for (let wk = Math.max(1, current - 11); wk <= Math.max(1, Math.min(IRON_WEEKS, current)); wk++) {
      const ws = weekStart(wk, start)
      out.push({ label: `${ws.getDate()}/${ws.getMonth() + 1}`, v: endurance.filter(e => e.week === wk).reduce((a, e) => a + (e.minutes ?? 0), 0) / 60 })
    }
    return out
  }, [endurance, current, start])
  const totals = SPORTS.map(s => ({ s, km: endurance.filter(e => e.sport === s).reduce((a, e) => a + (e.distance_km ?? 0), 0),
    h: endurance.filter(e => e.sport === s).reduce((a, e) => a + (e.minutes ?? 0), 0) / 60 }))
  return <>
    <section className="section"><h2>Swim, bike and run hours by week</h2>
      <div className="card card-pad"><Bars data={data.map(d => ({ ...d, v: Math.round(d.v * 10) / 10 }))} /></div></section>
    {current >= 1 && current <= IRON_WEEKS && <section className="section"><h2>This week</h2><WeekHours week={current} /></section>}
    <section className="section"><h2>Since the plan started</h2>
      <div className="card"><table className="tbl"><thead><tr><th>Sport</th><th className="r">Hours</th><th className="r">Distance</th></tr></thead><tbody>
        {totals.map(t => <tr key={t.s}><td style={{ fontWeight: 700 }}>{SPORT_NAME[t.s]}</td><td className="r">{t.h.toFixed(1)}</td>
          <td className="r">{t.s === 'swim' ? `${(t.km).toFixed(1)} km` : `${Math.round(t.km)} km`}</td></tr>)}
      </tbody></table></div></section>
  </>
}
