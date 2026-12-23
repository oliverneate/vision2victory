import { PLAN, type Ex } from './program'

export type MaxLift = 'squat' | 'bench' | 'deadlift' | 'ohp' | 'clean'
export const MAX_LIFTS: { key: MaxLift; name: string }[] = [
  { key: 'squat', name: 'Back squat' }, { key: 'bench', name: 'Bench press' }, { key: 'deadlift', name: 'Deadlift' },
  { key: 'ohp', name: 'Overhead press' }, { key: 'clean', name: 'Hang power clean' },
]
export type Maxes = Partial<Record<MaxLift, number>>

// Names used by the old app and the program, grouped so history follows each lift.
const ALIASES: string[][] = [
  ['Back squat', 'Back squat (TM 110kg)', 'Back or front squat', 'Box squat'],
  ['Bench press', 'Bench press (TM 90kg)'],
  ['Trap bar deadlift', 'Trap bar deadlift (TM 160kg)'],
  ['DB lateral raise', 'Lateral raise'],
  ['Hammer curl', 'DB hammer curl'],
  ['Triceps rope pushdown', 'Rope pushdown', 'Rope triceps pushdown', 'Cable triceps pushdown', 'Cable pushdown'],
  ['Cable lateral raise', 'Cable or lean-away lateral raise'],
  ['Cable overhead triceps extension', 'Overhead cable extension', 'Overhead cable triceps extension'],
  ['Bulgarian split squat', 'Rear-foot elevated split squat', 'Loaded split squat', 'Split squat'],
  ['Single-arm dumbbell row', 'Single-arm DB row'],
  ['Landmine press', 'Half-kneeling landmine press'],
  ['Seated calf raise', 'Bent-knee calf raise', 'Bent-knee calf raise (heavy)'],
  ['Standing calf raise', 'Straight-knee calf raise (heavy)', 'Straight-knee calf raise', 'Calf raise', 'Calf raise (heavy)'],
  ['Weighted chin-up', 'Chin-up (assisted if needed)', 'Chin-up', 'Weighted pull-up'],
  ['Med ball chest pass', 'Med ball chest pass (wall)', 'Med ball chest pass (to wall)'],
  ['Med ball rotational throw', 'Rotational med ball throw'],
  ['Barbell push press', 'Push press'],
  ['Hip thrust', 'Hip thrust (explosive)'],
  ['Pallof press', 'Pallof press with rotation'],
  ['Farmer carry', 'Suitcase carry'],
]
const CANON = new Map<string, string>()
ALIASES.forEach(g => g.forEach(n => CANON.set(n.toLowerCase(), g[0])))
export function canonical(name: string) { return CANON.get(name.trim().toLowerCase()) ?? name.trim() }

const BODYWEIGHT = /jump|hop|bound|landing|pogo|sprint|cut and stick|plank|nordic|dead bug|ab wheel|push-up|inverted row|tibialis/i
export function usesWeight(ex: Ex) { return !BODYWEIGHT.test(ex.name) || /trap bar jump/i.test(ex.name) }
export function unitOf(reps: string): 'reps' | 'sec' | 'm' {
  if (/\bs\b|\bs\//.test(reps) || /\d\s*s(\/|$)/.test(reps)) return 'sec'
  if (/\bm\b/.test(reps)) return 'm'
  return 'reps'
}
export function topOfRange(reps: string): number | null {
  if (/max|amrap/i.test(reps)) return null // effort targets like "2 short of max" have no fixed rep count
  const m = reps.match(/(\d+)(?:\s*-\s*(\d+))?/); if (!m) return null
  return Number(m[2] ?? m[1])
}

export const round = (kg: number, step = 2.5) => Math.round(kg / step) * step
export const e1rm = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30))

// Main lifts follow a % of the relevant max each week.
export const MAIN: Record<string, { basis: MaxLift; factor: number; table?: 'clean' }> = {
  'Back squat': { basis: 'squat', factor: 1 }, 'Back or front squat': { basis: 'squat', factor: 1 }, 'Box squat': { basis: 'squat', factor: 1 },
  'Bench press': { basis: 'bench', factor: 1 },
  'Trap bar deadlift': { basis: 'deadlift', factor: 1.06 },
  'Barbell push press': { basis: 'ohp', factor: 1.15 },
  'Hang power clean': { basis: 'clean', factor: 1, table: 'clean' },
}
const PCT: Record<string, number[]> = {
  // by week 1..22 (null weeks fall back to history)
  main: [65, 67.5, 70, 62.5, 70, 72.5, 72.5, 62.5, 0, 0, 75, 80, 85, 75, 82.5, 87.5, 82.5, 85, 87.5, 80, 85, 80],
  clean: [65, 67.5, 70, 62.5, 70, 72.5, 72.5, 62.5, 65, 65, 70, 75, 80, 70, 77.5, 82.5, 75, 80, 82.5, 77.5, 75, 70],
}
const PEAK_PCT: Record<string, number> = { 'Box squat': 80, 'Bench press': 80, 'Trap bar deadlift': 75, 'Hang power clean': 70 }

export interface Suggestion { kg: number | null; why: string; up?: boolean }
export interface HistSet { date: string; exercise: string; kg: number | null; reps: number | null; set_no: number; session_id: string }

export function suggest(ex: Ex, week: number, maxes: Maxes, history: HistSet[]): Suggestion {
  if (!usesWeight(ex)) return { kg: null, why: '' }
  const main = MAIN[ex.name]
  const { kind } = PLAN[week - 1]
  if (main && maxes[main.basis]) {
    const pct = kind === 'pk' ? (PEAK_PCT[ex.name] ?? 75) : PCT[main.table ?? 'main'][week - 1]
    if (pct) {
      const ref = (maxes[main.basis] as number) * main.factor
      return { kg: round(ref * pct / 100), why: `${pct}% of ${Math.round(ref)}` }
    }
  }
  return fromHistory(ex, history)
}

// Last time's top weight, nudged up if every set hit the top of the range.
export function fromHistory(ex: Ex, history: HistSet[]): Suggestion {
  if (!usesWeight(ex)) return { kg: null, why: '' }
  const key = canonical(ex.name)
  const mine = history.filter(h => canonical(h.exercise) === key && h.kg != null)
  if (!mine.length) return { kg: null, why: 'Pick a weight with 2 reps to spare' }
  const lastDate = mine.reduce((a, h) => (h.date > a ? h.date : a), '')
  const last = mine.filter(h => h.date === lastDate)
  const top = Math.max(...last.map(h => h.kg as number))
  const target = topOfRange(ex.reps)
  const allHit = target != null && last.length >= 2 && last.every(h => (h.reps ?? 0) >= target)
  if (allHit) {
    const step = top < 15 ? 1 : 2.5
    return { kg: top + step, why: `Up from ${top} kg: you hit every rep last time`, up: true }
  }
  return { kg: top, why: `Last time ${top} kg` }
}

export function lastTime(name: string, history: HistSet[]): HistSet[] {
  const key = canonical(name)
  const mine = history.filter(h => canonical(h.exercise) === key)
  if (!mine.length) return []
  const lastDate = mine.reduce((a, h) => (h.date > a ? h.date : a), '')
  return mine.filter(h => h.date === lastDate).sort((a, b) => a.set_no - b.set_no)
}

export function bestE1rm(name: string, history: HistSet[]): number {
  const key = canonical(name)
  let best = 0
  for (const h of history) if (canonical(h.exercise) === key && h.kg && h.reps) best = Math.max(best, e1rm(h.kg, h.reps))
  return best
}
export function bestKg(name: string, history: HistSet[]): number {
  const key = canonical(name)
  let best = 0
  for (const h of history) if (canonical(h.exercise) === key && h.kg) best = Math.max(best, h.kg)
  return best
}

// ---------- plates ----------
const BARBELL = /squat|bench press|deadlift|rdl|romanian|row|push press|clean|hip thrust|good morning/i
export function isBarbell(name: string) { return BARBELL.test(name) && !/dumbbell|db |split squat|single-leg|single-arm|goblet/i.test(name) }
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
export function plates(total: number, bar: number): { perSide: number[]; leftover: number } {
  let side = (total - bar) / 2
  const out: number[] = []
  if (side <= 0) return { perSide: [], leftover: 0 }
  for (const p of PLATES) while (side >= p - 1e-9) { out.push(p); side -= p }
  return { perSide: out, leftover: Math.round(side * 2 * 100) / 100 }
}
