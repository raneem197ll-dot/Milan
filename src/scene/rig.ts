// حالة المشهد القابلة للتحريك (GSAP) — تُقرأ داخل useFrame دون إعادة رسم React.
import gsap from 'gsap'

export const RM = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
export const dur = (s: number) => (RM ? 0.01 : s)

export const X_MIN = -6.8
export const X_MAX = 7.6
export const Z_MIN = -1.25
export const Z_MAX = 3.6

export type Pose = { p: [number, number, number]; l: [number, number, number] }

export const POSES: Record<string, Pose> = {
  door: { p: [7.5, 2.3, 1.6], l: [7.5, 2.55, -4.2] },
  file: { p: [-2.25, 1.75, -1.35], l: [-2.25, 1.0, -2.75] },
  requests: { p: [-1.2, 1.7, -1.1], l: [-1.2, 1.3, -3.1] },
  map: { p: [-6.2, 2.35, -0.9], l: [-6.2, 2.3, -4.0] },
  calendar: { p: [2.8, 2.15, -1.2], l: [2.8, 2.05, -4.0] },
  card: { p: [4.0, 1.9, -1.6], l: [4.0, 0.95, -3.3] },
  token4: { p: [3.4, 2.0, -0.6], l: [3.4, 1.4, -4.0] },
  screen: { p: [-1.35, 1.33, -1.45], l: [-1.35, 1.3, -2.9] },
  doorFar: { p: [5.2, 2.2, 2.4], l: [6.8, 2.1, -4.2] },
  doorPush: { p: [7.5, 2.1, -2.4], l: [7.5, 2.1, -4.6] },
}

export const rig = {
  p: { x: 7.5, y: 2.3, z: 1.6 },
  l: { x: 7.5, y: 2.55, z: -4.2 },
  // المشي: موضع اللاعب واتجاه نظره (yaw) + إدخال العصا
  walk: { x: -1.1, z: 3.0, yaw: 0, bob: 0 },
  input: { x: 0, y: 0 }, // -1..1  (x = يمين/يسار، y = أمام/خلف)
  moving: 0,
  mode: 'fixed' as 'fixed' | 'walk',
  dim: { v: 1 },
  focusLight: { x: 0, y: 2, z: -2, v: 0 },
  lines: [0, 0, 0, 0] as number[],
  surge: { v: 0 },
  door: { open: 0 },
  hall: { v: 0 },
  flick: { v: 0 },
  fov: { punch: 0 },
  push: { v: 0 },
  twist: { on: false, wrong: -1 },
  profile: { on: false, t: 0 },
  video: { on: false, t: 0 },
  roll: { v: 0 },
  tokens: [false, false, false, false] as boolean[],
  noise: true,
  progress: 0,
  mapSolved: false,
  calendarDone: false,
  shake: { v: 0 },
  black: { v: 0 },
  alert: false,
  // لعب الألوان: 0 أزرق · 1 برتقالي · 2 أحمر · 3 أبيض دافئ
  mood: { m: 0 },
  party: { v: 0 },
}

export const walkPose = (): Pose => {
  const { x, z, yaw } = rig.walk
  return { p: [x, 1.9, z], l: [x + Math.sin(yaw) * 8, 1.6, z - Math.cos(yaw) * 8] }
}

let tw: gsap.core.Timeline | null = null
export function moveTo(name: keyof typeof POSES | 'overview', seconds = 1.6, onDone?: () => void) {
  tw?.kill()
  const t = gsap.timeline({ onComplete: () => { if (name === 'overview') rig.mode = 'walk'; onDone?.() } })
  tw = t
  rig.mode = 'fixed'
  const pose = name === 'overview' ? walkPose() : POSES[name]
  t.to(rig.p, { x: pose.p[0], y: pose.p[1], z: pose.p[2], duration: dur(seconds * 1.2), ease: 'power3.inOut' }, 0)
  t.to(rig.l, { x: pose.l[0], y: pose.l[1], z: pose.l[2], duration: dur(seconds * 1.2), ease: 'power2.inOut' }, dur(0.16))
  if (name === 'overview') {
    t.to(rig.dim, { v: 1, duration: dur(seconds), ease: 'power1.out' }, 0)
    t.to(rig.focusLight, { v: 0, duration: dur(seconds * 0.6) }, 0)
  } else {
    t.to(rig.dim, { v: 0.18, duration: dur(seconds), ease: 'power1.out' }, 0)
    rig.focusLight.x = pose.l[0]; rig.focusLight.y = pose.l[1] + 0.9; rig.focusLight.z = pose.l[2] + 1.6
    t.to(rig.focusLight, { v: 1, duration: dur(seconds) }, 0)
  }
  return t
}

/** انفجار ألوان: يتنقّل اللون بسرعة عبر كل اللوحة ثم يستقر */
export function colorParty(seconds = 3) {
  gsap.fromTo(rig.party, { v: 0 }, { v: 1, duration: dur(seconds * 0.25), yoyo: true, repeat: 1, ease: 'power2.out', onComplete: () => { rig.party.v = 0 } })
}
export function setMood(m: number, seconds = 1.6) {
  gsap.to(rig.mood, { m, duration: dur(seconds), ease: 'sine.inOut' })
}
export function flicker(strength = 1, times = 9) {
  gsap.fromTo(rig.flick, { v: 0 }, { v: strength, duration: dur(0.045), yoyo: true, repeat: times, ease: 'steps(1)', onComplete: () => { rig.flick.v = 0 } })
}
export function punchFov(amount = 6) {
  gsap.fromTo(rig.fov, { punch: amount * 0.7 }, { punch: 0, duration: dur(2.2), ease: 'sine.out' })
}

/** تقريب بطيء متواصل (Push-in) وميلان خفيف للكاميرا */
export function slowPush(amount: number, seconds: number) {
  gsap.to(rig.push, { v: amount, duration: dur(seconds), ease: 'sine.inOut', overwrite: true })
}
export function tilt(rad: number, seconds: number) {
  gsap.to(rig.roll, { v: rad, duration: dur(seconds), ease: 'sine.inOut', overwrite: true })
}
