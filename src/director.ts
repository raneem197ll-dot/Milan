// منسّق القصة: يربط الحالة بالكاميرا والصوت والإضاءة.
import gsap from 'gsap'
import { useGame, progress } from './store'
import { rig, moveTo, dur, setMood, flicker, punchFov, colorParty, slowPush, tilt } from './scene/rig'
import { sfx, startAudio, setPad, vibrate } from './audio'
import { SCRIPT } from './data/script'
import { totalMs } from './voiceMeta'
import type { Textures } from './scene/textures'

export const T: { current: Textures | null } = { current: null }
const wait = (s: number) => new Promise<void>((r) => setTimeout(r, dur(s) < 0.1 ? 30 : s * 1000))
const G = () => useGame.getState()

export function syncRig() {
  const s = G()
  rig.tokens = s.tokens.slice()
  rig.progress = progress(s.tokens)
  s.tokens.forEach((v, i) => { rig.lines[i] = v ? 1 : 0 })
  rig.mapSolved = s.tokens[2]
  rig.calendarDone = s.calendarDone
  T.current?.drawScreen(rig.progress, 0, true)
  T.current?.drawMap(rig.mapSolved)
  T.current?.drawCal(rig.calendarDone)
}

export function startIntro() {
  startAudio()
  const s = G()
  if (s.finished) { rig.door.open = 1; rig.hall.v = 1; rig.p.x = 7.5; s.setPhase('final'); return }
  if (progress(s.tokens) > 0 || s.calendarDone || s.cardDone) { enterRoom(true); return }
  s.setPhase('intro')
  sfx.hum()
  slowPush(7, 22)
  setTimeout(() => G().say(SCRIPT.introVoice, 6200, false, 'voice'), 900)
}

export function enterRoom(resume = false) {
  startAudio()
  syncRig()
  rig.walk.x = -1.1; rig.walk.z = 3.0; rig.walk.yaw = 0
  G().setPhase('room')
  sfx.power()
  setPad(progress(G().tokens) / 25 as 0 | 1 | 2 | 3 | 4)
  moodFor(progress(G().tokens))
  slowPush(0, resume ? 1.5 : 4.5)
  moveTo('overview', resume ? 1.6 : 4.2)
  if (!resume) setTimeout(() => G().say([SCRIPT.walkTip], 3600, false, 'voice'), 5200)
}

const moodFor = (pct: number) => setMood([0, 0.5, 1, 1.6, 2][Math.round(pct / 25)], 2)

export function afterCollect(i: number) {
  const s = G()
  sfx.zap()
  gsap.to(rig.lines, { [i]: 1, duration: dur(1.6), ease: 'power1.inOut' })
  s.collect(i)
  rig.tokens = G().tokens.slice()
  rig.progress = progress(G().tokens)
  T.current?.drawScreen(rig.progress, 0, true)
  if (i === 2) { rig.mapSolved = true; T.current?.drawMap(true) }
  const pct = progress(G().tokens)
  setPad((pct / 25) as 0 | 1 | 2 | 3 | 4)
  punchFov(5)
  if (pct === 25) setMood(0.5, 1.4)
  else if (pct === 50) { flicker(1, 11); sfx.sting(); colorParty(2.4); setMood(1, 2.4) }
  else if (pct === 75) { colorParty(2); setMood(1.6, 2) }
  setTimeout(() => {
    G().setFocus(null)
    if (pct < 100) setTimeout(() => {
      if (pct === 25) { G().say([SCRIPT.frags[0]], 3200, false, 'voice') }
      else G().say([pct === 50 ? SCRIPT.half : SCRIPT.frags[Math.min(3, pct / 25 - 1)]], 3200, false, 'voice')
    }, 1400)
    if (G().tokens.every(Boolean)) setTimeout(startTwist, 1700)
  }, 950)
}

export function scheduleStep(k: 'calendar' | 'card') {
  const s = G()
  s.markSchedule(k)
  if (k === 'calendar') { rig.calendarDone = true; T.current?.drawCal(true) }
  const st = G()
  if (st.calendarDone && st.cardDone && !st.tokens[3]) { st.setFocus('token4'); return }
  st.setFocus(null)
}

export function startTwist() {
  const s = G()
  s.setFocus(null)
  rig.alert = true
  setMood(2, 0.6); flicker(1, 7); colorParty(2.4); setPad('twist')
  s.setPhase('twist')
  rig.twist.on = false; rig.twist.wrong = -1
  setTimeout(() => { if (G().phase === 'twist') { rig.twist.on = true; sfx.power() } }, 2600)
  moveTo('screen', 2.8)
  slowPush(2, 14); tilt(-0.01, 8)
  sfx.hum()
}

/** اختيار على شاشة اللابتوب (أو على الواجهة الاحتياطية). يرجع true إذا الجواب صح */
export function twistPick(i: number): boolean {
  if (G().phase !== 'twist') return false
  vibrate(10)
  if (i === 2) { rig.twist.on = false; ownerAnswer(); return true }
  rig.twist.wrong = i
  setTimeout(() => { rig.twist.wrong = -1 }, 650)
  wrongAnswer()
  return false
}

export function wrongAnswer() {
  sfx.wrong()
  gsap.fromTo(rig.shake, { v: 1 }, { v: 0, duration: dur(0.6), ease: 'power2.out' })
  G().say([SCRIPT.twistWrong], 2200, true, 'voice')
}

export async function ownerAnswer() {
  const s = G()
  rig.twist.on = false
  // بيانات «أنت» تظهر موشن جرافيك على اللابتوب والصوت يقول صاحب الملف أنت
  if (s.webgl) {
    rig.profile.t = 0; rig.profile.on = true
    sfx.power()
    gsap.to(rig.profile, { t: 1, duration: dur(6.4), ease: 'none' })
    setTimeout(() => G().say(SCRIPT.twistResult, 6000, true, 'voice'), 700)
    await wait(7.2)
    rig.profile.on = false
    // «الفيديو» داخل اللابتوب: من سبقك ثم أنت (بدون شاشة سوداء)
    rig.video.t = 0; rig.video.on = true
    sfx.sting()
    gsap.to(rig.video, { t: 1, duration: dur(6.8), ease: 'none' })
    G().say(SCRIPT.twistVoice, 6600, true, 'voice')
    await wait(7.3)
    rig.video.on = false
    sfx.restore(2)
    rig.alert = false
    setMood(3, 2.4)
    tilt(0, 3)
    playOpening()
    return
  }
  s.setPhase('blackout')
  sfx.blackout()
  gsap.to(rig.black, { v: 1, duration: dur(0.35) })
  await wait(1.9)
  G().say(SCRIPT.twistVoice, 6400, true, 'voice')
  G().setGhost(1)
  setTimeout(() => G().setGhost(2), 3600)
  await wait(7.4)
  sfx.restore(2)
  rig.alert = false
  setMood(3, 2.4)
  gsap.to(rig.black, { v: 0, duration: dur(2.2), ease: 'sine.inOut' })
  tilt(0, 3)
  await wait(1.4)
  G().setGhost(0)
  await wait(1.6)
  playOpening()
}

export async function playOpening() {
  const s = G()
  s.setPhase('opening')
  s.clearSay()
  rig.alert = false
  G().say(SCRIPT.doorVoice, totalMs(SCRIPT.doorVoice) + 400, true, 'voice')
  setPad('final'); setMood(2, 0.8); colorParty(5)
  setTimeout(() => setMood(3, 3), 5200)
  moveTo('doorFar', 3.4); slowPush(5, 9)
  rig.focusLight.v = 0
  gsap.to(rig.dim, { v: 1, duration: dur(1) })
  gsap.to(rig.lines, { 0: 1, 1: 1, 2: 1, 3: 1, duration: dur(1.2) })
  gsap.fromTo(rig.surge, { v: 0 }, { v: 1, duration: dur(1.6), yoyo: true, repeat: 1, ease: 'sine.inOut' })
  sfx.zap(); await wait(0.9); sfx.zap(); await wait(1.5)
  sfx.door()
  gsap.to(rig.door, { open: 1, duration: dur(5), ease: 'sine.inOut' })
  gsap.to(rig.hall, { v: 1, duration: dur(5.5), ease: 'power2.in' })
  gsap.to(rig.shake, { v: 0.45, duration: dur(1.3), yoyo: true, repeat: 3, ease: 'sine.inOut' })
  await wait(3.8)
  slowPush(-3, 6)
  moveTo('doorPush', 5.5)
  await wait(2.2)
  await wait(Math.max(0.6, totalMs(SCRIPT.doorVoice) / 1000 - 8.4))
  G().say([SCRIPT.opened], 2600, true, 'voice')
  await wait(2.6)
  G().finish()
  G().setPhase('final')
}

export function skipToFinal() {
  const s = G()
  s.clearSay(); s.setFocus(null)
  try { speechSynthesis.cancel() } catch { /* */ }
  rig.alert = false; rig.black.v = 0; rig.twist.on = false; rig.profile.on = false; rig.video.on = false; s.setGhostText([]); s.setGhost(0)
  rig.door.open = 1; rig.hall.v = 1; rig.push.v = 0; rig.roll.v = 0
  rig.lines = [1, 1, 1, 1]
  setMood(3, 1)
  moveTo('doorPush', 1)
  s.setPhase('final')
}

export function replay() {
  const s = G()
  s.reset()
  try { speechSynthesis.cancel() } catch { /* */ }
  rig.door.open = 0; rig.hall.v = 0; rig.black.v = 0; rig.alert = false; rig.surge.v = 0; rig.push.v = 0; rig.roll.v = 0; rig.twist.on = false; rig.profile.on = false; rig.video.on = false
  rig.lines = [0, 0, 0, 0]
  syncRig()
  rig.walk.x = -1.1; rig.walk.z = 3.0; rig.walk.yaw = 0
  setMood(0, 0.5); setPad(0)
  s.setPhase('room')
  moveTo('overview', 2.4)
}

if (typeof window !== 'undefined') (window as unknown as { __dir: unknown }).__dir = { startTwist, twistPick }
