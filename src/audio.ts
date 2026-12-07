// محرك صوت: إجرائي بالكامل (ريفيرب، محيط حي، باد موسيقي يتطوّر مع التقدم، مؤثرات فويلي)
// + حزمة اختيارية جاهزة من ElevenLabs (public/audio/manifest.json) تُستخدم تلقائيًا إن وُجدت.
import { useGame } from './store'
import { setVoiceDur } from './voiceMeta'

type Pack = { voice?: Record<string, string>; sfx?: Record<string, string> }

let ctx: AudioContext | null = null
let master: GainNode, bus: GainNode, send: GainNode, amb: GainNode, padBus: GainNode
let noiseBuf: AudioBuffer, whiteBuf: AudioBuffer
let started = false
let timers: ReturnType<typeof setTimeout>[] = []
let pack: Pack = {}
const buffers = new Map<string, AudioBuffer>()
let packReady: Promise<void> = Promise.resolve()
let playing: AudioBufferSourceNode[] = []

const muted = () => useGame.getState().muted

/* ───────── مصادر الضجيج والريفيرب ───────── */
const brown = (c: AudioContext) => {
  const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = b.getChannelData(0); let last = 0
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 }
  return b
}
const white = (c: AudioContext) => {
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return b
}
const impulse = (c: AudioContext, secs = 2.8) => {
  const n = Math.floor(c.sampleRate * secs); const b = c.createBuffer(2, n, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0
    for (let i = 0; i < n; i++) {
      const k = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.9 - k * 0.8)
      d[i] = lp * Math.pow(1 - k, 2.4)
    }
  }
  return b
}
const toOut = (n: AudioNode, wet = 0.25) => { n.connect(bus); if (wet > 0) { const g = ctx!.createGain(); g.gain.value = wet; n.connect(g).connect(send) } }

export function startAudio() {
  if (started) { ctx?.resume(); return }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.01; comp.release.value = 0.25
    master = ctx.createGain(); master.gain.value = muted() ? 0 : 0.95
    master.connect(comp).connect(ctx.destination)
    bus = ctx.createGain(); bus.connect(master)
    const conv = ctx.createConvolver(); conv.buffer = impulse(ctx)
    send = ctx.createGain(); send.gain.value = 1; send.connect(conv)
    const rvOut = ctx.createGain(); rvOut.gain.value = 0.85; conv.connect(rvOut).connect(master)
    noiseBuf = brown(ctx); whiteBuf = white(ctx)
    buildAmbience(); buildPad()
    started = true
    scheduleEvents()
    packReady = loadPack()
  } catch { /* لا صوت */ }
}

/* ───────── المحيط الصناعي ───────── */
function buildAmbience() {
  const c = ctx!
  amb = c.createGain(); amb.gain.value = 0; toOut(amb, 0.18)
  const lfo = (freq: number, depth: number, target: AudioParam) => {
    const o = c.createOscillator(); o.frequency.value = freq; const g = c.createGain(); g.gain.value = depth
    o.connect(g).connect(target); o.start()
  }
  // رياح/آلات بعيدة
  const n = c.createBufferSource(); n.buffer = noiseBuf; n.loop = true
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 230
  const ng = c.createGain(); ng.gain.value = 0.5; lfo(0.07, 0.18, ng.gain)
  n.connect(lp).connect(ng).connect(amb); n.start()
  // درون منخفض متموّج
  const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 280; dl.Q.value = 2; lfo(0.05, 90, dl.frequency)
  const dg = c.createGain(); dg.gain.value = 0.06
  for (const f of [55, 55.4, 82.5]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(dl); o.start() }
  dl.connect(dg).connect(amb)
  // طنين كهربائي
  for (const [f, v] of [[55, 0.02], [110, 0.008]] as const) {
    const o = c.createOscillator(); o.frequency.value = f; const g = c.createGain(); g.gain.value = v; o.connect(g).connect(amb); o.start()
  }
  // تهوية
  const vn = c.createBufferSource(); vn.buffer = whiteBuf; vn.loop = true
  const vb = c.createBiquadFilter(); vb.type = 'bandpass'; vb.frequency.value = 1100; vb.Q.value = 0.6; lfo(0.11, 300, vb.frequency)
  const vg = c.createGain(); vg.gain.value = 0.006
  vn.connect(vb).connect(vg).connect(amb); vn.start()
  amb.gain.linearRampToValueAtTime(0.32, c.currentTime + 3)
}

const tone = (f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', delay = 0, wet = 0.2, dest?: AudioNode) => {
  if (!ctx || muted()) return
  const t = ctx.currentTime + delay
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t)
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur)
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g); if (dest) g.connect(dest); else toOut(g, wet)
  o.start(t); o.stop(t + dur + 0.05)
}
const burst = (dur: number, type: BiquadFilterType, f: number, vol: number, q = 1, delay = 0, wet = 0.2, f2?: number, src: 'w' | 'b' = 'w') => {
  if (!ctx || muted()) return
  const t = ctx.currentTime + delay
  const s = ctx.createBufferSource(); s.buffer = src === 'w' ? whiteBuf : noiseBuf
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur)
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(fl).connect(g); toOut(g, wet); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05)
}

/* ───────── باد موسيقي يتطوّر مع التقدم ───────── */
type Voice = { stop: (s: number) => void }
let pad: Voice[] = []
function buildPad() { padBus = ctx!.createGain(); padBus.gain.value = 1; toOut(padBus, 0.55) }
function padVoice(freq: number, vol: number, fade = 3): Voice {
  const c = ctx!
  const g = c.createGain(); g.gain.value = 0
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1100; f.Q.value = 0.4
  const os = [-6, 0, 7].map((d, i) => { const o = c.createOscillator(); o.type = i === 1 ? 'triangle' : 'sine'; o.frequency.value = freq; o.detune.value = d; o.connect(f); o.start(); return o })
  const lfo = c.createOscillator(); lfo.frequency.value = 0.12 + Math.random() * 0.1; const lg = c.createGain(); lg.gain.value = vol * 0.35
  lfo.connect(lg).connect(g.gain); lfo.start()
  f.connect(g).connect(padBus)
  g.gain.linearRampToValueAtTime(vol, c.currentTime + fade)
  return { stop: (s) => { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + s); os.forEach((o) => o.stop(t + s + 0.1)); lfo.stop(t + s + 0.1) } }
}
const NOTES = { A2: 110, E3: 164.81, A3: 220, C4: 261.63, Cs4: 277.18, E4: 329.63, A4: 440, Bb3: 233.08 }
export function setPad(stage: 0 | 1 | 2 | 3 | 4 | 'twist' | 'final') {
  if (!ctx || muted()) return
  pad.forEach((v) => v.stop(2)); pad = []
  const add = (f: number, v: number) => pad.push(padVoice(f, v))
  if (stage === 0) return
  if (stage === 'twist') { add(NOTES.A2, 0.05); add(NOTES.Bb3, 0.025); add(NOTES.E3, 0.04); return }
  if (stage === 'final') { add(NOTES.A2, 0.05); add(NOTES.E3, 0.04); add(NOTES.A3, 0.04); add(NOTES.Cs4, 0.035); add(NOTES.E4, 0.03); add(NOTES.A4, 0.02); return }
  add(NOTES.A2, 0.045)
  if (stage >= 2) add(NOTES.E3, 0.035)
  if (stage >= 3) add(NOTES.A3, 0.03)
  if (stage >= 4) add(NOTES.C4, 0.028)
}

/* ───────── أحداث عشوائية في الغرفة ───────── */
function scheduleEvents() {
  const loop = (fn: () => void, min: number, max: number) => {
    const tick = () => { fn(); timers.push(setTimeout(tick, min + Math.random() * (max - min))) }
    timers.push(setTimeout(tick, min + Math.random() * (max - min)))
  }
  loop(() => { if (muted()) return; burst(1.4, 'lowpass', 140, 0.12, 1, 0, 0.5, 70, 'b'); tone(48, 36, 0.8, 0.16, 'sine', 0.02, 0.4) }, 4500, 10000) // قرقعة بعيدة
  // لحن هادئ متفرّق (بيانو ناعم) حسب التقدم
  const scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25]
  loop(() => { if (muted()) return; const n = scale[Math.floor(Math.random() * scale.length)] * (Math.random() > 0.7 ? 2 : 1); tone(n, n, 3.2, 0.035, 'sine', 0, 0.9); tone(n * 2, n * 2, 1.8, 0.01, 'sine', 0, 0.9) }, 3500, 7500)
}

export function setMuteAudio(m: boolean) {
  if (master && ctx) master.gain.linearRampToValueAtTime(m ? 0 : 0.95, ctx.currentTime + 0.1)
  if (m) try { speechSynthesis.cancel() } catch { /* */ }
}

export const vibrate = (ms: number | number[] = 12) => { try { navigator.vibrate?.(ms) } catch { /* */ } }

/* ───────── حزمة ElevenLabs الاختيارية ───────── */
async function loadPack(): Promise<void> {
  try {
    const r = await fetch('audio/manifest.json', { cache: 'no-cache' })
    if (!r.ok) return
    pack = await r.json()
    const all = [...Object.values(pack.voice ?? {}), ...Object.values(pack.sfx ?? {})]
    await Promise.all(all.map(async (u) => {
      try { const b = await (await fetch('audio/' + u)).arrayBuffer(); buffers.set(u, await ctx!.decodeAudioData(b)) } catch { /* ملف ناقص */ }
    }))
    for (const [line, u] of Object.entries(pack.voice ?? {})) { const b = buffers.get(u); if (b) setVoiceDur(line, b.duration) }
  } catch { /* لا حزمة */ }
}
const packBuf = (kind: 'voice' | 'sfx', key: string) => { const u = pack[kind]?.[key]; return u ? buffers.get(u) : undefined }
function playBuffer(buf: AudioBuffer, opts: { gain?: number; radio?: boolean; wet?: number; delay?: number; track?: boolean; cine?: boolean } = {}) {
  if (!ctx || muted()) return 0
  const s = ctx.createBufferSource(); s.buffer = buf
  let node: AudioNode = s
  if (opts.cine) {
    // نبرة سينمائية: أبطأ وأعمق قليلًا + جسم في الترددات المنخفضة + حضور ناعم
    s.playbackRate.value = 0.955
    const lo = ctx.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 190; lo.gain.value = 5
    const pr = ctx.createBiquadFilter(); pr.type = 'peaking'; pr.frequency.value = 2600; pr.Q.value = 0.9; pr.gain.value = 2.2
    const hi = ctx.createBiquadFilter(); hi.type = 'highshelf'; hi.frequency.value = 7000; hi.gain.value = -4
    node.connect(lo); lo.connect(pr); pr.connect(hi); node = hi
    // ضربة سفلية خفيفة عند بداية كل جملة
    const tt = ctx.currentTime + (opts.delay ?? 0)
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(78, tt); o.frequency.exponentialRampToValueAtTime(34, tt + 0.7)
    const og = ctx.createGain(); og.gain.setValueAtTime(0.0001, tt); og.gain.exponentialRampToValueAtTime(0.16, tt + 0.03); og.gain.exponentialRampToValueAtTime(0.0001, tt + 0.8)
    o.connect(og); toOut(og, 0.2); o.start(tt); o.stop(tt + 0.9)
  }
  if (opts.radio) {
    // لمسة «تسجيل قديم» خفيفة بدون تشويه: قصّ الترددات الطرفية فقط
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 220
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4800
    node.connect(hp); hp.connect(lp); node = lp
  }
  const g = ctx.createGain(); g.gain.value = opts.gain ?? 1; node.connect(g); toOut(g, opts.wet ?? 0.3)
  const t = ctx.currentTime + (opts.delay ?? 0); s.start(t)
  if (opts.track) { playing.push(s); s.onended = () => { playing = playing.filter((x) => x !== s) } }
  return buf.duration / (opts.cine ? 0.955 : 1)
}
const withPack = (key: string, proc: () => void, gain = 1) => () => { const b = packBuf('sfx', key); if (b) playBuffer(b, { gain, wet: 0.2 }); else proc() }

/* ───────── المؤثرات ───────── */
export const sfx = {
  tap: withPack('tap', () => { burst(0.05, 'highpass', 4500, 0.12, 1, 0, 0.1); tone(1800, 1200, 0.05, 0.03, 'sine', 0, 0.05); vibrate(8) }),
  step: () => { const f = 90 + Math.random() * 40; burst(0.13, 'lowpass', 520, 0.17, 1, 0, 0.35, 140, 'b'); tone(f * 6.5, f * 6, 0.07, 0.014, 'triangle', 0, 0.4); vibrate(4) },
  paper: withPack('paper', () => { for (let i = 0; i < 3; i++) burst(0.16, 'bandpass', 2200 + Math.random() * 1600, 0.2, 0.9, i * 0.11, 0.1, 3600); vibrate(10) }),
  power: withPack('power', () => { tone(60, 520, 0.7, 0.14, 'triangle', 0, 0.3); burst(0.2, 'highpass', 6000, 0.18, 1, 0.55); tone(1320, 1320, 0.25, 0.04, 'sine', 0.6, 0.5); vibrate([10, 30, 14]) }),
  crackle: () => { for (let i = 0; i < 3; i++) burst(0.05, 'bandpass', 1800 + Math.random() * 800, 0.04, 1, i * 0.045 + Math.random() * 0.03, 0.08) },
  zap: withPack('zap', () => { tone(1100, 80, 0.4, 0.1, 'triangle', 0, 0.35); burst(0.3, 'highpass', 4500, 0.16, 1, 0, 0.3); for (let i = 0; i < 4; i++) tone(1500 - i * 220, 500, 0.1, 0.05, 'sine', 0.1 + i * 0.07, 0.3); vibrate([16, 40, 16]) }),
  pickup: withPack('pickup', () => { [880, 1320, 1760].forEach((f, i) => tone(f, f, 0.55, 0.05, 'sine', i * 0.08, 0.7)); burst(0.35, 'bandpass', 4200, 0.06, 4, 0, 0.6); vibrate(14) }),
  wrong: withPack('wrong', () => { tone(170, 80, 0.3, 0.2, 'sine', 0, 0.2); tone(130, 70, 0.3, 0.15, 'sine', 0.12, 0.2); vibrate([30, 40, 30]) }),
  sting: withPack('sting', () => { tone(70, 50, 1.2, 0.16, 'triangle', 0, 0.6); burst(0.9, 'bandpass', 900, 0.14, 8, 0, 0.7, 300); [466, 493].forEach((f) => tone(f, f * 0.98, 1.4, 0.03, 'sine', 0, 0.8)); vibrate([30, 30, 60]) }),
  reveal: withPack('reveal', () => { burst(2.2, 'lowpass', 200, 0.22, 1, 0, 0.5, 5200, 'w'); tone(110, 330, 2.2, 0.06, 'triangle', 0, 0.6); tone(60, 30, 1, 0.3, 'sine', 2.1, 0.5) }),
  heart: () => { [0, 0.34].forEach((d) => tone(62, 38, 0.22, 0.28, 'sine', d, 0.3)); vibrate([20, 60, 30]) },
  blackout: withPack('blackout', () => {
    if (ctx && amb) { amb.gain.cancelScheduledValues(ctx.currentTime); amb.gain.setValueAtTime(amb.gain.value, ctx.currentTime); amb.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.18) }
    pad.forEach((v) => v.stop(0.3)); pad = []
    tone(70, 18, 0.9, 0.34, 'sine', 0, 0.2); burst(0.4, 'lowpass', 300, 0.3, 1, 0, 0.1, 60, 'b'); vibrate(40)
  }),
  restore: (secs = 3) => { if (ctx && amb) { amb.gain.cancelScheduledValues(ctx.currentTime); amb.gain.setValueAtTime(amb.gain.value, ctx.currentTime); amb.gain.linearRampToValueAtTime(0.32, ctx.currentTime + secs) } },
  door: withPack('door', () => {
    burst(3.4, 'lowpass', 280, 0.34, 1, 0, 0.4, 120, 'b')                       // هدير الباب
    tone(95, 210, 3.2, 0.05, 'triangle', 0.1, 0.4)                               // صفير المحرك
    burst(3, 'bandpass', 1400, 0.05, 6, 0.2, 0.3, 2600)
    burst(0.9, 'highpass', 5200, 0.14, 1, 0.1, 0.5, 1500)                        // هيدروليك
    tone(80, 40, 0.5, 0.42, 'triangle', 0.08, 0.3); tone(70, 33, 0.7, 0.42, 'triangle', 3.1, 0.4) // مزلاج
    for (let i = 0; i < 4; i++) burst(0.25, 'bandpass', 800 + i * 300, 0.15, 6, 0.4 + i * 0.6, 0.4)
    vibrate([60, 80, 60, 80, 120])
  }),
  hum: () => tone(120, 520, 1.5, 0.06, 'sine', 0, 0.5),
  chord: () => { [220, 277.18, 329.63, 440, 554.37].forEach((f, i) => tone(f, f, 4, 0.04, 'sine', i * 0.06, 0.9)); burst(1.5, 'highpass', 6000, 0.05, 1, 0, 0.8) },
}

/* ───────── الصوت البشري ───────── */
let voiceLang: SpeechSynthesisVoice | null | undefined
function pickVoice() {
  if (voiceLang !== undefined) return voiceLang
  try {
    const vs = speechSynthesis.getVoices()
    voiceLang = vs.find((v) => v.lang.toLowerCase().startsWith('ar')) || null
    if (!vs.length) voiceLang = undefined
  } catch { voiceLang = null }
  return voiceLang
}
/** clear=false: تسجيل مشوّش للطالب المفقود · clear=true: صوت واضح */
export function speak(lines: string[], clear = false) {
  if (muted()) return
  const run = () => {
    playing.forEach((s) => { try { s.stop() } catch { /* */ } }); playing = []
    let at = 0.15
    lines.forEach((l) => {
      const b = packBuf('voice', l)
      if (b) { const d = playBuffer(b, { gain: clear ? 1.1 : 1, radio: !clear, wet: clear ? 0.62 : 0.45, delay: at, track: true, cine: true }); at += d + 0.55; return }
      // سطر بلا تسجيل: همس ناعم بدل صوت روبوتي
      const d = Math.min(3.2, 0.9 + l.length * 0.07)
      burst(d, 'bandpass', clear ? 700 : 520, clear ? 0.07 : 0.05, 1.2, at, 0.6, clear ? 1100 : 760, 'b')
      tone(clear ? 196 : 164.8, clear ? 196 : 164.8, d + 0.6, 0.03, 'sine', at, 0.9)
      at += d + 0.55
    })
  }
  Promise.race([packReady, new Promise<void>((r) => setTimeout(r, 3500))]).then(run)
}
try { speechSynthesis.getVoices() } catch { /* */ }
