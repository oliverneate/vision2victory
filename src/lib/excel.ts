// Excel import and export. The spreadsheet library only loads when you use these.
import { api, uid, type SessionRow, type SetRow } from './api'
import { MAX_LIFTS, type MaxLift } from './loads'
import { DEFAULT_START, parseDate, weekOf } from './program'

type Cell = string | number | boolean | Date | null | undefined
const FEEL: Record<string, string> = { great: 'great', good: 'good', ok: 'ok', okay: 'ok', rough: 'rough', tough: 'rough', bad: 'rough' }
const feelKey = (v: Cell) => { if (!v) return null; const w = String(v).toLowerCase().match(/[a-z]+/g)?.pop() ?? ''; return FEEL[w] ?? null }
const n = (v: Cell) => { if (v === null || v === undefined || v === '') return null; const x = Number(String(v).replace(',', '.')); return Number.isFinite(x) ? x : null }
const s = (v: Cell) => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim())
function isoDate(v: Cell): string | null {
  if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 864e5)); return d.toISOString().slice(0, 10) }
  const t = String(v ?? '').trim()
  let m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/)
  if (m) { const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]); return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null
}
const norm = (h: Cell) => String(h ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
function pick(row: Record<string, Cell>, ...names: string[]) { for (const k of names) if (row[k] !== undefined) return row[k]; return undefined }

export interface ImportPlan {
  sessions: { s: SessionRow; sets: SetRow[] }[]; skipped: number; sets: number; from: string | null; to: string | null
  maxes: { lift: MaxLift; kg: number; tested_on: string; note: string | null }[]; sheet: string
}

export async function readWorkbook(file: File, existing: SessionRow[], programStart = DEFAULT_START): Promise<ImportPlan> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true })
  // Our own export uses a "Sets" sheet; the old app's export uses "Workout History". Otherwise use the first sheet with a Date + Exercise header.
  const candidates = ['Sets', 'Workout History', ...wb.SheetNames]
  let sheetName = '', rows: Record<string, Cell>[] = []
  for (const name of candidates) {
    const ws = wb.Sheets[name]; if (!ws) continue
    const raw = XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, blankrows: false, raw: true })
    const hi = raw.findIndex(r => r.some(c => norm(c) === 'date') && r.some(c => norm(c) === 'exercise'))
    if (hi < 0) continue
    const head = raw[hi].map(norm)
    rows = raw.slice(hi + 1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])))
    sheetName = name; break
  }
  if (!sheetName) throw new Error("Couldn't find a sheet with Date and Exercise columns.")

  const have = new Set(existing.map(e => `${e.date}|${e.title.toLowerCase()}`))
  const groups = new Map<string, { s: SessionRow; sets: SetRow[] }>()
  let skipped = 0
  for (const r of rows) {
    const date = isoDate(pick(r, 'date')); const exercise = s(pick(r, 'exercise'))
    if (!date || !exercise) continue
    const title = s(pick(r, 'session', 'workout', 'title')) ?? 'Workout'
    const key = `${date}|${title.toLowerCase()}`
    if (have.has(key)) { skipped++; continue }
    let g = groups.get(key)
    if (!g) {
      const wk = weekOf(parseDate(date), programStart)
      g = { s: { id: uid(), date, week: wk >= 1 && wk <= 22 ? wk : null, session_key: null, title, phase: null, feeling: feelKey(pick(r, 'feeling')),
        notes: s(pick(r, 'sessionnotes')), status: 'done', source: 'import', started_at: null, finished_at: null }, sets: [] }
      groups.set(key, g)
    }
    const kg = n(pick(r, 'kg', 'weightkg', 'topweightkg', 'weight')); const reps = n(pick(r, 'reps', 'topreps'))
    const prevSame = g.sets.filter(x => x.exercise === exercise).length
    const ordIdx = prevSame ? g.sets.find(x => x.exercise === exercise)!.ord : new Set(g.sets.map(x => x.exercise)).size
    g.sets.push({ id: uid(), session_id: g.s.id, exercise, ord: ordIdx, set_no: n(pick(r, 'set')) ?? prevSame + 1, target: s(pick(r, 'target')),
      reps, kg, done: true, note: s(pick(r, 'note', 'notes')), volume_override: sheetName === 'Sets' ? null : n(pick(r, 'volumekg', 'volume')), pr: String(pick(r, 'pr') ?? '').toLowerCase() === 'yes' })
  }

  // Tested maxes, if the file has a "Maxes" sheet from our export
  const maxes: ImportPlan['maxes'] = []
  const mws = wb.Sheets['Maxes']
  if (mws) for (const r of XLSX.utils.sheet_to_json<Record<string, Cell>>(mws, { raw: true })) {
    const name = String(r['Lift'] ?? '').toLowerCase(); const lift = MAX_LIFTS.find(l => l.name.toLowerCase() === name || l.key === name)?.key
    const kg = n(r['1RM (kg)']); const d = isoDate(r['Tested'])
    if (lift && kg && d) maxes.push({ lift, kg, tested_on: d, note: s(r['Note']) })
  }

  const list = [...groups.values()].sort((a, b) => a.s.date.localeCompare(b.s.date))
  return { sessions: list, skipped, sets: list.reduce((a, g) => a + g.sets.length, 0), from: list[0]?.s.date ?? null, to: list[list.length - 1]?.s.date ?? null, maxes, sheet: sheetName }
}

export async function runImport(plan: ImportPlan, existingMaxes: { lift: string; tested_on: string; kg: number }[], onProgress: (done: number) => void) {
  let i = 0
  for (const g of plan.sessions) { await api.saveSession(g.s, g.sets); onProgress(++i) }
  for (const m of plan.maxes) if (!existingMaxes.some(e => e.lift === m.lift && e.tested_on === m.tested_on && Number(e.kg) === m.kg)) await api.addMax(m)
}

export async function exportWorkbook() {
  const XLSX = await import('xlsx')
  const [sessions, maxes] = await Promise.all([api.listSessions(), api.listMaxes()])
  const done = sessions.filter(x => x.status === 'done').sort((a, b) => a.date.localeCompare(b.date))
  const setRows: (string | number | null)[][] = [['Date', 'Week', 'Session', 'Exercise', 'Set', 'kg', 'Reps', 'Target', 'Note', 'PR', 'Feeling', 'Session notes']]
  const sessRows: (string | number | null)[][] = [['Date', 'Week', 'Session', 'Sets', 'Volume (kg)', 'Feeling', 'Minutes', 'Notes', 'Source']]
  const pretty = (d: string) => { const [y, m, dd] = d.split('-'); return `${dd}/${m}/${y}` }
  for (const x of done) {
    const sets = await api.sessionSets(x.id)
    const vol = sets.reduce((a, r) => a + (r.volume_override ?? (r.kg ?? 0) * (r.reps ?? 0)), 0)
    const mins = x.started_at && x.finished_at ? Math.round((new Date(x.finished_at).getTime() - new Date(x.started_at).getTime()) / 60000) : null
    sessRows.push([pretty(x.date), x.week, x.title, sets.length, Math.round(vol), x.feeling, mins, x.notes, x.source])
    sets.forEach((r, i) => setRows.push([pretty(x.date), x.week, x.title, r.exercise, r.set_no, r.kg, r.reps, r.target, r.note, r.pr ? 'Yes' : null,
      i === 0 ? x.feeling : null, i === 0 ? x.notes : null]))
  }
  const maxRows: (string | number | null)[][] = [['Lift', '1RM (kg)', 'Tested', 'Note'],
    ...maxes.map(m => [MAX_LIFTS.find(l => l.key === m.lift)?.name ?? m.lift, Number(m.kg), pretty(m.tested_on), m.note])]
  const wb = XLSX.utils.book_new()
  const add = (name: string, rows: (string | number | null)[][], widths: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = widths.map(w => ({ wch: w })); ws['!freeze'] = { xSplit: 0, ySplit: 1 }
    XLSX.utils.book_append_sheet(wb, ws, name)
  }
  add('Sets', setRows, [11, 6, 24, 30, 5, 7, 6, 12, 30, 5, 9, 30])
  add('Sessions', sessRows, [11, 6, 24, 6, 11, 9, 8, 30, 8])
  add('Maxes', maxRows, [22, 9, 11, 30])
  const today = new Date().toISOString().slice(0, 10)
  XLSX.writeFile(wb, `Vision2Victory ${today}.xlsx`)
  return { sessions: done.length, sets: setRows.length - 1 }
}
