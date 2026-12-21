// Which program's gym sessions the workout screen shows: the netball program or the Ironman gym sessions.
import type { Profile } from './api'
import { PHASES, PLAN, prescription, sessionsFor, type Ex, type SessionDef } from './program'
import { suggest, type HistSet, type Maxes, type Suggestion } from './loads'
import { IRON_GYM, IRON_PHASES, IRON_WEEKS, ironPrescription, ironSuggest, ironWeek } from './ironman'

export interface GymSource {
  def(week: number, key: string): SessionDef | undefined
  phase(week: number): { key: string; name: string; color: string }
  prescription(ex: Ex, week: number): { sets: number; reps: string }
  suggest(ex: Ex, week: number, maxes: Maxes, history: HistSet[]): Suggestion
}

export function gymSource(profile: Profile): GymSource {
  if (profile.program === 'ironman') return {
    def: (week, key) => (week >= 1 && week <= IRON_WEEKS ? IRON_GYM.find(s => s.key === key) : undefined),
    phase: week => { const p = ironWeek(week).phase; return { key: p, ...IRON_PHASES[p] } },
    prescription: ironPrescription,
    suggest: ironSuggest,
  }
  return {
    def: (week, key) => (week >= 1 && week <= PLAN.length ? sessionsFor(week).find(s => s.key === key) : undefined),
    phase: week => { const p = PLAN[week - 1]?.phase ?? 'found'; return { key: p, ...PHASES[p] } },
    prescription: (ex, week) => prescription(ex, week, profile.preseason),
    suggest,
  }
}
