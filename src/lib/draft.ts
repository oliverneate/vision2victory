// The workout in progress lives on the phone until you finish it, so nothing is lost if the app closes.
export interface SetDraft { kg: string; reps: string; done: boolean; pr?: boolean }
export interface Draft {
  id: string; week: number; key: string; title: string; phase: string; date: string; startedAt: string
  sets: Record<string, SetDraft[]>   // key: `${groupIndex}-${exerciseIndex}`
  notes: Record<string, string>
  warmup: boolean[]
}
const K = 'v2v-draft'
export function loadDraft(): Draft | null { try { const r = localStorage.getItem(K) ?? localStorage.getItem('g2c-draft'); return r ? JSON.parse(r) : null } catch { return null } }
export function saveDraft(d: Draft) { try { localStorage.setItem(K, JSON.stringify(d)) } catch { /* storage blocked */ } }
export function clearDraft() { try { localStorage.removeItem(K); localStorage.removeItem('g2c-draft') } catch { /* storage blocked */ } }
