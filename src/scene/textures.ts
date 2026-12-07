import * as THREE from 'three'
import { SCRIPT } from '../data/script'

// الألوان الخمسة الإلزامية — لا شيء غيرها.
export const C = { navy: '#0B1020', blue: '#527EDB', warm: '#F7F7F2', amber: '#F2A900', steel: '#7B8496' }
const FONT = '"IBM Plex Sans Arabic", "Alexandria", system-ui, sans-serif'

const mk = (w: number, h: number) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d')!; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'
  return { c, x }
}
const tex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t
}
const grain = (x: CanvasRenderingContext2D, w: number, h: number, a: number, color = '255,255,255') => {
  for (let i = 0; i < w * h * 0.012; i++) { x.fillStyle = `rgba(${color},${Math.random() * a})`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5) }
}

export function buildTextures() {
  /* لافتة فوق الباب */
  const s = mk(1024, 256)
  s.x.fillStyle = C.navy; s.x.fillRect(0, 0, 1024, 256)
  s.x.strokeStyle = C.steel; s.x.lineWidth = 6; s.x.strokeRect(10, 10, 1004, 236)
  s.x.fillStyle = C.warm; s.x.font = `600 76px ${FONT}`; s.x.fillText(SCRIPT.doorSign[0], 512, 95)
  s.x.fillStyle = C.steel; s.x.font = `400 62px ${FONT}`; s.x.fillText(SCRIPT.doorSign[1], 512, 175)
  const sign = tex(s.c)

  /* لوحة الرقم والرمز على الباب */
  const p = mk(512, 512)
  p.x.fillStyle = C.navy; p.x.fillRect(0, 0, 512, 512)
  p.x.strokeStyle = C.steel; p.x.lineWidth = 8; p.x.strokeRect(14, 14, 484, 484)
  p.x.fillStyle = C.warm; p.x.font = `700 200px ${FONT}`; p.x.direction = 'ltr'; p.x.fillText('07', 256, 190)
  p.x.strokeStyle = C.blue; p.x.lineWidth = 10; p.x.beginPath()
  p.x.arc(256, 372, 62, 0, Math.PI * 2); p.x.moveTo(256, 300); p.x.lineTo(256, 444); p.x.moveTo(194, 372); p.x.lineTo(318, 372); p.x.stroke()
  p.x.fillStyle = C.steel; p.x.fillRect(150, 462, 212, 6)
  const plate = tex(p.c)

  /* الشاشة (ديناميكية: تشويش + نص) */
  const sc = mk(512, 384)
  const screen = tex(sc.c)
  const drawScreen = (progress: number, t: number, noise: boolean, off = false) => {
    const { x } = sc
    x.fillStyle = C.navy; x.fillRect(0, 0, 512, 384)
    if (off) { screen.needsUpdate = true; return }
    x.fillStyle = C.blue; x.font = `600 38px ${FONT}`; x.direction = 'rtl'
    x.fillText(SCRIPT.screenIdle[0], 256, 130)
    x.fillStyle = C.warm; x.font = `500 46px ${FONT}`
    x.fillText(SCRIPT.screenIdle[1].replace('{p}', String(progress)), 256, 200)
    x.fillStyle = C.steel; x.fillRect(96, 252, 320, 10)
    x.fillStyle = C.blue; x.fillRect(96, 252, 320 * (progress / 100), 10)
    if (noise) {
      for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(247,247,242,${Math.random() * 0.14})`; x.fillRect(0, Math.random() * 384, 512, 1 + Math.random() * 2) }
      const gl = Math.sin(t * 3.1) > 0.93
      if (gl) { x.drawImage(sc.c, 0, 120, 512, 40, (Math.random() - 0.5) * 24, 120, 512, 40) }
    }
    for (let y = 0; y < 384; y += 4) { x.fillStyle = 'rgba(11,16,32,0.35)'; x.fillRect(0, y, 512, 1.5) }
    screen.needsUpdate = true
  }
  drawScreen(0, 0, true)

  /* واجهة السؤال على شاشة اللابتوب: الأزرار هنا ثم تُضغط في المشهد */
  const rr = (x: CanvasRenderingContext2D, X: number, Y: number, W: number, H: number, r: number) => {
    x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath()
  }
  /* بطاقة الطالب (موشن جرافيك على شاشة اللابتوب) بعد اختيار «أنا» + إصبع يضغط */
  const drawProfile = (k: number, t: number) => {
    const { x } = sc
    const P = SCRIPT.profile
    const cl = (v: number) => Math.max(0, Math.min(1, v))
    const ease = (v: number) => v * v * (3 - 2 * v)
    x.fillStyle = C.navy; x.fillRect(0, 0, 512, 384)
    x.direction = 'rtl'; x.textBaseline = 'middle'; x.textAlign = 'right'
    x.fillStyle = C.steel; x.font = `600 22px ${FONT}`; x.fillText(P.title, 488, 30)
    x.fillStyle = 'rgba(123,132,150,.5)'; x.fillRect(24, 52, 464, 2)
    // الصورة الرمزية: تبدأ فارغة (؟) ثم تصير «أنت» أصفر/أحمر
    const you = ease(cl((k - 0.26) / 0.18))
    const cx = 120, cy = 150
    x.save(); x.translate(cx, cy)
    const g = x.createLinearGradient(0, -40, 0, 110)
    g.addColorStop(0, '#FFC800'); g.addColorStop(0.55, '#F2742B'); g.addColorStop(1, 'rgba(229,38,43,0.05)')
    x.globalAlpha = 0.35 + 0.65 * you
    x.fillStyle = you > 0.02 ? g : 'rgba(82,126,219,.25)'
    x.beginPath(); x.arc(0, -10, 34, 0, 7); x.fill()
    x.beginPath(); x.moveTo(-62, 118); x.bezierCurveTo(-62, 50, -42, 26, 0, 24); x.bezierCurveTo(42, 26, 62, 50, 62, 118); x.closePath(); x.fill()
    x.globalAlpha = 1
    if (you < 0.98) { x.strokeStyle = C.blue; x.lineWidth = 3; x.setLineDash([8, 8]); x.beginPath(); x.arc(0, -10, 34, 0, 7); x.stroke(); x.setLineDash([]); x.fillStyle = C.blue; x.textAlign = 'center'; x.font = `700 40px ${FONT}`; x.fillText('؟', 0, -8) }
    if (you > 0.05 && you < 0.98) { x.fillStyle = 'rgba(229,38,43,.55)'; x.fillRect(-62 + (Math.sin(t * 40) * 6), -40 + you * 150, 124, 4) }
    x.restore()
    x.textAlign = 'right'
    // الصفوف
    const typed = (s: string, p: number) => s.slice(0, Math.floor(s.length * cl(p)))
    x.fillStyle = C.steel; x.font = `500 20px ${FONT}`; x.fillText(P.name, 488, 92); x.fillText(P.status, 488, 170); x.fillText(P.done, 488, 250)
    x.font = `800 36px ${FONT}`
    const n = typed(P.you, (k - 0.3) / 0.08)
    x.fillStyle = '#E5262B'; x.fillText(n, 488, 126)
    if (cl((k - 0.38) / 0.06) > 0) { x.fillStyle = 'rgba(229,38,43,.9)'; x.fillRect(488 - 90 * cl((k - 0.38) / 0.06), 150, 90 * cl((k - 0.38) / 0.06), 3) }
    x.font = `700 28px ${FONT}`; x.fillStyle = '#FFC800'
    x.fillText(typed(P.ready, (k - 0.5) / 0.25), 488, 206)
    // شريط الاكتمال
    const bar = ease(cl((k - 0.08) / 0.6))
    x.fillStyle = 'rgba(123,132,150,.35)'; x.fillRect(250, 276, 238, 14)
    const bg = x.createLinearGradient(488, 0, 250, 0); bg.addColorStop(0, '#FFC800'); bg.addColorStop(1, '#E5262B')
    x.fillStyle = bg; x.fillRect(488 - 238 * bar, 276, 238 * bar, 14)
    x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = C.warm; x.font = `700 26px ${FONT}`; x.fillText(`${Math.round(bar * 100)}%`, 40, 283)
    x.direction = 'rtl'
    for (let y = 0; y < 384; y += 4) { x.fillStyle = 'rgba(11,16,32,0.28)'; x.fillRect(0, y, 512, 1.5) }
    screen.needsUpdate = true
  }
  /* «فيديو» يشتغل داخل اللابتوب: من سبقك (أزرق) ثم أنت (أصفر/أحمر) */
  const drawVideo = (k: number, t: number) => {
    const { x } = sc
    const cl = (v: number) => Math.max(0, Math.min(1, v))
    x.direction = 'rtl'; x.textBaseline = 'middle'; x.textAlign = 'center'
    const bg = x.createRadialGradient(256 + Math.sin(t * 0.8) * 60, 170, 10, 256, 190, 330)
    bg.addColorStop(0, '#16224a'); bg.addColorStop(1, '#070B18')
    x.fillStyle = bg; x.fillRect(0, 0, 512, 384)
    const sil = (cx: number, cy: number, s: number, fill: CanvasGradient | string, a: number) => {
      x.save(); x.translate(cx, cy); x.scale(s, s); x.globalAlpha = a; x.fillStyle = fill
      x.beginPath(); x.arc(0, -34, 30, 0, 7); x.fill()
      x.beginPath(); x.moveTo(-58, 110); x.bezierCurveTo(-58, 44, -38, 14, 0, 12); x.bezierCurveTo(38, 14, 58, 44, 58, 110); x.closePath(); x.fill()
      x.restore()
    }
    const strips = (draw: () => void, amp: number) => {
      for (let y = 40; y < 340; y += 30) { x.save(); x.beginPath(); x.rect(0, y, 512, 30); x.clip(); x.translate((Math.random() - 0.5) * amp, 0); draw(); x.restore() }
    }
    // الأول: من سبقك — أزرق، يتلاشى مع تشويش
    const a1 = cl(k / 0.12) * (1 - cl((k - 0.42) / 0.14))
    const gB = x.createLinearGradient(0, 80, 0, 250); gB.addColorStop(0, 'rgba(82,126,219,.95)'); gB.addColorStop(1, 'rgba(82,126,219,0)')
    if (a1 > 0) { const gl = k > 0.38 && k < 0.58; if (gl) strips(() => sil(256, 170, 1.15, gB, a1), 36); else sil(256, 170, 1.15, gB, a1) }
    // الثاني: أنت — أصفر/أحمر مشفّر
    const a2 = cl((k - 0.5) / 0.14)
    const gY = x.createLinearGradient(0, 80, 0, 250); gY.addColorStop(0, '#FFC800'); gY.addColorStop(0.55, '#F2742B'); gY.addColorStop(1, 'rgba(229,38,43,0)')
    if (a2 > 0) {
      const burst = Math.sin(t * 5.3) > 0.82 || (k > 0.5 && k < 0.6)
      if (burst) { x.save(); x.globalCompositeOperation = 'screen'; sil(256 + 7, 170, 1.22, 'rgba(229,38,43,.7)', a2 * 0.8); x.restore(); strips(() => sil(256, 170, 1.22, gY, a2), 20) }
      else sil(256, 170, 1.22, gY, a2)
    }
    // إطار مشغّل فيديو
    x.textAlign = 'left'; x.direction = 'ltr'
    x.fillStyle = Math.sin(t * 6) > 0 ? '#E5262B' : 'rgba(229,38,43,.3)'; x.beginPath(); x.arc(30, 28, 6, 0, 7); x.fill()
    x.fillStyle = C.warm; x.font = `600 18px ${FONT}`; x.fillText(`00:0${Math.min(6, Math.floor(k * 7))}`, 44, 29)
    x.fillStyle = 'rgba(123,132,150,.4)'; x.fillRect(24, 352, 464, 4)
    const pg = x.createLinearGradient(24, 0, 488, 0); pg.addColorStop(0, '#527EDB'); pg.addColorStop(1, '#E5262B')
    x.fillStyle = pg; x.fillRect(24, 352, 464 * k, 4)
    x.fillStyle = C.warm; x.beginPath(); x.arc(24 + 464 * k, 354, 7, 0, 7); x.fill()
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(247,247,242,${Math.random() * 0.12})`; x.fillRect(Math.random() * 512, Math.random() * 384, 2, 1) }
    for (let y = 0; y < 384; y += 4) { x.fillStyle = 'rgba(11,16,32,0.3)'; x.fillRect(0, y, 512, 1.5) }
    screen.needsUpdate = true
  }
  const TW_BTN = { x: 56, w: 400, h: 60, y0: 148, gap: 12 }
  const drawTwist = (wrong: number, t: number) => {
    const { x } = sc
    x.fillStyle = C.navy; x.fillRect(0, 0, 512, 384)
    x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillStyle = '#E5262B'; x.font = `800 34px ${FONT}`; x.fillText(SCRIPT.twist[0], 256, 36)
    x.fillStyle = C.warm; x.font = `700 30px ${FONT}`; x.fillText(SCRIPT.twist[1], 256, 88)
    const pulse = 0.5 + 0.5 * Math.sin(t * 3)
    SCRIPT.twistOptions.forEach((o, i) => {
      const y = TW_BTN.y0 + i * (TW_BTN.h + TW_BTN.gap)
      const bad = wrong === i
      rr(x, TW_BTN.x, y, TW_BTN.w, TW_BTN.h, 6)
      x.fillStyle = bad ? '#E5262B' : 'rgba(82,126,219,0.16)'; x.fill()
      x.lineWidth = 3; x.strokeStyle = bad ? '#fff' : i === 2 ? `rgba(255,200,0,${0.55 + pulse * 0.0})` : C.blue; x.stroke()
      x.fillStyle = C.warm; x.font = `700 32px ${FONT}`; x.fillText(o, 256, y + TW_BTN.h / 2 + 2)
    })
    for (let y = 0; y < 384; y += 4) { x.fillStyle = 'rgba(11,16,32,0.28)'; x.fillRect(0, y, 512, 1.5) }
    screen.needsUpdate = true
  }

  /* غلاف الملف 01 */
  const f = mk(512, 700)
  f.x.fillStyle = C.navy; f.x.fillRect(0, 0, 512, 700)
  grain(f.x, 512, 700, 0.07)
  f.x.strokeStyle = C.steel; f.x.lineWidth = 6; f.x.strokeRect(24, 24, 464, 652)
  f.x.fillStyle = C.warm; f.x.fillRect(150, 90, 212, 120)
  f.x.fillStyle = C.navy; f.x.font = `700 92px ${FONT}`; f.x.direction = 'ltr'; f.x.fillText('01', 256, 152)
  f.x.fillStyle = C.steel; for (let i = 0; i < 3; i++) f.x.fillRect(150, 260 + i * 26, 212 - i * 40, 6)
  const cover = tex(f.c)

  /* الخريطة */
  const m = mk(1024, 700)
  const map = tex(m.c)
  const drawMap = (solved: boolean) => {
    const { x } = m
    x.fillStyle = C.navy; x.fillRect(0, 0, 1024, 700)
    x.strokeStyle = 'rgba(123,132,150,0.25)'; x.lineWidth = 1
    for (let i = 0; i < 1024; i += 48) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 700); x.stroke() }
    for (let i = 0; i < 700; i += 48) { x.beginPath(); x.moveTo(0, i); x.lineTo(1024, i); x.stroke() }
    x.strokeStyle = C.steel; x.lineWidth = 8; x.strokeRect(10, 10, 1004, 680)
    const pts: [number, number][] = [[880, 450], [700, 450], [700, 260], [500, 260], [500, 430], [300, 430], [150, 260]]
    x.lineWidth = 8; x.lineCap = 'round'
    const upTo = solved ? 5.4 : 1.2
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]]
      const k = Math.max(0, Math.min(1, upTo - i))
      if (k <= 0) { x.setLineDash([10, 16]); x.strokeStyle = C.steel; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); continue }
      x.setLineDash([]); x.strokeStyle = C.blue; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); x.stroke()
      if (k < 1) { x.setLineDash([10, 16]); x.strokeStyle = C.steel; x.beginPath(); x.moveTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); x.lineTo(b[0], b[1]); x.stroke() }
    }
    x.setLineDash([])
    const node = (px: number, py: number, label: string, col: string) => {
      x.fillStyle = C.navy; x.strokeStyle = col; x.lineWidth = 8; x.beginPath(); x.arc(px, py, 26, 0, 7); x.fill(); x.stroke()
      x.fillStyle = C.warm; x.font = `600 40px ${FONT}`; x.direction = 'rtl'; x.fillText(label, px, py - 62)
    }
    node(880, 450, SCRIPT.mapNodes[0], C.blue)
    node(150, 260, SCRIPT.mapNodes[1], C.steel)
    map.needsUpdate = true
  }
  drawMap(false)

  /* التقويم */
  const cl = mk(512, 700)
  const calendar = tex(cl.c)
  const drawCal = (clean: boolean) => {
    const { x } = cl
    x.fillStyle = C.warm; x.fillRect(0, 0, 512, 700)
    x.fillStyle = C.navy; x.fillRect(0, 0, 512, 120)
    x.fillStyle = C.warm; x.font = `600 56px ${FONT}`; x.direction = 'rtl'; x.fillText('ديسمبر 2026', 256, 62)
    x.fillStyle = C.navy; x.font = `500 38px ${FONT}`; x.direction = 'ltr'
    let d = 1
    for (let r = 0; r < 5; r++) for (let c2 = 0; c2 < 7; c2++) {
      const cx = 456 - c2 * 66, cy = 190 + r * 90
      const day = d++; if (day > 31) break
      if (clean && (day === 8 || day === 9)) {
        x.strokeStyle = C.amber; x.lineWidth = 7; x.beginPath(); x.arc(cx, cy, 34, 0, 7); x.stroke()
      }
      x.fillStyle = C.navy; x.fillText(String(day), cx, cy)
    }
    if (!clean) {
      x.fillStyle = 'rgba(123,132,150,0.82)'; x.fillRect(0, 0, 512, 700)
      grain(x, 512, 700, 0.5, '11,16,32')
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(247,247,242,${Math.random() * 0.16})`; x.fillRect(0, Math.random() * 700, 512, 2) }
    }
    calendar.needsUpdate = true
  }
  drawCal(false)

  /* بطاقة التعريف (ظهرها) */
  const b = mk(512, 320)
  b.x.fillStyle = C.steel; b.x.fillRect(0, 0, 512, 320)
  grain(b.x, 512, 320, 0.2, '11,16,32')
  b.x.fillStyle = C.navy
  for (let i = 0; i < 60; i++) b.x.fillRect(60 + i * 6.4, 190, 1 + (i * 7) % 4, 90)
  b.x.fillRect(60, 60, 140, 12); b.x.fillRect(60, 90, 90, 8)
  const idBack = tex(b.c)

  /* ورق مطبوع */
  const pp = mk(256, 340)
  pp.x.fillStyle = C.warm; pp.x.fillRect(0, 0, 256, 340)
  pp.x.fillStyle = C.steel
  for (let i = 0; i < 12; i++) pp.x.fillRect(24, 40 + i * 22, 208 - ((i * 37) % 70), 6)
  pp.x.fillStyle = C.amber; pp.x.fillRect(24, 14, 60, 8)
  const paper = tex(pp.c)

  return { sign, plate, screen, drawScreen, drawTwist, drawProfile, drawVideo, TW_BTN, cover, map, drawMap, calendar, drawCal, idBack, paper }
}
export type Textures = ReturnType<typeof buildTextures>
