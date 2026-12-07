import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGame, progress } from '../store'
import { rig } from '../scene/rig'
import { SCRIPT } from '../data/script'
import { EVENT } from '../data/event'
import { sfx, setMuteAudio, vibrate, speak } from '../audio'
import { lineDelays } from '../voiceMeta'
import { twistPick, replay, skipToFinal, startIntro, enterRoom } from '../director'
import { Icon, ICONS } from './parts'

/* شاشة التحميل الحقيقية + المس للبدء */
export function Loader({ pct }: { pct: number }) {
  const phase = useGame((s) => s.phase)
  return (
    <div className="loader">
      {phase === 'loading' ? (
        <>
          <div className="bar"><i style={{ width: `${pct}%` }} /></div>
          <p>جاري تجهيز الغرفة</p>
        </>
      ) : (
        <motion.button className="start" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={startIntro}>
          <Icon d={ICONS.vol} size={22} /> المس للبدء
        </motion.button>
      )}
    </div>
  )
}

/* المشهد الافتتاحي: شاشة سوداء → صوت → الباب → زر واحد */
export function Intro() {
  const [reveal, setReveal] = useState(false)
  useEffect(() => { const t = setTimeout(() => setReveal(true), 7200); return () => clearTimeout(t) }, [])
  return (
    <>
      <motion.div className="blackcurtain" initial={{ opacity: 1 }} animate={{ opacity: reveal ? 0 : 1 }} transition={{ duration: 2.4 }} style={{ pointerEvents: 'none' }} />
      <AnimatePresence>
        {reveal && (
          <motion.button className="enter" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 1.8 }} onClick={() => { sfx.tap(); enterRoom() }}>
            <Icon d={ICONS.enter} size={20} /> {SCRIPT.enter}
          </motion.button>
        )}
      </AnimatePresence>
    </>
  )
}

export function Hud() {
  const { phase, tokens, muted, setMuted, focus } = useGame()
  const inPlay = (phase === 'room' || phase === 'twist') && !focus
  const pct = progress(tokens)
  return (
    <>
      <button className="hud-btn mute" aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'} onClick={() => { setMuted(!muted); setMuteAudio(!muted) }}>
        <Icon d={muted ? ICONS.mute : ICONS.vol} size={22} />
      </button>
      {inPlay && (
        <>
          <div className="hud-prog" aria-label={`التقدم ${pct}%`}>
            <div className="ticks">{[0, 1, 2, 3].map((i) => <b key={i} className={tokens[i] ? 'on' : ''} />)}</div>
            <span>{pct}%</span>
          </div>
          <button className="hud-btn skip" onClick={skipToFinal}><Icon d={ICONS.skip} size={16} /> {SCRIPT.skip}</button>
        </>
      )}
    </>
  )
}

/* عصا المشي + زر امشِ */
export function WalkPad() {
  const { phase, focus, webgl } = useGame()
  const knob = useRef<HTMLDivElement>(null)
  const base = useRef<HTMLDivElement>(null)
  const [hint, setHint] = useState(true)
  useEffect(() => { const t = setTimeout(() => setHint(false), 9000); return () => clearTimeout(t) }, [])
  const show = phase === 'room' && !focus && webgl
  useEffect(() => { if (!show) { rig.input.x = 0; rig.input.y = 0 } }, [show])
  if (!show) return null
  const move = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect()
    const R = r.width / 2
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R)
    const m = Math.hypot(dx, dy)
    if (m > R * 0.8) { dx = (dx / m) * R * 0.8; dy = (dy / m) * R * 0.8 }
    knob.current!.style.transform = `translate(${dx}px,${dy}px)`
    rig.input.x = dx / (R * 0.8); rig.input.y = -dy / (R * 0.8)
    setHint(false)
  }
  const end = () => { rig.input.x = 0; rig.input.y = 0; if (knob.current) knob.current.style.transform = 'translate(0,0)' }
  return (
    <>
      <div className="stick" ref={base} role="application" aria-label="عصا التحكم بالمشي"
        onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); move(e) }}
        onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') move(e) }}
        onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
        <i /><b /><u /><s />
        <div className="knob" ref={knob} />
      </div>
      <button className="walkbtn" aria-label="امشِ للأمام"
        onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); rig.input.y = 1; setHint(false) }}
        onPointerUp={() => { rig.input.y = 0 }} onPointerCancel={() => { rig.input.y = 0 }} onLostPointerCapture={() => { rig.input.y = 0 }}>
        <Icon d="M12 19V5M5 12l7-7 7 7" size={22} /><span>امشِ</span>
      </button>
      <AnimatePresence>{hint && <motion.div className="walkhint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>{SCRIPT.walkHint}</motion.div>}</AnimatePresence>
    </>
  )
}

/* ترجمة حركية: كلمات تنزلق من قناع، شريط أصفر يمسح تحتها، ألوان متبدّلة */
const HIW = ['#527EDB', '#C4332F']
const HI = ['var(--yellow)', 'var(--yellow)', 'var(--red)', 'var(--blue)']
export function Subtitle() {
  const sub = useGame((s) => s.subtitle)
  const phase = useGame((s) => s.phase)
  // الكتابة فقط عند الشاشة السوداء أو دخول الباب الأبيض؛ غير ذلك الصوت وحده (الكلام مكتوب أصلًا في العناصر)
  const written = (phase === 'blackout' || phase === 'opening') && sub?.mode !== 'voice'
  const onWhite = phase === 'opening'
  useEffect(() => { if (sub && sub.mode !== 'text') speak(sub.lines, sub.clear) }, [sub?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const delays = sub ? lineDelays(sub.lines) : []
  return (
    <div className={'subs' + (onWhite ? ' onwhite' : '')} aria-live="polite">
      <AnimatePresence mode="wait">
        {sub && written && (
          <motion.div key={sub.id} className="kin" exit={{ opacity: 0, y: -10, filter: 'blur(6px)' }} transition={{ duration: 0.4 }}>
            {sub.lines.map((l, li) => (
              <motion.p key={l} className="kline">
                {l.split(' ').map((w, wi, arr) => (
                  <span className="kmask" key={wi}>
                    <motion.span className="kword"
                      initial={{ y: '115%', rotate: 5, opacity: 0, filter: 'blur(8px)' }}
                      animate={{ y: 0, rotate: 0, opacity: 1, filter: 'blur(0px)' }}
                      transition={{ delay: delays[li] + wi * 0.14, type: 'spring', stiffness: 260, damping: 20 }}
                      style={wi === arr.length - 1 ? { color: (onWhite ? HIW : HI)[(li + sub.id) % 2] } : undefined}>{w}</motion.span>
                  </span>
                ))}
                <motion.i className="kbar" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: delays[li] + 0.2, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }} />
              </motion.p>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* التويست: رسالة على شاشة الكمبيوتر */
export function Twist() {
  const phase = useGame((s) => s.phase)
  const [wrong, setWrong] = useState<number | null>(null)
  const webgl = useGame((s) => s.webgl)
  const shown = !webgl && (phase === 'twist' || phase === 'blackout')
  const [answered, setAnswered] = useState(false)
  useEffect(() => { if (phase === 'twist') setAnswered(false) }, [phase])
  return (
    <AnimatePresence>
      {shown && (
        <motion.div className={'twist' + (wrong !== null ? ' shake' : '')} initial={{ opacity: 0 }} animate={{ opacity: phase === 'twist' && !answered ? 1 : 0 }} exit={{ opacity: 0 }} transition={{ delay: phase === 'twist' ? 1.6 : 0, duration: 0.6 }}>
          <div className="term">
            {SCRIPT.twist.map((l, i) => <p key={l} className={i === 0 ? 'hi' : ''}>{l}</p>)}
            <div className="opts">
              {SCRIPT.twistOptions.map((o, i) => (
                <button key={o} onClick={() => {
                  const ok = twistPick(i)
                  if (ok) setAnswered(true)
                  else { setWrong(i); setTimeout(() => setWrong(null), 600) }
                }} className={wrong === i ? 'bad' : ''}>{o}</button>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function TwistResult() {
  const phase = useGame((s) => s.phase)
  return <AnimatePresence>{phase === 'blackout' && <motion.div className="blackout" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }} />}</AnimatePresence>
}

/* الدعوة النهائية: ملف نظيف */
const gcal = (d: string) =>
  `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(EVENT.title)}&dates=${d}T${EVENT.start}/${d}T${EVENT.end}&ctz=${EVENT.tz}&location=${encodeURIComponent(EVENT.venue.join('، '))}&details=${encodeURIComponent(EVENT.tagline)}`
const ics = (d: string) => {
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//mehni//AR', 'BEGIN:VEVENT', `UID:${d}@mehni`, `DTSTAMP:${d}T000000Z`, `DTSTART;TZID=${EVENT.tz}:${d}T${EVENT.start}`, `DTEND;TZID=${EVENT.tz}:${d}T${EVENT.end}`, `SUMMARY:${EVENT.title}`, `LOCATION:${EVENT.venue.join('، ')}`, `DESCRIPTION:${EVENT.tagline}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  return URL.createObjectURL(new Blob([body], { type: 'text/calendar;charset=utf-8' }))
}

export function Final() {
  const phase = useGame((s) => s.phase)
  const [cal, setCal] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const [toast, setToast] = useState('')
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2200) }
  const icsLinks = useRef<Record<string, string>>({})
  const getIcs = (d: string) => (icsLinks.current[d] ??= ics(d))
  const share = async () => {
    const text = `${EVENT.title}\n${EVENT.tagline}\n${EVENT.sessions.map((s) => `${s.label}: ${s.display}`).join(' · ')}\n${EVENT.timeDisplay}\n${EVENT.venue.join('، ')}`
    try { if (navigator.share) { await navigator.share({ title: EVENT.title, text, url: location.href }); return } } catch { /* ألغى المستخدم */ }
    try { await navigator.clipboard.writeText(`${text}\n${location.href}`); flash('تم نسخ الدعوة') } catch { flash('تعذّر النسخ') }
  }
  const rise = (i: number) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.9 + i * 0.12, duration: 0.8, ease: [0.2, 0.8, 0.2, 1] as number[] } })
  return (
    <AnimatePresence>
      {phase === 'final' && (
        <motion.div className="final" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.6 }}>
          <article className="file">
            <motion.header {...rise(0)}>
              <span className="org">جامعة طيبة</span><i className="tri" />
              <span className="stamp">دعوة مفتوحة</span>
            </motion.header>
            <motion.div className="hero" {...rise(1)}>
              <h1>{EVENT.title}</h1>
              <p className="tag">{EVENT.tagline}</p>
            </motion.div>
            <motion.section className="host" {...rise(2)}>
              <img src="speaker.jpg" alt="" />
              <div><small>مقدم اللقاء</small><strong>{EVENT.host.name}</strong><span>{EVENT.host.role}</span></div>
            </motion.section>
            <motion.section className="dates" {...rise(3)} aria-label="المواعيد">
              {EVENT.sessions.map((s) => {
                const [d, m, y] = s.display.split(' ')
                return (
                  <button key={s.id} className={'date' + (cal === s.id ? ' on' : '')} onClick={() => { sfx.tap(); setCal(cal === s.id ? null : s.id) }} aria-expanded={cal === s.id}>
                    <small>{s.label}</small><b>{d}</b><span>{m} {y}</span>
                    <em><Icon d={ICONS.cal} size={13} /> للتقويم</em>
                  </button>
                )
              })}
            </motion.section>
            <AnimatePresence initial={false}>
              {cal && (() => {
                const s = EVENT.sessions.find((x) => x.id === cal)!
                return (
                  <motion.div key={cal} className="pick" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                    <a href={gcal(s.date)} target="_blank" rel="noopener noreferrer">Google</a>
                    <a href={getIcs(s.date)} download={`mehni-${s.date}.ics`}>Apple / Outlook</a>
                  </motion.div>
                )
              })()}
            </AnimatePresence>
            <motion.section className="facts" {...rise(4)}>
              <div><small>الوقت</small><b>{EVENT.timeDisplay}</b></div>
              <div><small>المكان</small><b>{EVENT.venue.slice(1).join(' · ')}</b><span>{EVENT.venue[0]}</span></div>
            </motion.section>
            <motion.div className="about" {...rise(5)}>
              <button onClick={() => setMore((m) => !m)} aria-expanded={more}>عن اللقاء <Icon d={more ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7'} size={16} /></button>
              <AnimatePresence initial={false}>{more && <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>{EVENT.description}</motion.p>}</AnimatePresence>
            </motion.div>
            <motion.p className="closing" {...rise(6)}>{SCRIPT.closing}</motion.p>
            <motion.div className="acts" {...rise(7)}>
              <button className="primary" onClick={() => { sfx.tap(); setCal(cal ?? EVENT.sessions[0].id) }}><Icon d={ICONS.cal} size={18} /> {SCRIPT.buttons.calendar}</button>
              <div className="row2">
                <button onClick={share}><Icon d={ICONS.share} size={18} /> {SCRIPT.buttons.share}</button>
                <button onClick={() => { setCal(null); replay() }}><Icon d={ICONS.redo} size={18} /> {SCRIPT.buttons.replay}</button>
              </div>
            </motion.div>
          </article>
          <AnimatePresence>{toast && <motion.div className="toast" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{toast}</motion.div>}</AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* نسخة 2D إذا تعذر WebGL */
export function Fallback2D() {
  const { tokens, calendarDone, cardDone, phase, setFocus, focus } = useGame()
  const items: { id: 'file' | 'requests' | 'map' | 'calendar' | 'card'; label: string; done: boolean }[] = [
    { id: 'file', label: 'الملف 01', done: tokens[0] },
    { id: 'requests', label: 'الشاشة', done: tokens[1] },
    { id: 'map', label: 'الخريطة', done: tokens[2] },
    { id: 'calendar', label: 'التقويم', done: calendarDone },
    { id: 'card', label: 'البطاقة', done: cardDone },
  ]
  const open = phase === 'opening' || phase === 'final'
  return (
    <div className="f2d">
      <div className="f2d-strip">
        {items.map((it) => (
          <button key={it.id} disabled={phase !== 'room' || !!focus || it.done} className={'f2d-item' + (it.done ? ' done' : '')} onClick={() => { sfx.tap(); setFocus(it.id) }}>
            <span className={'f2d-shape ' + it.id} /><small>{it.label}</small>
          </button>
        ))}
        <div className={'f2d-door' + (open ? ' open' : '')}>
          <div className="f2d-segs">{tokens.map((t, i) => <b key={i} className={t ? 'on' : ''} />)}</div>
          <p>{SCRIPT.doorSign[0]}</p><p>{SCRIPT.doorSign[1]}</p>
        </div>
      </div>
    </div>
  )
}

/* ظلّ شخص بالخلفية: أزرق = "شخص سبقك"، دافئ = "أنت" */
/* الشخص: أزرق = من سبقك، أصفر/أحمر مُشفَّر (Glitch) = أنت. والنص يُكتب فوقه */
function Typed({ lines }: { lines: string[] }) {
  const [n, setN] = useState(0)
  const total = lines.reduce((a, l) => a + l.length, 0)
  useEffect(() => {
    setN(0)
    const id = setInterval(() => setN((v) => (v >= total ? v : v + 1)), 62)
    return () => clearInterval(id)
  }, [total])
  let left = n
  return (
    <div className="gtxt" dir="rtl">
      {lines.map((l, li) => {
        const shown = l.slice(0, Math.max(0, Math.min(l.length, left))); left -= l.length
        const k = shown.indexOf(':')
        const head = k >= 0 ? shown.slice(0, k + 1) : shown
        const tail = k >= 0 ? shown.slice(k + 1) : ''
        const active = shown.length > 0 && shown.length < l.length
        return (
          <p key={l} className={'gl' + li}>
            <span className="gh1">{head}</span><span className="gh2">{tail}</span>
            {active && <i className="caret" />}
          </p>
        )
      })}
    </div>
  )
}

export function Ghost() {
  const g = useGame((s) => s.ghost)
  const text = useGame((s) => s.ghostText)
  return (
    <>
      <AnimatePresence>
        {g > 0 && (
          <motion.div key="ghost" className={'specter g' + g} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: g === 2 ? 1.12 : 1 }} exit={{ opacity: 0, scale: 1.2 }} transition={{ duration: 1.6, ease: [0.2, 0.7, 0.2, 1] }}>
            <svg viewBox="0 0 100 220" aria-hidden="true">
              <defs>
                <linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.95" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient>
                <linearGradient id="gy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFC800" stopOpacity="0.95" /><stop offset="0.55" stopColor="#F2742B" stopOpacity="0.8" /><stop offset="1" stopColor="#E5262B" stopOpacity="0" /></linearGradient>
                <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E5262B" stopOpacity="0.9" /><stop offset="1" stopColor="#E5262B" stopOpacity="0" /></linearGradient>
              </defs>
              {g === 2 && <g className="gl-r"><circle cx="50" cy="36" r="22" fill="url(#gr)" /><path d="M12 220 C12 120 24 78 50 74 C76 78 88 120 88 220 Z" fill="url(#gr)" /></g>}
              <g className={g === 2 ? 'gl-y' : ''}>
                <circle cx="50" cy="36" r="22" fill={g === 2 ? 'url(#gy)' : 'url(#gf)'} />
                <path d="M12 220 C12 120 24 78 50 74 C76 78 88 120 88 220 Z" fill={g === 2 ? 'url(#gy)' : 'url(#gf)'} />
              </g>
            </svg>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {text.length > 0 && (
          <motion.div key="gtxt" className="gtxtwrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.8 }}>
            <Typed lines={text} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
