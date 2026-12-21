import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FEELINGS, Icon, PlateView, Sheet, Toast, useData, useToast } from '../components'
import { api, uid, type SetRow } from '../lib/api'
import { clearDraft, loadDraft, saveDraft, type Draft, type SetDraft } from '../lib/draft'
import { iso, restAfter, restLabel, type Ex, type Group } from '../lib/program'
import { bestE1rm, canonical, e1rm, isBarbell, lastTime, topOfRange, unitOf, usesWeight, type Suggestion } from '../lib/loads'
import { gymSource, type GymSource } from '../lib/source'

const WARMUP = ['5 min bike, rower or skipping', 'Hips and ankles: lunges, leg swings, ankle rocks', 'Glutes and adductors: band walks, Copenhagen hold 10 s', 'Ramp-up sets on your first lift']
const LETTERS = 'ABCDEFGH'
const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')))

function freshDraft(week: number, key: string, title: string, phase: string, groups: Group[], src: GymSource): Draft {
  const sets: Record<string, SetDraft[]> = {}
  groups.forEach((g, gi) => g.ex.forEach((ex, ei) => {
    const { sets: n } = src.prescription(ex, week)
    sets[`${gi}-${ei}`] = Array.from({ length: n }, () => ({ kg: '', reps: '', done: false }))
  }))
  return { id: uid(), week, key, title, phase, date: iso(new Date()), startedAt: new Date().toISOString(), sets, notes: {}, warmup: WARMUP.map(() => false) }
}

// one short beep when rest ends (sound only works after you've tapped something)
let audio: AudioContext | null = null
function beep() {
  try {
    audio = audio ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    const o = audio.createOscillator(), g = audio.createGain()
    o.frequency.value = 880; g.gain.setValueAtTime(0.0001, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.5); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.55)
  } catch { /* no audio */ }
  navigator.vibrate?.([120, 80, 120])
}

// Wait for the profile so the right program's session is picked before the draft is created.
export default function Workout() {
  const { ready } = useData()
  if (!ready) return <main className="page"><div className="card card-pad muted">Loading…</div></main>
  return <WorkoutScreen />
}

function WorkoutScreen() {
  const { week: wParam, key = '' } = useParams()
  const week = Number(wParam)
  const nav = useNavigate()
  const { profile, maxes, history, reload } = useData()
  const src = useMemo(() => gymSource(profile), [profile])
  const def = src.def(week, key)
  const ph = src.phase(week)
  const phase = ph.key
  const existing = loadDraft()
  const conflict = !!existing && !(existing.week === week && existing.key === key)
  const [draft, setDraft] = useState<Draft | null>(() => (def && existing && !conflict ? existing : def && !existing ? freshDraft(week, key, def.name, phase, def.groups, src) : null))
  const [toast, toastGold, show] = useToast()
  const [timer, setTimer] = useState<{ end: number; total: number } | null>(null)
  const [now, setNow] = useState(Date.now())
  const [plates, setPlates] = useState<number | null>(null)
  const [finish, setFinish] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [feeling, setFeeling] = useState('good')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [openNote, setOpenNote] = useState<string | null>(null)
  const firedRef = useRef(false)

  useEffect(() => { if (draft) saveDraft(draft) }, [draft])
  useEffect(() => {
    if (!timer) return
    const t = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [timer])
  const left = timer ? Math.max(0, Math.ceil((timer.end - now) / 1000)) : 0
  useEffect(() => {
    if (timer && left === 0 && !firedRef.current) { firedRef.current = true; beep(); window.setTimeout(() => setTimer(null), 2500) }
  }, [left, timer])

  const rows = useMemo(() => {
    if (!def) return []
    return def.groups.map((g, gi) => g.ex.map((ex, ei) => {
      const presc = src.prescription(ex, week)
      return { g, gi, ex, ei, id: `${gi}-${ei}`, presc, sug: src.suggest(ex, week, maxes, history), last: lastTime(ex.name, history), best: bestE1rm(ex.name, history) }
    }))
  }, [def, week, src, maxes, history])

  if (!def) return <main className="page"><Link to="/" className="btn ghost" style={{ alignSelf: 'flex-start' }}><Icon name="back" /> Today</Link><div className="empty">That session isn't in the program.</div></main>
  if (!draft) return <main className="page">
    <Link to="/" className="btn ghost" style={{ alignSelf: 'flex-start' }}><Icon name="back" /> Today</Link>
    <div className="card card-pad stack"><h3>Another workout is open</h3>
      <p className="muted" style={{ margin: 0 }}><b>{existing?.title}</b> from {existing?.date} hasn't been finished. Finish it first, or discard it to start {def.name}.</p>
      <Link to={`/workout/${existing?.week}/${existing?.key}`} className="btn primary">Go to {existing?.title}</Link>
      <button className="btn danger" onClick={() => { clearDraft(); setDraft(freshDraft(week, key, def.name, phase, def.groups, src)) }}>Discard it and start {def.name}</button>
    </div></main>

  const all = Object.values(draft.sets).flat()
  const doneCount = all.filter(s => s.done).length

  const update = (id: string, i: number, patch: Partial<SetDraft>) =>
    setDraft(d => d && ({ ...d, sets: { ...d.sets, [id]: d.sets[id].map((s, j) => (j === i ? { ...s, ...patch } : s)) } }))

  const tick = (r: (typeof rows)[number][number], i: number) => {
    const cur = draft.sets[r.id][i]
    if (cur.done) { update(r.id, i, { done: false, pr: false }); return }
    const kg = cur.kg !== '' ? cur.kg : r.sug.kg != null && usesWeight(r.ex) ? String(r.sug.kg) : ''
    const reps = cur.reps !== '' ? cur.reps : String(topOfRange(r.presc.reps) ?? '')
    const k = num(kg), n = num(reps)
    let pr = false
    if (k && n && unitOf(r.presc.reps) === 'reps') {
      // best so far: history plus anything already ticked today for the same lift
      let best = r.best
      for (const rr of rows.flat()) if (canonical(rr.ex.name) === canonical(r.ex.name))
        draft.sets[rr.id].forEach((s, j) => { if (s.done && !(rr.id === r.id && j === i)) { const a = num(s.kg), b = num(s.reps); if (a && b) best = Math.max(best, e1rm(a, b)) } })
      const est = e1rm(k, n)
      if (best > 0 && est > best + 0.05) { pr = true; show(`New PR · ${r.ex.name} ${k} × ${n} (est. 1RM ${Math.round(est)} kg)`, true) }
    }
    update(r.id, i, { kg, reps, done: true, pr })
    const secs = restAfter(r.g, r.ei)
    if (secs > 0) { firedRef.current = false; setTimer({ end: Date.now() + secs * 1000, total: secs }); setNow(Date.now()) }
    // unlock audio on this tap so the end-of-rest beep can play
    try { audio = audio ?? new AudioContext(); void audio.resume() } catch { /* ignore */ }
  }

  const addSet = (id: string) => setDraft(d => d && ({ ...d, sets: { ...d.sets, [id]: [...d.sets[id], { kg: '', reps: '', done: false }] } }))

  const save = async () => {
    setSaving(true)
    try {
      const sets: SetRow[] = []
      rows.flat().forEach((r, ord) => {
        let n = 0
        draft.sets[r.id].forEach(s => {
          if (!s.done) return
          n += 1
          sets.push({ id: uid(), session_id: draft.id, exercise: r.ex.name, ord, set_no: n, target: `${r.presc.sets} × ${r.presc.reps}`,
            reps: num(s.reps), kg: usesWeight(r.ex) ? num(s.kg) : null, done: true, note: n === 1 ? draft.notes[r.id] || null : null, volume_override: null, pr: !!s.pr })
        })
      })
      await api.saveSession({ id: draft.id, date: draft.date, week: draft.week, session_key: draft.key, title: draft.title, phase: draft.phase,
        feeling, notes: notes || null, status: 'done', source: 'app', started_at: draft.startedAt, finished_at: new Date().toISOString() }, sets)
      clearDraft(); await reload(); nav(`/session/${draft.id}?new=1`, { replace: true })
    } catch (e) { show(`Couldn't save: ${(e as Error).message}. Your sets are still here, try again.`); setSaving(false) }
  }

  const mins = Math.max(0, Math.round((Date.now() - new Date(draft.startedAt).getTime()) / 60000))

  return <main className={`page${timer ? ' with-timer' : ''}`}>
    <Toast msg={toast} gold={toastGold} />
    <div className="row between">
      <Link to="/" className="btn ghost" style={{ paddingLeft: 0 }}><Icon name="back" /> Today</Link>
      <button className="btn ghost" style={{ color: 'var(--muted)' }} onClick={() => setDiscard(true)}>Discard</button>
    </div>
    <header className="banner">
      <div><div className="eyebrow">Week {week} · {mins} min</div><h1>{def.name}</h1><div className="muted small">{def.sub}</div></div>
      <span className="phase-pill" style={{ background: ph.color }}>{ph.name}</span>
    </header>
    <div className="stack" style={{ gap: 6 }}>
      <div className="progress" aria-hidden="true"><div style={{ width: `${(doneCount / Math.max(1, all.length)) * 100}%` }} /></div>
      <div className="muted small num">{doneCount} of {all.length} sets logged</div>
    </div>

    <details className="card" open={!draft.warmup.every(Boolean) && doneCount === 0}>
      <summary className="card-pad row between" style={{ listStyle: 'none', cursor: 'pointer' }}>
        <span><b>Warm-up</b> <span className="muted small">about 8 min</span></span>
        <span className="muted small num">{draft.warmup.filter(Boolean).length}/{WARMUP.length}</span>
      </summary>
      <div className="list" style={{ borderTop: '1px solid var(--line)' }}>
        {WARMUP.map((w, i) => <label key={i} className="row" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={draft.warmup[i]} onChange={e => setDraft(d => d && ({ ...d, warmup: d.warmup.map((x, j) => (j === i ? e.target.checked : x)) }))} style={{ width: 20, height: 20, accentColor: 'var(--good)' }} />
          <span className="small">{w}</span></label>)}
      </div>
    </details>

    {rows.map((grp, gi) => {
      const g = def.groups[gi]
      return <section className="group" key={gi} aria-label={`Block ${LETTERS[gi]}`}>
        <div className="group-head"><h2>{LETTERS[gi]} · {g.ex.length > 1 ? (g.kind === 'ci' ? 'Circuit' : g.kind === 'ct' ? 'Contrast' : 'Superset') : g.ex[0].t === 'm' ? 'Main lift' : 'Straight sets'}</h2>
          <span className={`tag${g.kind === 'ct' ? ' ct' : ''}`}>{restLabel(g).replace(/^(Superset|Contrast|Circuit) · /, '')}</span></div>
        {grp.map(r => <ExerciseCard key={r.id} r={r} letter={LETTERS[gi] + (g.ex.length > 1 ? r.ei + 1 : '')} sets={draft.sets[r.id]}
          note={draft.notes[r.id] ?? ''} noteOpen={openNote === r.id} onNoteOpen={() => setOpenNote(r.id)}
          onNote={v => setDraft(d => d && ({ ...d, notes: { ...d.notes, [r.id]: v } }))}
          onChange={(i, p) => update(r.id, i, p)} onTick={i => tick(r, i)} onAdd={() => addSet(r.id)} onPlates={setPlates} />)}
      </section>
    })}

    <button className="btn primary block" onClick={() => setFinish(true)} disabled={doneCount === 0}>Finish workout</button>

    {timer && <div className={`timer${left === 0 ? ' done' : ''}`} role="timer" aria-live="polite">
      <div className="timer-inner">
        <div className="grow">
          <div className="row" style={{ gap: 12 }}><span className="t">{left === 0 ? 'Go' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</span>
            <span className="small" style={{ opacity: .8 }}>{left === 0 ? 'Next set' : 'Rest'}</span></div>
          <div className="timer-bar"><div style={{ width: `${(left / timer.total) * 100}%` }} /></div>
        </div>
        <button onClick={() => setTimer(t => t && { ...t, end: t.end - 15000 })}>−15</button>
        <button onClick={() => setTimer(t => t && { end: t.end + 15000, total: t.total + 15 })}>+15</button>
        <button onClick={() => setTimer(null)} aria-label="Skip rest"><Icon name="x" size={18} /></button>
      </div></div>}

    <Sheet open={plates != null} onClose={() => setPlates(null)} label="Plates">
      <div className="row between"><h3>{plates} kg</h3><button className="icon-btn" onClick={() => setPlates(null)} aria-label="Close"><Icon name="x" /></button></div>
      {plates != null && <PlateView kg={plates} bar={profile.bar_kg} />}
      <p className="muted tiny" style={{ margin: 0 }}>Trap bar: use a {profile.trap_bar_kg} kg bar. Change bar weights in Settings.</p>
      {plates != null && <PlateView kg={plates} bar={profile.trap_bar_kg} />}
    </Sheet>

    <Sheet open={finish} onClose={() => setFinish(false)} label="Finish workout">
      <h3>Finish {def.name}</h3>
      <div className="muted small num">{doneCount} sets · {mins} min{doneCount < all.length ? ` · ${all.length - doneCount} sets not ticked won't be saved` : ''}</div>
      <label className="f">How did it feel?
        <div className="seg">{FEELINGS.map(f => <button key={f.key} aria-pressed={feeling === f.key} onClick={() => setFeeling(f.key)}>{f.label}</button>)}</div></label>
      <label className="f">Notes<textarea className="note-input" rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Sleep, niggles, anything worth remembering" /></label>
      <button className="btn primary block" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save workout'}</button>
    </Sheet>

    <Sheet open={discard} onClose={() => setDiscard(false)} label="Discard workout">
      <h3>Discard this workout?</h3>
      <p className="muted" style={{ margin: 0 }}>The {doneCount} sets you've ticked will be deleted.</p>
      <button className="btn danger block" onClick={() => { clearDraft(); nav('/', { replace: true }) }}>Discard workout</button>
      <button className="btn block" onClick={() => setDiscard(false)}>Keep going</button>
    </Sheet>
  </main>
}

interface RowInfo { g: Group; gi: number; ex: Ex; ei: number; id: string; presc: { sets: number; reps: string }; sug: Suggestion; last: ReturnType<typeof lastTime>; best: number }
function ExerciseCard({ r, letter, sets, onChange, onTick, onAdd, onPlates, note, noteOpen, onNote, onNoteOpen }: {
  r: RowInfo; letter: string; sets: SetDraft[]; onChange: (i: number, p: Partial<SetDraft>) => void; onTick: (i: number) => void; onAdd: () => void
  onPlates: (kg: number) => void; note: string; noteOpen: boolean; onNote: (v: string) => void; onNoteOpen: () => void
}) {
  const weighted = usesWeight(r.ex)
  const unit = unitOf(r.presc.reps)
  const top = topOfRange(r.presc.reps)
  const complete = sets.length > 0 && sets.every(s => s.done)
  const lastStr = r.last.map(h => `${h.kg != null ? `${h.kg}×` : ''}${h.reps ?? '–'}`).join(' · ')
  const anyKg = sets.map(s => num(s.kg)).find(v => v) ?? r.sug.kg
  return <article className={`card ex${complete ? ' complete' : ''}`}>
    <div className="ex-head">
      <div className="ex-title"><span className="lab">{letter}</span><span className={`name${r.ex.t === 'm' ? ' main-lift' : ''}`}>{r.ex.name}</span>
        {weighted && isBarbell(r.ex.name) && anyKg ? <button className="icon-btn" style={{ width: 36, height: 36 }} onClick={() => onPlates(anyKg)} aria-label="Plates"><Icon name="plates" size={18} /></button> : null}
      </div>
      <div className="target">
        <span style={{ fontWeight: 800 }} className="num">{r.presc.sets} × {r.presc.reps}</span>
        {weighted && r.sug.kg != null && <span className="kgbig num">{r.sug.kg} kg</span>}
        {weighted && r.sug.why && <span className="muted tiny">{r.sug.why}</span>}
      </div>
      {r.ex.cue && <div className="small muted">{r.ex.cue}</div>}
      {lastStr && <div className="last num">Last time: {lastStr}</div>}
    </div>
    <div className={`sets${weighted ? '' : ' nokg'}`}>
      <span className="h" style={{ textAlign: 'center' }}>Set</span>{weighted && <span className="h">kg</span>}<span className="h">{unit === 'reps' ? 'Reps' : unit === 'sec' ? 'Seconds' : 'Metres'}</span><span />
      {sets.map((s, i) => <div key={i} style={{ display: 'contents' }} className={s.done ? 'set-done' : ''}>
        <span className="no">{i + 1}{s.pr && <span className="pr-badge">PR</span>}</span>
        {weighted && <input className="field" inputMode="decimal" type="number" step="0.5" value={s.kg} placeholder={r.sug.kg != null ? String(r.sug.kg) : 'kg'}
          onChange={e => onChange(i, { kg: e.target.value })} aria-label={`Set ${i + 1} kg`} style={s.done ? { background: 'var(--good-soft)', borderColor: 'transparent' } : undefined} />}
        <input className="field" inputMode="numeric" type="number" value={s.reps} placeholder={top != null ? String(top) : ''}
          onChange={e => onChange(i, { reps: e.target.value })} aria-label={`Set ${i + 1} ${unit}`} style={s.done ? { background: 'var(--good-soft)', borderColor: 'transparent' } : undefined} />
        <button className={`tick${s.done ? ' on' : ''}`} onClick={() => onTick(i)} aria-label={s.done ? `Untick set ${i + 1}` : `Log set ${i + 1}`} aria-pressed={s.done}><Icon name="check" size={22} stroke={3} /></button>
      </div>)}
    </div>
    <div className="row between" style={{ padding: '0 14px 12px' }}>
      <button className="btn ghost small" onClick={onAdd}><Icon name="plus" size={16} /> Set</button>
      {!noteOpen && !note ? <button className="btn ghost small" onClick={onNoteOpen}>Add note</button> : null}
    </div>
    {(noteOpen || note) && <div style={{ padding: '0 14px 14px' }}><textarea className="note-input" rows={2} value={note} onChange={e => onNote(e.target.value)} placeholder="Note for next time" aria-label="Note" /></div>}
  </article>
}
