import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion'
import { useGame } from '../store'
import { SCRIPT } from '../data/script'
import { EVENT } from '../data/event'
import { sfx } from '../audio'
import { afterCollect, scheduleStep, T } from '../director'
import { rig } from '../scene/rig'
import { DropTray, Inspect, Token } from './parts'

/* ───────── 01: الشهادة ───────── */
export function FileGame() {
  const [opened, setOpened] = useState(false)
  const y = useMotionValue(0)
  return (
    <Inspect>
      <div className="folder">
        <div className="cert">
          <svg viewBox="0 0 300 200" aria-hidden="true">
            <rect x="8" y="8" width="284" height="184" rx="4" fill="none" stroke="#0B1020" strokeWidth="2" />
            <rect x="16" y="16" width="268" height="168" rx="2" fill="none" stroke="#7B8496" strokeWidth="1" />
            <rect x="70" y="44" width="160" height="8" fill="#0B1020" />
            <rect x="96" y="64" width="108" height="5" fill="#7B8496" />
            <rect x="60" y="92" width="180" height="4" fill="#7B8496" />
            <rect x="60" y="106" width="150" height="4" fill="#7B8496" />
            <circle cx="150" cy="150" r="20" fill="none" stroke="#527EDB" strokeWidth="3" />
            <circle cx="150" cy="150" r="10" fill="#527EDB" />
          </svg>
          {opened && (
            <motion.div className="slip" initial={{ opacity: 0, y: 14, rotate: -9 }} animate={{ opacity: 1, y: 0, rotate: -4 }} transition={{ delay: 0.5 }}>
              {SCRIPT.note.map((l) => <p key={l}>{l}</p>)}
            </motion.div>
          )}
        </div>
        <motion.div
          className="cover" style={{ y }} drag="y" dragConstraints={{ top: -420, bottom: 0 }} dragElastic={0.08}
          onDragEnd={() => {
            if (y.get() < -120) { setOpened(true); sfx.paper(); animate(y, -430, { duration: 0.5 }); setTimeout(() => useGame.getState().say(SCRIPT.note, 4800), 900) }
            else animate(y, 0, { type: 'spring', stiffness: 200, damping: 20 })
          }}
        >
          <span className="cover-no">01</span>
          <span className="cover-hint" />
        </motion.div>
      </div>
      {opened && <Token label={SCRIPT.tokens[0]} onDrop={() => afterCollect(0)} />}
      <DropTray />
    </Inspect>
  )
}

/* ───────── 02: الطلبات المرفوضة ───────── */
export function Requests() {
  const [open, setOpen] = useState<number[]>([])
  const [voiced, setVoiced] = useState(false)
  const say = useGame((s) => s.say)
  useEffect(() => {
    if (open.length >= 3 && !voiced) {
      setVoiced(true)
      const t = setTimeout(() => say(SCRIPT.requestVoice, 5600, false, 'voice'), 700)
      return () => clearTimeout(t)
    }
  }, [open, voiced, say])
  return (
    <Inspect>
      <div className="monitor">
        <div className="grid4">
          {[0, 1, 2, 3].map((i) => {
            const o = open.includes(i)
            return (
              <button key={i} className={'req' + (o ? ' open' : '')} onClick={() => { if (!o) { sfx.paper(); setOpen((a) => [...a, i]); if (open.length < 2) useGame.getState().say([SCRIPT.requestStatus[i]], 2600, false, 'voice') } }}>
                <small>0{i + 1}</small>
                {o ? (
                  <motion.span className="stamp" initial={{ scale: 1.6, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: -6 }}>{SCRIPT.requestStatus[i]}</motion.span>
                ) : <span className="lines"><i /><i /><i /></span>}
              </button>
            )
          })}
        </div>
      </div>
      {voiced && <Token label={SCRIPT.tokens[1]} onDrop={() => afterCollect(1)} />}
      <DropTray />
    </Inspect>
  )
}

/* ───────── 03: الخريطة ───────── */
export function MapGame() {
  const [placed, setPlaced] = useState<number[]>([])
  const [shake, setShake] = useState(-1)
  const done = placed.length === 3
  const dot = useMotionValue(0)
  const say = useGame((s) => s.say)
  useEffect(() => {
    if (!done) return
    sfx.zap()
    animate(dot, 1, { duration: 2.2, ease: 'easeInOut' })
    const a = setTimeout(() => { say(SCRIPT.mapDone, 5200) }, 900)
    const b = setTimeout(() => afterCollect(2), 4600)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [done, dot, say])
  const tryDrop = (i: number, x: number, y: number) => {
    const els = document.elementsFromPoint(x - window.scrollX, y - window.scrollY)
    const slot = els.map((el) => el.closest('[data-slot]')).find(Boolean) as HTMLElement | undefined
    if (slot && Number(slot.dataset.slot) === i) { sfx.zap(); setPlaced((p) => [...p, i]) }
    else if (slot) { sfx.wrong(); setShake(i); setTimeout(() => setShake(-1), 400) }
  }
  const dotY = useMotionValue('0%')
  useEffect(() => dot.on('change', (v) => dotY.set(`${v * 78}%`)), [dot, dotY])
  return (
    <Inspect>
      <div className="mapbox">
        <div className="mnode start">{SCRIPT.mapNodes[0]}</div>
        <div className="mpath">
          <motion.i className="mdot" style={{ top: dotY }} />
          {SCRIPT.mapPieces.map((p, i) => (
            <div key={p} data-slot={i} className={'mslot' + (placed.includes(i) ? ' full' : '')}>{placed.includes(i) ? p : ''}</div>
          ))}
        </div>
        <div className={'mnode end' + (done ? ' cut' : '')}>{SCRIPT.mapNodes[1]}</div>
      </div>
      <div className="pieces">
        {SCRIPT.mapPieces.map((p, i) => !placed.includes(i) && (
          <motion.div
            key={p} className="piece" drag dragSnapToOrigin whileDrag={{ scale: 1.08 }}
            animate={shake === i ? { x: [0, -8, 8, -6, 0] } : {}}
            onDragEnd={(_, info) => tryDrop(i, info.point.x, info.point.y)}
          >{p}</motion.div>
        ))}
      </div>
    </Inspect>
  )
}

/* ───────── 04أ: التقويم (امسح الغبار) ───────── */
const PAGES = [
  [EVENT.title],
  EVENT.sessions.map((s) => `${s.display} — ${s.label}`),
  [EVENT.timeDisplay, EVENT.venue[1], EVENT.venue[2]],
]
export function CalendarGame() {
  const cv = useRef<HTMLCanvasElement>(null)
  const [clean, setClean] = useState(false)
  const [page, setPage] = useState(-1)
  useEffect(() => {
    const c = cv.current!; const x = c.getContext('2d')!
    c.width = 300; c.height = 380
    x.fillStyle = '#7B8496'; x.fillRect(0, 0, 300, 380)
    for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(11,16,32,${Math.random() * 0.35})`; x.fillRect(Math.random() * 300, Math.random() * 380, 2, 2) }
    for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(247,247,242,${Math.random() * 0.2})`; x.fillRect(0, Math.random() * 380, 300, 2) }
  }, [])
  const wipe = useRef({ n: 0 })
  const draw = (e: React.PointerEvent) => {
    if (clean || (e.buttons === 0 && e.pointerType === 'mouse')) return
    const c = cv.current!; const r = c.getBoundingClientRect(); const x = c.getContext('2d')!
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'
    x.beginPath(); x.arc((e.clientX - r.left) * (300 / r.width), (e.clientY - r.top) * (380 / r.height), 26, 0, 7); x.fill()
    if (++wipe.current.n % 6 === 0) {
      const d = x.getImageData(0, 0, 300, 380).data; let cleared = 0, tot = 0
      for (let i = 3; i < d.length; i += 4 * 90) { tot++; if (d[i] < 40) cleared++ }
      if (cleared / tot > 0.55) { setClean(true); sfx.power(); rig.calendarDone = true; T.current?.drawCal(true); setPage(0) }
    }
  }
  useEffect(() => {
    if (page < 0 || page >= 2) return
    const t = setTimeout(() => { sfx.paper(); setPage((p) => p + 1) }, 1900)
    return () => clearTimeout(t)
  }, [page])
  return (
    <Inspect>
      <div className="calbox">
        <div className="cal">
          <header>ديسمبر 2026</header>
          <div className="days">{Array.from({ length: 31 }, (_, i) => <span key={i} className={clean && (i === 7 || i === 8) ? 'hot' : ''}>{i + 1}</span>)}</div>
          <canvas ref={cv} className={'dust' + (clean ? ' gone' : '')} onPointerMove={draw} onPointerDown={draw} />
        </div>
        <div className="flip">
          <AnimatePresence mode="wait">
            {page >= 0 && (
              <motion.div key={page} className="flip-page" style={{ transformOrigin: 'top' }}
                initial={{ rotateX: -90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} exit={{ rotateX: 90, opacity: 0 }} transition={{ duration: 0.5 }}>
                {PAGES[page].map((l, i) => <p key={l} className={page === 0 ? 'big' : i === 0 && page === 2 ? 'time' : ''}>{l}</p>)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {page === 2 && <motion.button className="ghost" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} onClick={() => scheduleStep('calendar')}>متابعة</motion.button>}
      </div>
    </Inspect>
  )
}

/* ───────── 04ب: بطاقة التعريف ───────── */
export function CardGame() {
  const [flipped, setFlipped] = useState(false)
  const [bio, setBio] = useState(false)
  useEffect(() => { if (flipped) useGame.getState().say([SCRIPT.cardVoice], 3600, false, 'voice') }, [flipped])
  return (
    <Inspect>
      <div className="idwrap" onClick={() => { if (!flipped) { setFlipped(true); sfx.paper() } }}>
        <motion.div className="idcard" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ duration: 0.8, type: 'spring', stiffness: 60, damping: 14 }}>
          <div className="idface back"><i /><i /><i /><em>{[...Array(26)].map((_, i) => <b key={i} style={{ width: 1 + (i * 7) % 4 }} />)}</em></div>
          <div className="idface front">
            <img src="speaker.jpg" alt="" />
            <div><strong>{EVENT.host.name}</strong><span>{EVENT.host.role}</span></div>
          </div>
        </motion.div>
      </div>
      {flipped && (
        <motion.div className="idtext" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}>
          <p className="quote">{SCRIPT.cardLine}</p>
          {!bio ? <button className="ghost" onClick={() => setBio(true)}>{SCRIPT.speakerBtn}</button> : (
            <motion.p className="bio" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{EVENT.host.bio}</motion.p>
          )}
          <button className="ghost solid" onClick={() => scheduleStep('card')}>متابعة</button>
        </motion.div>
      )}
    </Inspect>
  )
}

/* ───────── الرمز الرابع ───────── */
export function Token4() {
  return (
    <Inspect>
      <div className="t4"><motion.div className="t4-ring" animate={{ scale: [1, 1.15, 1], opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 2.4 }} /></div>
      <Token label={SCRIPT.tokens[3]} onDrop={() => afterCollect(3)} />
      <DropTray />
    </Inspect>
  )
}
