import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { api, DEFAULT_PROFILE, type EnduranceRow, type MaxRow, type Profile, type SessionRow } from './lib/api'
import { plates as plateMath, type HistSet, type MaxLift, type Maxes } from './lib/loads'

// ---------------- icons (crisp SVG, no images) ----------------
const P: Record<string, ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></>,
  calendar: <><rect x="3" y="4.5" width="18" height="16.5" rx="2" /><path d="M3 9.5h18M8 2.5v4M16 2.5v4" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  history: <><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5M12 7v5l3 2" /></>,
  gear: <><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" /></>,
  check: <path d="M5 12.5 10 17.5 19.5 7" />,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  plates: <><rect x="3" y="6" width="3" height="12" rx="1" /><rect x="7" y="8" width="2.5" height="8" rx="1" /><path d="M9.5 12h5" /><rect x="14.5" y="8" width="2.5" height="8" rx="1" /><rect x="18" y="6" width="3" height="12" rx="1" /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0V4z" /><path d="M8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M9.5 17h5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>,
}
export function Icon({ name, size = 20, stroke = 2 }: { name: keyof typeof P | string; size?: number; stroke?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>
}

export function TabBar() {
  const tabs = [['/', 'home', 'Today'], ['/program', 'calendar', 'Program'], ['/progress', 'chart', 'Progress'], ['/history', 'history', 'History']]
  return <nav className="tabs" aria-label="Main"><div className="tabs-inner">
    {tabs.map(([to, ic, label]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
      <Icon name={ic} size={22} /><span>{label}</span></NavLink>)}
  </div></nav>
}

export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return <div className="scrim" onClick={onClose}><div className="sheet" role="dialog" aria-label={label} onClick={e => e.stopPropagation()}><div className="grab" />{children}</div></div>
}

export function Toast({ msg, gold }: { msg: string | null; gold?: boolean }) {
  if (!msg) return null
  return <div className={`toast${gold ? ' gold' : ''}`} role="status">{msg}</div>
}
export function useToast(): [string | null, boolean, (m: string, gold?: boolean) => void] {
  const [msg, setMsg] = useState<string | null>(null); const [gold, setGold] = useState(false)
  const show = useCallback((m: string, g = false) => { setMsg(m); setGold(g); window.setTimeout(() => setMsg(null), 2600) }, [])
  return [msg, gold, show]
}

// ---------------- plates ----------------
const PLATE_COLOR: Record<number, string> = { 25: '#C2413A', 20: '#1E5BB8', 15: '#D9822B', 10: '#2E8C7A', 5: '#5A6878', 2.5: '#8A96A3', 1.25: '#8A96A3' }
export function PlateView({ kg, bar }: { kg: number; bar: number }) {
  const { perSide, leftover } = plateMath(kg, bar)
  return <div className="stack">
    <div className="plates" aria-hidden="true">
      {perSide.slice().reverse().map((p, i) => <div key={'l' + i} className="plate" style={{ background: PLATE_COLOR[p], height: 34 + p * 2.2, width: p >= 10 ? 16 : 11 }}>{p}</div>)}
      <div className="bar" />
      {perSide.map((p, i) => <div key={'r' + i} className="plate" style={{ background: PLATE_COLOR[p], height: 34 + p * 2.2, width: p >= 10 ? 16 : 11 }}>{p}</div>)}
    </div>
    <p className="small" style={{ margin: 0, textAlign: 'center' }}>
      {perSide.length ? <>Each side: <b>{perSide.join(' + ')}</b> kg on a {bar} kg bar</> : <>Just the {bar} kg bar</>}
      {leftover > 0 && <><br /><span className="muted">{leftover} kg can't be made with standard plates</span></>}
    </p>
  </div>
}

// ---------------- charts ----------------
export function LineChart({ points, height = 170, unit = 'kg' }: { points: { x: string; y: number; hi?: boolean }[]; height?: number; unit?: string }) {
  if (points.length < 2) return <div className="empty">Log this twice to see a trend.</div>
  const W = 340, H = height, L = 34, R = 10, T = 12, B = 22
  const ys = points.map(p => p.y); let lo = Math.min(...ys), hi = Math.max(...ys)
  const pad = Math.max(2.5, (hi - lo) * 0.15); lo = Math.max(0, lo - pad); hi = hi + pad
  const x = (i: number) => L + (i * (W - L - R)) / (points.length - 1)
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const ticks = [lo, (lo + hi) / 2, hi]
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ')
  const area = `${d} L${x(points.length - 1)},${H - B} L${x(0)},${H - B} Z`
  const fmt = (s: string) => { const [, m, dd] = s.split('-'); return `${Number(dd)}/${Number(m)}` }
  const last = points[points.length - 1]
  return <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Trend from ${points[0].y} to ${last.y} ${unit}`}>
    {ticks.map((t, i) => <g key={i}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
      <text x={L - 6} y={y(t) + 3.5} textAnchor="end">{Math.round(t)}</text></g>)}
    <path d={area} fill="var(--accent)" opacity=".1" />
    <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinejoin="round" />
    {points.map((p, i) => p.hi ? <circle key={i} cx={x(i)} cy={y(p.y)} r="3.5" fill="var(--gold)" /> : null)}
    <circle cx={x(points.length - 1)} cy={y(last.y)} r="4.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
    <text x={L} y={H - 6} textAnchor="start">{fmt(points[0].x)}</text>
    <text x={W - R} y={H - 6} textAnchor="end">{fmt(last.x)}</text>
  </svg>
}
export function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <svg width="64" height="22" />
  const lo = Math.min(...values), hi = Math.max(...values), r = hi - lo || 1
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${(i * 62) / (values.length - 1) + 1},${20 - ((v - lo) / r) * 18}`).join(' ')
  return <svg width="64" height="22" aria-hidden="true"><path d={d} fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinejoin="round" /></svg>
}
export function Bars({ data, height = 120 }: { data: { label: string; v: number }[]; height?: number }) {
  if (!data.length) return <div className="empty">No sessions yet.</div>
  const W = 340, H = height, B = 18, T = 6, max = Math.max(...data.map(d => d.v), 1), bw = (W - 8) / data.length
  return <svg className="chart" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Weekly training volume">
    <line x1="0" x2={W} y1={H - B} y2={H - B} stroke="var(--line)" />
    {data.map((d, i) => { const h = ((H - B - T) * d.v) / max; return <g key={i}>
      <rect x={4 + i * bw + 3} y={H - B - h} width={bw - 6} height={h} rx="2" fill={i === data.length - 1 ? 'var(--accent)' : 'var(--line-strong)'} opacity={i === data.length - 1 ? 1 : .45} />
      {(i % 2 === data.length % 2 || data.length < 8) && <text x={4 + i * bw + bw / 2} y={H - 5} textAnchor="middle">{d.label}</text>}</g> })}
  </svg>
}

// ---------------- shared data ----------------
interface Data {
  ready: boolean; profile: Profile; maxRows: MaxRow[]; maxes: Maxes; sessions: SessionRow[]; history: HistSet[]; endurance: EnduranceRow[]
  reload: () => Promise<void>; setProfile: (p: Profile) => Promise<void>
}
const Ctx = createContext<Data | null>(null)
export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<Data, 'reload' | 'setProfile'>>({ ready: false, profile: DEFAULT_PROFILE, maxRows: [], maxes: {}, sessions: [], history: [], endurance: [] })
  const reload = useCallback(async () => {
    // endurance is only used by the Ironman program; an older database without the table still loads
    const [profile, maxRows, sessions, history, endurance] = await Promise.all([api.getProfile(), api.listMaxes(), api.listSessions(), api.allSets(),
      api.listEndurance().catch(() => [] as EnduranceRow[])])
    const maxes: Maxes = {}
    for (const m of maxRows) if (maxes[m.lift as MaxLift] == null) maxes[m.lift as MaxLift] = Number(m.kg)
    setState({ ready: true, profile, maxRows, maxes, sessions, history, endurance })
  }, [])
  const setProfile = useCallback(async (p: Profile) => { await api.saveProfile(p); setState(s => ({ ...s, profile: p })) }, [])
  useEffect(() => { reload().catch(e => { console.error(e); setState(s => ({ ...s, ready: true })) }) }, [reload])
  return <Ctx.Provider value={{ ...state, reload, setProfile }}>{children}</Ctx.Provider>
}
export function useData() { const v = useContext(Ctx); if (!v) throw new Error('no data'); return v }

export const fmtDate = (s: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => {
  const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-AU', opts)
}
export const FEELINGS = [
  { key: 'great', label: 'Great' }, { key: 'good', label: 'Good' }, { key: 'ok', label: 'OK' }, { key: 'rough', label: 'Rough' },
]
export const feelingLabel = (f: string | null) => FEELINGS.find(x => x.key === f)?.label ?? (f ?? '')
