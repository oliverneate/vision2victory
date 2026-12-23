// The Netball Peak Program: 22 weeks, 26 Oct 2026 → late March 2027.
export type ExType = 'p' | 'm' | 's' | 'a' | 'n' | 'x' // power, main, secondary, accessory, nordic, arms
export type GroupKind = 'ss' | 'ct' | 's' | 'ci' // superset, contrast, straight sets, circuit
export type PhaseKey = 'found' | 'xmas' | 'str' | 'pow' | 'taper'
export type WeekKind = 'b1' | 'b2' | 'b3' | 'dl' | 'lt' | 'xm' | 'mod' | 'tp' | 'pk'

export interface Ex { name: string; sets: number; reps: string; t: ExType; cue?: string }
export interface Group { kind: GroupKind; ex: Ex[] }
export interface SessionDef { key: string; name: string; sub: string; groups: Group[] }

const E = (name: string, sets: number, reps: string, t: ExType, cue?: string): Ex => ({ name, sets, reps, t, cue })
const S = (...ex: Ex[]): Group => ({ kind: 'ss', ex })
const C = (...ex: Ex[]): Group => ({ kind: 'ct', ex })
const X = (...ex: Ex[]): Group => ({ kind: 's', ex })
const CI = (...ex: Ex[]): Group => ({ kind: 'ci', ex })

export const PHASES: Record<PhaseKey, { name: string; color: string }> = {
  found: { name: 'Foundation', color: 'var(--p-found)' },
  xmas: { name: 'Christmas', color: 'var(--p-xmas)' },
  str: { name: 'Strength', color: 'var(--p-str)' },
  pow: { name: 'Power / speed', color: 'var(--p-pow)' },
  taper: { name: 'Taper', color: 'var(--p-taper)' },
}

export const PLAN: { phase: PhaseKey; kind: WeekKind }[] = [
  { phase: 'found', kind: 'b1' }, { phase: 'found', kind: 'b2' }, { phase: 'found', kind: 'b3' }, { phase: 'found', kind: 'dl' },
  { phase: 'found', kind: 'b2' }, { phase: 'found', kind: 'b3' }, { phase: 'found', kind: 'b3' }, { phase: 'found', kind: 'lt' },
  { phase: 'xmas', kind: 'xm' }, { phase: 'xmas', kind: 'xm' },
  { phase: 'str', kind: 'b1' }, { phase: 'str', kind: 'b2' }, { phase: 'str', kind: 'b3' }, { phase: 'str', kind: 'dl' },
  { phase: 'str', kind: 'b2' }, { phase: 'str', kind: 'b3' },
  { phase: 'pow', kind: 'b1' }, { phase: 'pow', kind: 'b2' }, { phase: 'pow', kind: 'b3' }, { phase: 'pow', kind: 'mod' },
  { phase: 'taper', kind: 'tp' }, { phase: 'taper', kind: 'pk' },
]
export const TOTAL_WEEKS = PLAN.length

export const KIND_LABEL: Partial<Record<WeekKind, string>> = {
  dl: 'Deload', lt: 'Lighter week', tp: 'Taper', pk: 'Tournament week', mod: 'Moderate week',
}

export const NOTES: Record<PhaseKey, Partial<Record<WeekKind, string>>> = {
  found: {
    b1: 'First week. Learn each movement, find working weights, and expect soreness from the Nordics.',
    b2: 'Full sets on everything. Small weight increases where last week felt easy.',
    b3: 'Push the main lifts a little closer to your limit. Add load wherever you hit the top of the range.',
    dl: 'Deload. Same weights, fewer sets. You should leave feeling fresh.',
    lt: 'Lighter week before Christmas. Keep the movements sharp and recover.',
  },
  xmas: { xm: 'Christmas break. Two short full-body sessions this week. Keep it moderate and enjoy the time off.' },
  str: {
    b1: 'Strength block starts. Main lifts at about 75%. Smooth, not a test.',
    b2: 'Build the main lifts. Stick to the rest times; the superset partner is part of your rest.',
    b3: 'Heaviest week so far. If the cut has you flat, drop the last set, not the weight.',
    dl: 'Deload. Same feel as week 11 with fewer sets.',
  },
  pow: {
    b1: 'Power block. Contrast pairs: heavy set, 20-30 s, then the jump or throw. Move every rep fast.',
    b2: 'Build the jumps. Full rest between power sets. Stop if speed drops.',
    b3: 'Peak loading for the power block. Quality over volume.',
    mod: 'Volume eases off while intensity stays up. Taper starts next week.',
  },
  taper: {
    tp: 'Taper week 1. About 40% less volume, same weights and speed. Nothing new, nothing that makes you sore.',
    pk: 'Tournament week. Two short primers only, the last one at least 2-3 days before your first game.',
  },
}

export const EFFORT: Record<WeekKind, string> = {
  b1: 'Leave 3 reps in the tank', b2: 'Leave 2-3 reps in the tank', b3: 'Leave 1-2 reps in the tank',
  dl: 'Leave 4 reps in the tank', lt: 'Leave 3-4 reps in the tank', xm: 'Easy: 3-4 reps in the tank',
  mod: 'Heavy but crisp: 2 in the tank', tp: 'Same weights, 2-3 in the tank', pk: 'Light and fast',
}

const CLEAN_CUE = 'Catch high, every rep fast. End the set if bar speed drops'
const ARM_L1 = [E('DB lateral raise', 2, '12-15', 'x'), E('Hammer curl', 2, '10-12', 'x')]
const ARM_U1 = [E('Rear delt fly', 2, '15', 'x'), E('Triceps rope pushdown', 2, '12', 'x')]
const ARM_L2 = [E('Cable lateral raise', 2, '12-15/side', 'x'), E('EZ-bar curl', 2, '10-12', 'x')]
const ARM_AT = [E('Face pull', 2, '15', 'x'), E('Cable overhead triceps extension', 2, '12', 'x')]

const FOUND: SessionDef[] = [
  { key: 'lower-a', name: 'Lower A', sub: 'Squat and landings', groups: [
    S(E('Drop landing and stick', 3, '4', 'p', 'Land soft, knees over toes'), E('Lateral hop and stick', 3, '4/side', 'p')),
    S(E('Back or front squat', 4, '6-8', 'm'), E('Copenhagen plank', 3, '20 s/side', 'a')),
    S(E('Rear-foot elevated split squat', 3, '8/leg', 's'), E('Bent-knee calf raise', 3, '12-15', 'a')),
    CI(E('Nordic hamstring curl', 0, '', 'n'), E('Tibialis raise', 2, '15', 'a'), ...ARM_L1)] },
  { key: 'upper-a', name: 'Upper A', sub: 'Push and pull', groups: [
    X(E('Med ball chest pass', 3, '5', 'p')),
    S(E('Dumbbell bench press', 4, '8', 'm'), E('Chin-up (assisted if needed)', 4, '6-8', 'm')),
    S(E('Half-kneeling landmine press', 3, '8/side', 's'), E('Chest-supported row', 3, '10', 's')),
    CI(E('Pallof press', 3, '10/side', 'a'), E('Farmer carry', 3, '30 m', 'a'), ...ARM_U1)] },
  { key: 'lower-b', name: 'Lower B', sub: 'Clean, hinge and single leg', groups: [
    S(E('Countermovement jump', 3, '5', 'p'), E('Broad jump and stick', 3, '4', 'p')),
    X(E('Hang power clean', 3, '3', 'm', CLEAN_CUE)),
    S(E('Trap bar deadlift', 4, '5-6', 'm'), E('Side plank', 3, '30 s/side', 'a')),
    S(E('Single-leg RDL', 3, '8/leg', 's'), E('Lateral lunge', 3, '8/side', 's')),
    CI(E('Nordic hamstring curl', 0, '', 'n'), E('Straight-knee calf raise (heavy)', 3, '10-12', 'a'), ...ARM_L2)] },
  { key: 'athletic', name: 'Athletic', sub: 'Full body', groups: [
    S(E('Lateral bound and stick', 3, '4/side', 'p'), E('Med ball rotational throw', 3, '5/side', 'p')),
    S(E('Dumbbell push press', 4, '6', 'm'), E('Single-arm dumbbell row', 3, '10/side', 's')),
    S(E('Hip thrust', 3, '10', 's'), E('Dead bug', 3, '8/side', 'a')),
    CI(E('Copenhagen plank', 2, '20 s/side', 'a'), ...ARM_AT)] },
]

const XMAS: SessionDef[] = [
  { key: 'xmas-a', name: 'Session A', sub: 'Full body', groups: [
    X(E('Countermovement jump', 3, '4', 'p')),
    S(E('Goblet squat', 3, '8', 'm'), E('Push-up', 3, '12', 's')),
    S(E('Romanian deadlift', 3, '8', 'm'), E('Inverted row', 3, '10', 's')),
    CI(E('Nordic hamstring curl', 2, '4', 'a'), E('Copenhagen plank', 2, '20 s/side', 'a'), E('Calf raise', 2, '15', 'a'), ...ARM_L1)] },
  { key: 'xmas-b', name: 'Session B', sub: 'Full body', groups: [
    X(E('Lateral hop and stick', 3, '4/side', 'p')),
    X(E('Hang power clean', 3, '3', 'm', 'Light and crisp')),
    S(E('Split squat', 3, '8/leg', 'm'), E('Dumbbell bench press', 3, '10', 's')),
    S(E('Hip thrust', 3, '10', 'm'), E('Chin-up', 3, '2 short of max', 's', 'As many reps as you can, stopping when you have about 2 left')),
    CI(E('Side plank', 2, '30 s/side', 'a'), E('Tibialis raise', 2, '15', 'a'), ...ARM_U1)] },
]

const STR: SessionDef[] = [
  { key: 'lower-a', name: 'Lower A', sub: 'Heavy squat', groups: [
    S(E('Box jump', 4, '3', 'p', "Step down, don't jump down"), E('Lateral bound and stick', 3, '4/side', 'p')),
    S(E('Back squat', 5, '3-5', 'm'), E('Copenhagen plank', 3, '25 s/side', 'a')),
    S(E('Loaded split squat', 3, '6/leg', 's'), E('Bent-knee calf raise (heavy)', 4, '8', 'a')),
    CI(E('Nordic hamstring curl', 0, '', 'n'), E('Tibialis raise', 2, '15', 'a'), ...ARM_L1)] },
  { key: 'upper-a', name: 'Upper A', sub: 'Heavy push and pull', groups: [
    X(E('Plyo push-up', 4, '4', 'p')),
    S(E('Bench press', 5, '4-6', 'm'), E('Weighted chin-up', 4, '4-6', 'm')),
    S(E('Landmine press', 3, '6/side', 's'), E('Barbell row', 3, '8', 's')),
    CI(E('Pallof press', 3, '10/side', 'a'), E('Suitcase carry', 3, '30 m/side', 'a'), ...ARM_U1)] },
  { key: 'lower-b', name: 'Lower B', sub: 'Clean and heavy hinge', groups: [
    S(E('Countermovement jump', 3, '3', 'p'), E('Single-leg broad jump and stick', 3, '3/leg', 'p')),
    X(E('Hang power clean', 4, '3', 'm', 'Moderate-heavy. ' + CLEAN_CUE)),
    S(E('Trap bar deadlift', 4, '3-5', 'm'), E('Side plank with reach', 3, '30 s/side', 'a')),
    S(E('Single-leg RDL', 3, '6/leg', 's'), E('Step-up', 3, '6/leg', 's')),
    CI(E('Nordic hamstring curl', 0, '', 'n'), E('Straight-knee calf raise (heavy)', 4, '8', 'a'), ...ARM_L2)] },
  { key: 'athletic', name: 'Athletic', sub: 'Power intro', groups: [
    S(E('Med ball rotational throw', 4, '4/side', 'p'), E('Trap bar jump (light)', 4, '4', 'p', 'About 20-30% of your deadlift')),
    S(E('Barbell push press', 4, '5', 'm'), E('Single-arm dumbbell row', 3, '8/side', 's')),
    S(E('Hip thrust', 4, '8', 's'), E('Ab wheel rollout', 3, '8', 'a')),
    CI(E('Copenhagen plank', 2, '25 s/side', 'a'), ...ARM_AT)] },
]

const POW = (squat: string, squatCue: string): SessionDef[] => [
  { key: 'lower-a', name: 'Lower A', sub: 'Squat contrast', groups: [
    S(E('Pogo hops', 3, '10', 'p', 'Stiff ankles, quick contacts'), E('Sprint-to-stop deceleration', 4, '3', 'p', '5 m sprint, stop in two steps')),
    X(E('Depth jump', 4, '3', 'p', 'Low box, rebound fast')),
    C(E(squat, 4, '3', 'm', squatCue), E('Box jump', 4, '3', 'p')),
    S(E('Split squat jump', 3, '4/leg', 's'), E('Calf raise (heavy)', 3, '8', 'a')),
    CI(E('Nordic hamstring curl', 0, '', 'n'), E('Copenhagen plank', 2, '20 s/side', 'a'), ...ARM_L1)] },
  { key: 'upper-a', name: 'Upper A', sub: 'Press contrast', groups: [
    X(E('Plyo push-up', 4, '4', 'p')),
    C(E('Bench press', 4, '3', 'm', 'Heavy (about 85%)'), E('Med ball chest throw', 4, '4', 'p')),
    S(E('Chin-up', 3, '5', 'm'), E('Landmine push press', 3, '5/side', 's')),
    CI(E('Barbell row', 3, '8', 's'), E('Pallof press with rotation', 3, '8/side', 'a'), ...ARM_U1)] },
  { key: 'lower-b', name: 'Lower B', sub: 'Hinge contrast', groups: [
    S(E('Hurdle hops', 3, '5', 'p'), E('Lateral bound and stick', 3, '4/side', 'p')),
    C(E('Trap bar deadlift', 4, '3', 'm', 'Heavy (about 85%)'), E('Broad jump', 4, '3', 'p')),
    S(E('Single-leg RDL', 2, '6/leg', 's'), E('Straight-knee calf raise', 3, '8', 'a')),
    CI(E('Nordic hamstring curl', 0, '', 'n'), E('Side plank', 2, '30 s/side', 'a'), ...ARM_L2)] },
  { key: 'athletic', name: 'Athletic', sub: 'Clean and change of direction', groups: [
    S(E('Cut and stick', 4, '3/side', 'p', 'Plant, stop dead, hold 2 s'), E('Med ball rotational throw', 4, '4/side', 'p')),
    X(E('Hang power clean', 4, '2-3', 'm', 'Heavy but fast. Never grind a rep')),
    S(E('Barbell push press', 3, '4', 'm'), E('Hip thrust (explosive)', 3, '6', 's')),
    CI(E('Copenhagen plank', 2, '20 s/side', 'a'), ...ARM_AT)] },
]

const PEAK: SessionDef[] = [
  { key: 'primer-1', name: 'Primer 1', sub: 'Early in the week', groups: [
    S(E('Pogo hops', 2, '10', 'p'), E('Countermovement jump', 3, '3', 'p')),
    X(E('Hang power clean', 2, '2', 'm', 'Crisp')),
    S(E('Box squat', 3, '2', 'm', 'Pause on the box, drive up fast'), E('Bench press', 2, '3', 'm')),
    CI(E('Nordic hamstring curl', 1, '3', 'a'), E('Copenhagen plank', 1, '20 s/side', 'a'), ...ARM_L1)] },
  { key: 'primer-2', name: 'Primer 2', sub: 'At least 2-3 days before game 1', groups: [
    S(E('Lateral hop and stick', 2, '3/side', 'p'), E('Box jump', 3, '2', 'p')),
    S(E('Trap bar deadlift', 2, '2', 'm', 'Fast'), E('Med ball chest throw', 2, '4', 'p')),
    CI(E('Calf raise', 2, '10', 'a'), ...ARM_U1)] },
]

export function sessionsFor(week: number): SessionDef[] {
  const { phase, kind } = PLAN[week - 1]
  if (kind === 'pk') return PEAK
  if (phase === 'found') return FOUND
  if (phase === 'xmas') return XMAS
  if (phase === 'str') return STR
  if (phase === 'pow') return POW('Back squat', 'Heavy (about 85%)')
  return POW('Box squat', 'Heavy. Sit back, pause, drive up fast')
}

// ---------- weeks and dates ----------
export const DEFAULT_START = '2026-10-26'
export function parseDate(s: string) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export function iso(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export function addDays(d: Date, n: number) { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export function weekOf(date: Date, start: string) {
  const diff = Math.floor((date.getTime() - parseDate(start).getTime()) / 864e5)
  return Math.floor(diff / 7) + 1
}
export function weekStart(week: number, start: string) { return addDays(parseDate(start), (week - 1) * 7) }

// Which session goes on which weekday (0 = Monday)
export type DayMap = Record<string, (string | null)[]>
export const DEFAULT_DAYMAP: DayMap = {
  four: ['upper-a', 'lower-a', 'athletic', 'lower-b', null, null, null],
  xmas: [null, 'xmas-a', null, null, 'xmas-b', null, null],
  peak: ['primer-1', null, null, 'primer-2', null, null, null],
}
export function dayKeyFor(week: number) {
  const { phase, kind } = PLAN[week - 1]
  return kind === 'pk' ? 'peak' : phase === 'xmas' ? 'xmas' : 'four'
}

// ---------- sets and reps for a given week ----------
const SCALE: Record<WeekKind, number> = { b1: 1, b2: 1, b3: 1, dl: 0.6, lt: 0.7, xm: 1, mod: 0.8, tp: 0.6, pk: 1 }
const NORD: Record<number, [number, number]> = { 1: [2, 3], 2: [3, 3], 3: [3, 4], 4: [2, 3], 5: [3, 4], 6: [3, 5], 7: [3, 5], 8: [2, 4],
  11: [3, 5], 12: [3, 5], 13: [3, 6], 14: [2, 4], 15: [3, 6], 16: [3, 6], 17: [2, 5], 18: [2, 5], 19: [2, 5], 20: [2, 4], 21: [2, 3] }
const MAINREPS: Record<string, string[]> = {
  'Back squat': ['5', '5', '3', '3', '4', '3'], 'Bench press': ['5', '5', '3', '3', '4', '3'],
  'Trap bar deadlift': ['5', '5', '3', '3', '4', '3'], 'Barbell push press': ['5', '5', '4', '4', '5', '3'],
  'Weighted chin-up': ['6', '5', '4', '5', '5', '4'],
}
export function prescription(ex: Ex, week: number, preseason = false): { sets: number; reps: string } {
  const { phase, kind } = PLAN[week - 1]
  if (ex.t === 'n') { const [s, r] = NORD[week] ?? [2, 4]; return { sets: s, reps: String(r) } }
  let sets = ex.sets, reps = ex.reps
  if (phase === 'str' && MAINREPS[ex.name]) reps = MAINREPS[ex.name][week - 11]
  if (ex.t === 'm' && kind === 'b1' && phase === 'found') sets = Math.max(2, sets - 1)
  if (ex.t === 'm' && preseason && (phase === 'found' || phase === 'str')) sets = Math.max(2, sets - 1)
  const sc = SCALE[kind]
  if (sc !== 1 && ex.t !== 'x') sets = Math.max(1, Math.round(sets * sc))
  return { sets, reps }
}

// ---------- rest timing (seconds) ----------
export function restLabel(g: Group): string {
  const ts = new Set(g.ex.map(e => e.t))
  if (g.kind === 'ci') return 'Circuit · 45 s after each round'
  if (g.kind === 'ct') return 'Contrast · 20-30 s, then 2 min'
  if (g.kind === 's') return ts.has('m') ? 'Rest 2 min' : 'Rest 60 s'
  if (ts.size === 1 && ts.has('p')) return 'Superset · 45 s between'
  if (ts.has('m')) return 'Superset · 60 s between'
  return 'Superset · 60 s after the pair'
}
export function restAfter(g: Group, exIndex: number): number {
  const last = exIndex === g.ex.length - 1
  const ts = new Set(g.ex.map(e => e.t))
  if (g.kind === 'ci') return last ? 45 : 0
  if (g.kind === 'ct') return last ? 120 : 25
  if (g.kind === 's') return ts.has('m') ? 120 : 60
  if (ts.size === 1 && ts.has('p')) return 45
  if (ts.has('m')) return 60
  return last ? 60 : 0
}
export function groupTitle(g: Group) {
  return g.kind === 'ci' ? 'Circuit' : g.kind === 'ct' ? 'Contrast' : g.kind === 'ss' ? 'Superset' : 'Straight sets'
}
