import { create } from 'zustand'
import { totalMs } from './voiceMeta'

export type Phase = 'loading' | 'ready' | 'intro' | 'room' | 'twist' | 'blackout' | 'opening' | 'final'
export type Focus = 'file' | 'requests' | 'map' | 'calendar' | 'card' | 'token4' | null

const KEY = 'mehni-case-v1'
type Saved = { tokens: boolean[]; calendarDone: boolean; cardDone: boolean; finished: boolean; muted: boolean }
const load = (): Saved => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '')
    if (s && Array.isArray(s.tokens)) return s
  } catch { /* ignore */ }
  return { tokens: [false, false, false, false], calendarDone: false, cardDone: false, finished: false, muted: false }
}
const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ } }

type State = Saved & {
  phase: Phase
  focus: Focus
  webgl: boolean
  subtitle: { id: number; lines: string[]; clear: boolean; mode: SayMode } | null
  ghost: 0 | 1 | 2
  setGhost: (g: 0 | 1 | 2) => void
  ghostText: string[]
  doorNote: { lines: string[]; opened: boolean } | null
  setDoorNote: (n: { lines: string[]; opened: boolean } | null) => void
  setGhostText: (l: string[]) => void
  setPhase: (p: Phase) => void
  setFocus: (f: Focus) => void
  setWebgl: (v: boolean) => void
  collect: (i: number) => void
  markSchedule: (k: 'calendar' | 'card') => void
  say: (lines: string[], ms?: number, clear?: boolean, mode?: SayMode) => void
  clearSay: () => void
  setMuted: (m: boolean) => void
  finish: () => void
  reset: () => void
}

export type SayMode = 'both' | 'voice' | 'text'
let sid = 0
let sayTimer: ReturnType<typeof setTimeout> | undefined

export const useGame = create<State>((set, get) => ({
  ...load(),
  phase: 'loading',
  focus: null,
  webgl: true,
  subtitle: null,
  ghost: 0,
  setGhost: (ghost) => set({ ghost }),
  ghostText: [],
  doorNote: null,
  setDoorNote: (doorNote) => set({ doorNote }),
  setGhostText: (ghostText) => set({ ghostText }),
  setPhase: (phase) => set({ phase }),
  setFocus: (focus) => set({ focus }),
  setWebgl: (webgl) => set({ webgl }),
  collect: (i) => {
    const tokens = get().tokens.slice()
    tokens[i] = true
    set({ tokens })
    save({ ...get(), tokens })
  },
  markSchedule: (k) => {
    const patch = k === 'calendar' ? { calendarDone: true } : { cardDone: true }
    set(patch)
    save({ ...get(), ...patch })
  },
  say: (lines, ms, clear = false, mode = 'both') => {
    clearTimeout(sayTimer)
    set({ subtitle: { id: ++sid, lines, clear, mode } })
    sayTimer = setTimeout(() => set({ subtitle: null }), Math.max(ms ?? 0, totalMs(lines)))
  },
  clearSay: () => { clearTimeout(sayTimer); set({ subtitle: null }) },
  setMuted: (muted) => { set({ muted }); save({ ...get(), muted }) },
  finish: () => { set({ finished: true }); save({ ...get(), finished: true }) },
  reset: () => {
    const fresh: Saved = { tokens: [false, false, false, false], calendarDone: false, cardDone: false, finished: false, muted: get().muted }
    set({ ...fresh, focus: null, subtitle: null, ghost: 0, ghostText: [], doorNote: null })
    save(fresh)
  },
}))

export const progress = (tokens: boolean[]) => tokens.filter(Boolean).length * 25
if (typeof window !== 'undefined') (window as unknown as { __game: typeof useGame }).__game = useGame
