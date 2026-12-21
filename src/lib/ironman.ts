// Ironman Western Australia 2027: a 50-week plan that counts back from race day.
// Swim, bike and run sessions are logged as endurance entries; the two gym sessions use the normal workout screen.
import { addDays, iso, parseDate, type Ex, type Group, type SessionDef } from './program'
import { MAIN, fromHistory, round, type HistSet, type Maxes, type Suggestion } from './loads'

export const IRON_WEEKS = 50
export const DEFAULT_RACE = '2027-12-05'
export const ironStart = (race: string) => iso(addDays(parseDate(race), -(IRON_WEEKS * 7 - 1)))

export type Sport = 'swim' | 'bike' | 'run' | 'gym' | 'race'
export const SPORT_NAME: Record<Sport, string> = { swim: 'Swim', bike: 'Bike', run: 'Run', gym: 'Gym', race: 'Race' }
export const SPORTS: Sport[] = ['swim', 'bike', 'run']

export type IronPhase = 'reset' | 'summer' | 'sem1' | 'midyear' | 'build' | 'peak' | 'taper'
export const IRON_PHASES: Record<IronPhase, { name: string; color: string; hours: string; note: string }> = {
  reset: { name: 'Recover and reset', color: 'var(--i-reset)', hours: '8-11 h',
    note: 'Recover from the ultra. Everything easy. Start swimming 3 times a week and focus on technique.' },
  summer: { name: 'Summer base', color: 'var(--i-summer)', hours: '12-15 h',
    note: 'Uni break, so build the bike and swim base. Open water while the water is warm. Fuel 40-60 g carbs per hour on long rides.' },
  sem1: { name: 'Semester 1 base', color: 'var(--i-sem)', hours: '10-13 h',
    note: 'Hold steady weeks around uni. Weekday sessions under 75 min, long sessions on the weekend. Build fuelling to 60-80 g per hour.' },
  midyear: { name: 'Mid-year block', color: 'var(--i-mid)', hours: '14-17 h',
    note: 'Biggest training block before the build. Longer rides, a mid-week ride, and an FTP and swim test at the start.' },
  build: { name: 'Build', color: 'var(--i-build)', hours: '12-15 h',
    note: 'Race-specific work: race-pace rides, Ironman-pace runs and full race fuelling (80-90 g per hour). Gym drops to maintenance.' },
  peak: { name: 'Peak', color: 'var(--i-peak)', hours: '15-18 h',
    note: 'Exams are done. The biggest weeks of the year: the race plan rehearsed every weekend. One gym session a week.' },
  taper: { name: 'Taper', color: 'var(--i-taper)', hours: '50-70%',
    note: 'Less volume, same intensity. Nothing new. Sleep, eat and stay off your feet.' },
}

export type IronKind = 'normal' | 'lighter' | 'exam' | 'tuneup' | 'taper' | 'race'
export const KIND_NAME: Record<IronKind, string> = { normal: '', lighter: 'Lighter week', exam: 'Exam weeks', tuneup: 'Tune-up race', taper: 'Taper', race: 'Race week' }
const KIND_NOTE: Partial<Record<IronKind, string>> = {
  lighter: 'Lighter week, about 70% of normal. Do the swim, bike and run tests this week if one is due.',
  exam: 'Exam period. Keep the habit with short sessions only. Sleep and study come first, and everything except one swim and one ride is optional.',
  tuneup: 'Race week. Shorter sessions early, a short ride and jog on Saturday, race on Sunday. Practise your race nutrition and transitions.',
  taper: 'Taper week 1: about 70% of normal hours with short race-pace efforts kept in. Last gym session this week.',
  race: 'Race week. Travel by Thursday, swim on the course Friday, 20 min ride and 10 min jog Saturday. Swim steady, ride to your power cap, run the first 10 km too slow.',
}

// Week numbers (1 = Dec 21 2026 when the race is Dec 5 2027)
const PHASE_OF: [IronPhase, number, number][] = [
  ['reset', 1, 3], ['summer', 4, 9], ['sem1', 10, 26], ['midyear', 27, 30], ['build', 31, 45], ['peak', 46, 48], ['taper', 49, 50],
]
const LIGHTER = [7, 13, 17, 21, 34, 39]
const EXAM = [25, 26, 44, 45] // approximate UTAS exam periods: change these once the 2027 timetable is out
const TUNEUP: Record<number, string> = { 11: 'Olympic-distance triathlon', 38: '70.3 tune-up race' }

export function ironWeek(week: number): { phase: IronPhase; kind: IronKind; progress: number } {
  const [phase, a, b] = PHASE_OF.find(([, lo, hi]) => week >= lo && week <= hi) ?? PHASE_OF[0]
  const progress = b > a ? (week - a) / (b - a) : 0
  const kind: IronKind = week === IRON_WEEKS ? 'race' : week === 49 ? 'taper' : TUNEUP[week] ? 'tuneup'
    : EXAM.includes(week) ? 'exam' : LIGHTER.includes(week) ? 'lighter' : 'normal'
  return { phase, kind, progress }
}
export const weekNote = (week: number) => { const w = ironWeek(week); return KIND_NOTE[w.kind] ?? IRON_PHASES[w.phase].note }

// ---------------- sessions ----------------
export interface Planned { key: string; day: number; sport: Sport; title: string; min: number; what: string; gymKey?: string }
type Min = number | [number, number]
interface Slot { sport: Sport; title: string; min: Min; what: string; gymKey?: string }
type Template = Slot[][] // Mon..Sun

const sw = (title: string, min: Min, what: string): Slot => ({ sport: 'swim', title, min, what })
const bk = (title: string, min: Min, what: string): Slot => ({ sport: 'bike', title, min, what })
const rn = (title: string, min: Min, what: string): Slot => ({ sport: 'run', title, min, what })
const gym = (k: 'gym-a' | 'gym-b'): Slot => ({ sport: 'gym', title: k === 'gym-a' ? 'Gym A' : 'Gym B', min: 45, what: k === 'gym-a' ? 'Squat, split squat, pull, push, calves, trunk' : 'Deadlift, step-up, row, press, calves, trunk', gymKey: k })

const SWIM = {
  tech: 'Technique and threshold: 400 easy, 8 x 50 drills (catch-up, fingertip drag, 6-kick switch), 10 x 100 at threshold pace with 15 s rest, 200 easy.',
  aero: 'Aerobic and pull: 300 easy, 4 x 300 steady with the pull buoy on 2 and 4 (20 s rest), 6 x 50 build, 200 easy.',
  easy: 'Easy continuous swim. In open water, sight every 6-8 strokes and wear the wetsuit when the water is cold.',
  race: 'Race pace: 400 easy, 6 x 50 drill, 4 x 500 at Ironman race pace with 30 s rest, 200 easy.',
  long: 'Long aerobic: 3 x 1000 steady with 30 s rest. Breathe both sides and practise sighting.',
  ow: 'Open water: 3-4 km continuous in the wetsuit at a steady race effort, sighting every 6-8 strokes.',
}
const BIKE = {
  ss: 'Sweet spot: 15 min easy, 3 x 12 min at 88-93% of FTP with 4 min easy between, cool down.',
  easy: 'Easy spin in zone 2, under 75% of FTP, 85-95 rpm.',
  long: (g: string) => `Long ride, steady zone 2 (56-75% of FTP). Eat ${g} g of carbs an hour, starting in the first 30 min.`,
  rp: 'Race pace: 15 min easy, 2 x 30 min at 72-75% of FTP with 5 min easy between, cool down.',
  longRp: 'Long ride with the middle 2-3 h at race pace (68-75% of FTP), the rest zone 2. Full race fuelling: 80-90 g of carbs an hour.',
}
const RUN = {
  easy: 'Easy run at conversational pace, zone 2.',
  hills: 'Hills or tempo: 15 min easy, 6 x 3 min hard uphill with jog-down recovery (or 20 min tempo), 10 min easy.',
  long: 'Long run, easy zone 2 the whole way. Take a gel or chews every 30-40 min to train your gut.',
  im: 'Ironman pace: 15 min easy, 3 x 15 min at Ironman run pace with 3 min easy between, 10 min easy.',
  longB: 'Long run, easy to steady and never over 2:30. Last 20 min at Ironman pace if you feel good. Fuel as on race day.',
  brick: 'Brick: run straight off the bike, easy, with quick light steps.',
  brickB: 'Brick: run straight off the bike at Ironman pace.',
}

const T: Record<IronPhase, Template> = {
  reset: [
    [sw('Swim', 40, SWIM.tech), gym('gym-a')], [bk('Easy ride', 60, BIKE.easy)], [sw('Swim', 40, SWIM.aero)],
    [rn('Easy run', 40, RUN.easy), gym('gym-b')], [], [bk('Long ride', [100, 130], BIKE.long('40-60'))], [rn('Long run', 60, RUN.long)]],
  summer: [
    [sw('Swim', 50, SWIM.tech), gym('gym-a')], [bk('Sweet spot ride', 75, BIKE.ss), rn('Easy run', 30, RUN.easy)],
    [sw('Swim', 60, SWIM.aero), bk('Easy ride', 60, BIKE.easy)], [rn('Hills run', 55, RUN.hills), gym('gym-b')],
    [sw('Open water swim', 45, SWIM.easy)], [bk('Long ride', [180, 240], BIKE.long('40-60')), rn('Brick run', 15, RUN.brick)],
    [rn('Long run', [75, 100], RUN.long)]],
  sem1: [
    [sw('Swim', 50, SWIM.tech), gym('gym-a')], [bk('Sweet spot ride', 70, BIKE.ss), rn('Easy run', 35, RUN.easy)],
    [sw('Swim', 60, SWIM.aero)], [rn('Hills run', 55, RUN.hills), gym('gym-b')], [sw('Easy swim', 45, SWIM.easy)],
    [bk('Long ride', [180, 270], BIKE.long('60-80')), rn('Brick run', 20, RUN.brick)], [rn('Long run', [80, 105], RUN.long)]],
  midyear: [
    [sw('Swim', 60, SWIM.tech), gym('gym-a')], [bk('Sweet spot ride', 90, BIKE.ss), rn('Easy run', 40, RUN.easy)],
    [sw('Swim', 60, SWIM.aero), bk('Mid-week ride', 120, BIKE.easy)], [rn('Hills run', 60, RUN.hills), gym('gym-b')],
    [sw('Swim', 60, SWIM.long)], [bk('Long ride', [270, 330], BIKE.long('70-80')), rn('Brick run', 30, RUN.brick)],
    [rn('Long run', [105, 120], RUN.long)]],
  build: [
    [sw('Race-pace swim', 60, SWIM.race), gym('gym-a')], [bk('Race-pace ride', 75, BIKE.rp), rn('Easy run', 35, RUN.easy)],
    [sw('Long swim', 60, SWIM.long)], [rn('Ironman-pace run', 60, RUN.im), gym('gym-b')], [sw('Easy swim', 50, SWIM.easy)],
    [bk('Long ride', [270, 330], BIKE.longRp), rn('Brick run', [30, 45], RUN.brickB)], [rn('Long run', [110, 150], RUN.longB)]],
  peak: [
    [sw('Race-pace swim', 60, SWIM.race)], [bk('Race-pace ride', 90, BIKE.rp), rn('Easy run', 40, RUN.easy)],
    [sw('Long swim', 70, SWIM.long), bk('Easy ride', 90, BIKE.easy)], [rn('Ironman-pace run', 60, RUN.im), gym('gym-b')],
    [sw('Open water swim', 60, SWIM.ow)], [bk('Long ride', 330, BIKE.longRp), rn('Brick run', 45, RUN.brickB)],
    [rn('Long run', [150, 120], RUN.longB)]],
  taper: [],
}
const EXAM_T: Template = [
  [sw('Swim', 45, SWIM.tech), gym('gym-a')], [bk('Short ride', 60, 'Easy ride with 4 x 5 min steady efforts.')], [rn('Easy run', 40, RUN.easy)],
  [sw('Easy swim', 45, SWIM.easy)], [], [bk('Long ride', 120, BIKE.easy)], [rn('Long run', 60, RUN.easy)]]
const TUNEUP_T = (race: string, isHalf: boolean): Template => [
  [sw('Swim', 45, SWIM.tech), gym('gym-a')], [bk('Ride with efforts', 60, 'Easy ride with 3 x 8 min at race effort.'), rn('Easy run', 30, RUN.easy)],
  [sw('Easy swim', 40, SWIM.easy)], [rn('Easy run', 40, 'Easy run with 4 x 20 s strides.')], [],
  [bk('Pre-race spin', 40, 'Easy spin with 3 x 1 min at race effort, then a 10 min jog. Check the bike over.')],
  [{ sport: 'race', title: race, min: isHalf ? 330 : 150, what: isHalf ? 'Race at Ironman effort for the swim and bike, then run the half marathon hard. Practise your exact race-day fuelling.' : 'Race it. Practise transitions, a race-pace swim start and fuelling.' }]]
const TAPER_T: Template = [
  [sw('Race-pace swim', 45, SWIM.race), gym('gym-a')], [bk('Race-pace ride', 75, BIKE.rp), rn('Easy run', 30, RUN.easy)],
  [sw('Swim', 50, SWIM.long)], [rn('Ironman-pace run', 45, '15 min easy, 2 x 10 min at Ironman pace, 10 min easy.')], [sw('Easy swim', 40, SWIM.easy)],
  [bk('Long ride', 180, 'Long ride with 60 min at race pace. Full race fuelling.'), rn('Brick run', 20, RUN.brickB)], [rn('Long run', 80, RUN.easy)]]
const RACE_T: Template = [
  [sw('Easy swim', 30, 'Easy swim with 4 x 100 at race pace.')], [bk('Ride with efforts', 60, 'Easy ride with 3 x 10 min at race power.')],
  [sw('Easy swim', 30, SWIM.easy), rn('Easy run', 30, 'Easy run with 4 x 20 s strides.')], [], [sw('Course swim', 20, 'Short swim on the course at Busselton. Check the wetsuit and goggles.')],
  [bk('Bike check spin', 20, '20 min easy spin to check the bike, then a 10 min jog. Bike and bags in.')],
  [{ sport: 'race', title: 'Ironman Western Australia', min: 675, what: '3.8 km swim, 180 km bike, 42.2 km run. Swim steady, ride to your power cap, run the first 10 km too slow. Eat and drink to the plan.' }]]

const SCALE: Record<IronKind, number> = { normal: 1, lighter: 0.7, exam: 1, tuneup: 1, taper: 1, race: 1 }
const r5 = (n: number) => Math.max(10, Math.round(n / 5) * 5)

export function plannedFor(week: number): Planned[] {
  if (week < 1 || week > IRON_WEEKS) return []
  const { phase, kind, progress } = ironWeek(week)
  const tpl = kind === 'race' ? RACE_T : kind === 'taper' ? TAPER_T : kind === 'exam' ? EXAM_T
    : kind === 'tuneup' ? TUNEUP_T(TUNEUP[week], week === 38) : T[phase]
  const out: Planned[] = []
  tpl.forEach((day, d) => day.forEach((s, i) => {
    const base = Array.isArray(s.min) ? s.min[0] + (s.min[1] - s.min[0]) * progress : s.min
    const min = s.sport === 'gym' || s.sport === 'race' ? base : r5(base * SCALE[kind])
    out.push({ key: `d${d}-${i}`, day: d, sport: s.sport, title: s.title, min, what: s.what, gymKey: s.gymKey })
  }))
  return out
}
export const plannedHours = (week: number) => plannedFor(week).filter(p => p.sport !== 'gym').reduce((a, p) => a + p.min, 0) / 60

// ---------------- gym ----------------
const E = (name: string, sets: number, reps: string, t: Ex['t'], cue?: string): Ex => ({ name, sets, reps, t, cue })
const X = (...ex: Ex[]): Group => ({ kind: 's', ex })
const S = (...ex: Ex[]): Group => ({ kind: 'ss', ex })
const CI = (...ex: Ex[]): Group => ({ kind: 'ci', ex })
export const IRON_GYM: SessionDef[] = [
  { key: 'gym-a', name: 'Gym A', sub: 'Squat, pull and push', groups: [
    X(E('Back or front squat', 3, '5', 'm', 'Stop 2-3 reps short of failure')),
    S(E('Rear-foot elevated split squat', 3, '8/leg', 's'), E('Chin-up (assisted if needed)', 3, '6-10', 's')),
    S(E('Dumbbell bench press', 3, '8-12', 's'), E('Bent-knee calf raise', 3, '12', 'a')),
    CI(E('Dead bug', 2, '8/side', 'a'), E('Side plank', 2, '30 s/side', 'a'))] },
  { key: 'gym-b', name: 'Gym B', sub: 'Hinge, row and press', groups: [
    X(E('Trap bar deadlift', 3, '5', 'm', 'Stop 2-3 reps short of failure')),
    S(E('Step-up', 3, '8/leg', 's'), E('Single-arm dumbbell row', 3, '10/side', 's')),
    S(E('Half-kneeling landmine press', 3, '8/side', 's'), E('Straight-knee calf raise', 3, '12', 'a')),
    CI(E('Pallof press', 2, '10/side', 'a'), E('Copenhagen plank', 2, '20 s/side', 'a'))] },
]
const MAINTAIN: IronPhase[] = ['build', 'peak', 'taper']
export function ironPrescription(ex: Ex, week: number): { sets: number; reps: string } {
  const { phase, kind } = ironWeek(week)
  let sets = ex.sets
  if (MAINTAIN.includes(phase) || kind === 'exam' || kind === 'lighter' || phase === 'reset') sets = Math.min(sets, 2)
  if (kind === 'taper') sets = Math.min(sets, ex.t === 'm' ? 2 : 1)
  return { sets, reps: ex.reps }
}
const PCT: Record<IronPhase, number> = { reset: 70, summer: 75, sem1: 77.5, midyear: 80, build: 80, peak: 75, taper: 70 }
export function ironSuggest(ex: Ex, week: number, maxes: Maxes, history: HistSet[]): Suggestion {
  const main = MAIN[ex.name]
  if (main && maxes[main.basis]) {
    const { phase, kind } = ironWeek(week)
    const pct = kind === 'exam' || kind === 'lighter' ? Math.min(PCT[phase], 72.5) : PCT[phase]
    const ref = (maxes[main.basis] as number) * main.factor
    return { kg: round(ref * pct / 100), why: `${pct}% of ${Math.round(ref)}` }
  }
  return fromHistory(ex, history)
}
export const ironEffort = (week: number) => (MAINTAIN.includes(ironWeek(week).phase) ? 'Maintain: 3 reps in the tank, never grind a rep' : 'Leave 2-3 reps in the tank')
