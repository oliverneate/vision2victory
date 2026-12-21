import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_DAYMAP, DEFAULT_START, type DayMap } from './program'
import type { HistSet, MaxLift } from './loads'
import { DEFAULT_RACE } from './ironman'

export type ProgramKey = 'netball' | 'ironman'
export interface Profile { name: string; program_start: string; day_map: DayMap; bar_kg: number; trap_bar_kg: number; preseason: boolean; program: ProgramKey; race_date: string }
export interface MaxRow { id: string; lift: MaxLift; kg: number; tested_on: string; note: string | null }
export interface SessionRow {
  id: string; date: string; week: number | null; session_key: string | null; title: string; phase: string | null
  feeling: string | null; notes: string | null; status: 'in_progress' | 'done'; source: 'app' | 'import'
  started_at: string | null; finished_at: string | null
}
export interface SetRow {
  id: string; session_id: string; exercise: string; ord: number; set_no: number; target: string | null
  reps: number | null; kg: number | null; done: boolean; note: string | null; volume_override: number | null; pr: boolean
}
export const DEFAULT_PROFILE: Profile = { name: 'Oli', program_start: DEFAULT_START, day_map: DEFAULT_DAYMAP, bar_kg: 20, trap_bar_kg: 25, preseason: false, program: 'netball', race_date: DEFAULT_RACE }
// A swim, ride, run or race (Ironman program). plan_key links it to the planned session it ticks off.
export interface EnduranceRow {
  id: string; date: string; week: number | null; plan_key: string | null; sport: 'swim' | 'bike' | 'run' | 'race' | 'other'; title: string
  minutes: number | null; distance_km: number | null; avg_hr: number | null; avg_power: number | null; rpe: number | null; notes: string | null
}

export interface Api {
  mode: 'supabase' | 'device'
  userEmail(): Promise<string | null>
  signIn(email: string, password: string): Promise<string | null>
  signUp(email: string, password: string): Promise<string | null>
  signOut(): Promise<void>
  onAuth(cb: (event: string, signedIn: boolean) => void): () => void
  getProfile(): Promise<Profile>
  saveProfile(p: Profile): Promise<void>
  listMaxes(): Promise<MaxRow[]>
  addMax(m: Omit<MaxRow, 'id'>): Promise<void>
  deleteMax(id: string): Promise<void>
  listSessions(): Promise<SessionRow[]>
  sessionSets(id: string): Promise<SetRow[]>
  allSets(): Promise<HistSet[]>
  saveSession(s: SessionRow, sets: SetRow[]): Promise<void>
  deleteSession(id: string): Promise<void>
  listEndurance(): Promise<EnduranceRow[]>
  saveEndurance(e: EnduranceRow): Promise<void>
  deleteEndurance(id: string): Promise<void>
}

function storedEmail(): string | null {
  try {
    const k = Object.keys(localStorage).find(x => x.startsWith('sb-') && x.endsWith('-auth-token'))
    const v = k ? JSON.parse(localStorage.getItem(k) ?? 'null') : null
    return v?.refresh_token ? (v.user?.email ?? 'signed in') : null
  } catch { return null }
}
let chain: Promise<unknown> = Promise.resolve()
async function tabLock<R>(_name: string, _timeout: number, fn: () => Promise<R>): Promise<R> {
  const run = chain.then(fn, fn); chain = run.catch(() => undefined); return run
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))

// ---------------- Supabase ----------------
function supabaseApi(sb: SupabaseClient): Api {
  const me = async () => (await sb.auth.getSession()).data.session?.user.id
  const check = <T,>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data }
  return {
    mode: 'supabase',
    async userEmail() {
      // A saved sign-in counts as signed in, even if refreshing it is slow (a phone waking up, patchy signal).
      // Only a missing sign-in, or Supabase saying it's no longer valid, sends you to the sign-in screen.
      const saved = storedEmail()
      const timeout = new Promise<string | null>(r => setTimeout(() => r(saved), 4000))
      const session = sb.auth.getSession().then(r => r.data.session?.user.email ?? null).catch(() => saved)
      return Promise.race([session, timeout])
    },
    async signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); return error?.message ?? null },
    async signUp(email, password) { const { error } = await sb.auth.signUp({ email, password }); return error?.message ?? null },
    async signOut() { await sb.auth.signOut() },
    onAuth(cb) { const { data } = sb.auth.onAuthStateChange((event, session) => cb(event, !!session)); return () => data.subscription.unsubscribe() },
    async getProfile() {
      const r = await sb.from('profiles').select('*').maybeSingle()
      const row = check(r) as Partial<Profile> | null
      return { ...DEFAULT_PROFILE, ...(row ?? {}), day_map: { ...DEFAULT_DAYMAP, ...(row?.day_map ?? {}) } }
    },
    async saveProfile(p) { check(await sb.from('profiles').upsert({ user_id: await me(), ...p })) },
    async listMaxes() { return check(await sb.from('maxes').select('id,lift,kg,tested_on,note').order('tested_on', { ascending: false })) as MaxRow[] },
    async addMax(m) { check(await sb.from('maxes').insert({ ...m, user_id: await me() })) },
    async deleteMax(id) { check(await sb.from('maxes').delete().eq('id', id)) },
    async listSessions() { return check(await sb.from('sessions').select('*').order('date', { ascending: false }).order('started_at', { ascending: false })) as SessionRow[] },
    async sessionSets(id) { return check(await sb.from('sets').select('*').eq('session_id', id).order('ord').order('set_no')) as SetRow[] },
    async allSets() {
      const out: HistSet[] = []
      for (let from = 0; ; from += 1000) {
        const rows = check(await sb.from('sets').select('exercise,kg,reps,set_no,session_id,done,sessions!inner(date)').eq('done', true).range(from, from + 999)) as unknown as
          { exercise: string; kg: number | null; reps: number | null; set_no: number; session_id: string; sessions: { date: string } }[]
        rows.forEach(r => out.push({ date: r.sessions.date, exercise: r.exercise, kg: r.kg, reps: r.reps, set_no: r.set_no, session_id: r.session_id }))
        if (rows.length < 1000) break
      }
      return out
    },
    async saveSession(s, sets) {
      const user_id = await me()
      check(await sb.from('sessions').upsert({ ...s, user_id }))
      check(await sb.from('sets').delete().eq('session_id', s.id))
      if (sets.length) check(await sb.from('sets').insert(sets.map(x => ({ ...x, user_id }))))
    },
    async deleteSession(id) { check(await sb.from('sessions').delete().eq('id', id)) },
    async listEndurance() { return check(await sb.from('endurance').select('id,date,week,plan_key,sport,title,minutes,distance_km,avg_hr,avg_power,rpe,notes').order('date', { ascending: false })) as EnduranceRow[] },
    async saveEndurance(e) { check(await sb.from('endurance').upsert({ ...e, user_id: await me() })) },
    async deleteEndurance(id) { check(await sb.from('endurance').delete().eq('id', id)) },
  }
}

// ---------------- On this device (before Supabase is connected) ----------------
const KEY = 'v2v-device-db'
interface DeviceDb { profile: Profile; maxes: MaxRow[]; sessions: SessionRow[]; sets: SetRow[]; endurance?: EnduranceRow[] }
function load(): DeviceDb {
  try { const raw = localStorage.getItem(KEY) ?? localStorage.getItem('g2c-device-db'); if (raw) return JSON.parse(raw) } catch { /* empty */ }
  return { profile: DEFAULT_PROFILE, maxes: [], sessions: [], sets: [] }
}
function save(db: DeviceDb) { try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* full or blocked */ } }
function deviceApi(): Api {
  const listeners = new Set<() => void>()
  return {
    mode: 'device',
    async userEmail() { return 'this device' },
    async signIn() { return null }, async signUp() { return null }, async signOut() { /* nothing */ },
    onAuth(cb) { const f = () => cb('', true); listeners.add(f); return () => listeners.delete(f) },
    async getProfile() { const p = load().profile; return { ...DEFAULT_PROFILE, ...p, day_map: { ...DEFAULT_DAYMAP, ...p.day_map } } },
    async saveProfile(p) { const db = load(); db.profile = p; save(db) },
    async listMaxes() { return [...load().maxes].sort((a, b) => b.tested_on.localeCompare(a.tested_on)) },
    async addMax(m) { const db = load(); db.maxes.push({ ...m, id: uid() }); save(db) },
    async deleteMax(id) { const db = load(); db.maxes = db.maxes.filter(m => m.id !== id); save(db) },
    async listSessions() { return [...load().sessions].sort((a, b) => b.date.localeCompare(a.date) || (b.started_at ?? '').localeCompare(a.started_at ?? '')) },
    async sessionSets(id) { return load().sets.filter(s => s.session_id === id).sort((a, b) => a.ord - b.ord || a.set_no - b.set_no) },
    async allSets() {
      const db = load(); const date = new Map(db.sessions.map(s => [s.id, s.date]))
      return db.sets.filter(s => s.done).map(s => ({ date: date.get(s.session_id) ?? '', exercise: s.exercise, kg: s.kg, reps: s.reps, set_no: s.set_no, session_id: s.session_id }))
    },
    async saveSession(s, sets) {
      const db = load()
      db.sessions = db.sessions.filter(x => x.id !== s.id).concat(s)
      db.sets = db.sets.filter(x => x.session_id !== s.id).concat(sets)
      save(db)
    },
    async deleteSession(id) { const db = load(); db.sessions = db.sessions.filter(s => s.id !== id); db.sets = db.sets.filter(s => s.session_id !== id); save(db) },
    async listEndurance() { return [...(load().endurance ?? [])].sort((a, b) => b.date.localeCompare(a.date)) },
    async saveEndurance(e) { const db = load(); db.endurance = (db.endurance ?? []).filter(x => x.id !== e.id).concat(e); save(db) },
    async deleteEndurance(id) { const db = load(); db.endurance = (db.endurance ?? []).filter(x => x.id !== id); save(db) },
  }
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const api: Api = url && key ? supabaseApi(createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true,
  // Refreshes run one at a time so two can't race and cancel your sign-in, without the browser lock that could hang
  lock: tabLock } as never })) : deviceApi()
