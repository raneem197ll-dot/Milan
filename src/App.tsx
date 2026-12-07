import { useEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { useGame } from './store'
import { buildTextures } from './scene/textures'
import { Scene } from './scene/Room'
import { moveTo, rig, POSES } from './scene/rig'
import { T, syncRig } from './director'
import { setMuteAudio } from './audio'
import { CalendarGame, CardGame, FileGame, MapGame, Requests, Token4 } from './ui/Discoveries'
import { Fallback2D, Final, Hud, Intro, Loader, Ghost, Subtitle, Twist, TwistResult, WalkPad } from './ui/Screens'

const hasWebGL = () => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}
const preload = (src: string) => new Promise<void>((r) => { const i = new Image(); i.onload = i.onerror = () => r(); i.src = src })

export default function App() {
  const { phase, focus, webgl, setPhase, setWebgl, muted } = useGame()
  const [pct, setPct] = useState(4)
  const [tex, setTex] = useState<ReturnType<typeof buildTextures> | null>(null)

  /* تحميل حقيقي: خطوط ← صور ← مجسمات/خامات ← WebGL */
  useEffect(() => {
    let alive = true
    ;(async () => {
      const gl = hasWebGL()
      setWebgl(gl)
      const step = (n: number) => alive && setPct(n)
      try { await Promise.race([Promise.all([document.fonts.load('600 40px "IBM Plex Sans Arabic"'), document.fonts.load('400 40px "IBM Plex Sans Arabic"'), document.fonts.load('700 40px "IBM Plex Sans Arabic"')]), new Promise((r) => setTimeout(r, 4000))]) } catch { /* */ }
      step(40)
      await preload('speaker.jpg')
      step(70)
      const t = buildTextures()
      T.current = t
      syncRig()
      if (!alive) return
      setTex(t)
      step(100)
      setMuteAudio(useGame.getState().muted)
      setTimeout(() => alive && setPhase('ready'), 350)
    })()
    return () => { alive = false }
  }, [setPhase, setWebgl])

  /* مخرج الكاميرا حسب العنصر المختار */
  useEffect(() => {
    if (!tex) return
    const st = useGame.getState().phase
    if (focus) moveTo((focus in POSES ? focus : 'requests') as keyof typeof POSES, 1.9)
    else if (st === 'room') moveTo('overview', 1.6)
  }, [focus, tex])

  useEffect(() => { if (phase === 'ready' || phase === 'intro') { rig.mode = 'fixed'; rig.p.x = 7.5; rig.p.y = 2.3; rig.p.z = 1.6; rig.l.x = 7.5; rig.l.y = 2.55; rig.l.z = -4.2 } }, [phase])
  useEffect(() => { setMuteAudio(muted) }, [muted])

  const playing = phase !== 'loading' && phase !== 'ready'
  return (
    <MotionConfig reducedMotion="user">
      <div className="app" data-phase={phase}>
        {tex && webgl && <Scene tex={tex} onLost={() => setWebgl(false)} />}
        {tex && !webgl && <Fallback2D />}
        <div className="vignette" /><div className="grain" />
        <div className="lbx top" /><div className="lbx bot" />
        {phase !== 'final' && <Hud />}
        <Subtitle />
        <Ghost />
        <WalkPad />
        {(phase === 'loading' || phase === 'ready') && <Loader pct={pct} />}
        {phase === 'intro' && <Intro />}
        {playing && (
          <>
            {focus === 'file' && <FileGame key="f" />}
            {focus === 'requests' && <Requests key="r" />}
            {focus === 'map' && <MapGame key="m" />}
            {focus === 'calendar' && <CalendarGame key="c" />}
            {focus === 'card' && <CardGame key="k" />}
            {focus === 'token4' && <Token4 key="t" />}
          </>
        )}
        <Twist /><TwistResult /><Final />
      </div>
    </MotionConfig>
  )
}
