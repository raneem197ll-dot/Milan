import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { useGame, type Focus } from '../store'
import { C, type Textures } from './textures'
import { rig, X_MIN, X_MAX, Z_MIN, Z_MAX, RM } from './rig'
import { sfx } from '../audio'
import { twistPick } from '../director'

const RED = '#E5262B'
const PAL = [new THREE.Color(C.blue), new THREE.Color(C.amber), new THREE.Color(RED), new THREE.Color(C.warm)]
const _w = new THREE.Color(C.warm), _o = new THREE.Color()
/** لون المزاج الحالي: أزرق ← برتقالي ← أبيض دافئ (من اللوحة فقط) */
export const moodColor = (m0: number) => {
  const m = Math.max(0, Math.min(3, m0 + rig.party.v * (1.4 + 1.4 * Math.sin(performance.now() * 0.006))))
  const i = Math.min(2, Math.floor(m))
  return _o.copy(PAL[i]).lerp(PAL[i + 1], m - i)
}

const DOOR_X = 7.5
const LINE_START: [number, number][] = [[-2.3, -2.15], [-1.4, -2.15], [-6.2, -3.8], [2.8, -3.8]]
const LINE_LANE = [-1.7, -1.35, -1.0, -0.65]

/* ---------- الكاميرا والمشي والإضاءة ---------- */
const keys = { l: false, r: false, f: false, b: false }
function Rig() {
  const { camera, gl, size } = useThree()
  const amb = useRef<THREE.AmbientLight>(null)
  const key = useRef<THREE.SpotLight>(null)
  const fl = useRef<THREE.PointLight>(null)
  const cool = useRef<THREE.PointLight>(null)
  const baseFov = useRef(62)
  const lastStep = useRef(0)
  const sm_ = useRef({ p: new THREE.Vector3(), l: new THREE.Vector3(), init: false })

  useEffect(() => {
    if (key.current) { key.current.target.position.set(-1.5, 0, -3); key.current.target.updateMatrixWorld() }
  }, [])

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    baseFov.current = size.width / size.height < 0.9 ? 68 : 50
    cam.fov = baseFov.current
    cam.updateProjectionMatrix()
  }, [camera, size])

  useEffect(() => {
    const el = gl.domElement
    let down = false, lastX = 0
    const ok = () => { const s = useGame.getState(); return s.phase === 'room' && !s.focus && rig.mode === 'walk' }
    const pd = (e: PointerEvent) => { if (!ok()) return; down = true; lastX = e.clientX }
    const pm = (e: PointerEvent) => {
      if (!down || !ok()) return
      const dx = e.clientX - lastX; lastX = e.clientX
      rig.walk.yaw = Math.max(-1.1, Math.min(1.1, rig.walk.yaw - dx * 0.0042))
    }
    const pu = () => { down = false }
    const kd = (e: KeyboardEvent, v: boolean) => {
      const k = e.key.toLowerCase()
      if (k === 'arrowleft' || k === 'a') keys.l = v
      if (k === 'arrowright' || k === 'd') keys.r = v
      if (k === 'arrowup' || k === 'w') keys.f = v
      if (k === 'arrowdown' || k === 's') keys.b = v
    }
    const down_ = (e: KeyboardEvent) => kd(e, true), up_ = (e: KeyboardEvent) => kd(e, false)
    el.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu)
    window.addEventListener('keydown', down_); window.addEventListener('keyup', up_)
    return () => { el.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('keydown', down_); window.removeEventListener('keyup', up_) }
  }, [gl])

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const st = useGame.getState()
    if (rig.mode === 'walk') {
      const can = st.phase === 'room' && !st.focus
      const ix = can ? Math.max(-1, Math.min(1, rig.input.x + (keys.r ? 1 : 0) - (keys.l ? 1 : 0))) : 0
      const iy = can ? Math.max(-1, Math.min(1, rig.input.y + (keys.f ? 1 : 0) - (keys.b ? 1 : 0))) : 0
      const mag = Math.min(1, Math.hypot(ix, iy))
      rig.moving += (mag - rig.moving) * Math.min(1, dt * 8)
      const w = rig.walk, sp = 2.5
      const fx = Math.sin(w.yaw), fz = -Math.cos(w.yaw), rx = Math.cos(w.yaw), rz = Math.sin(w.yaw)
      w.x = Math.min(X_MAX, Math.max(X_MIN, w.x + (rx * ix + fx * iy) * sp * dt))
      w.z = Math.min(Z_MAX, Math.max(Z_MIN, w.z + (rz * ix + fz * iy) * sp * dt))
      w.bob += rig.moving * dt * 9
      const s = Math.sin(w.bob)
      if (rig.moving > 0.2 && Math.sign(s) !== lastStep.current) { lastStep.current = Math.sign(s); sfx.step() }
      rig.p.x = w.x; rig.p.z = w.z; rig.p.y = 1.9 + (RM ? 0 : s * 0.04 * rig.moving)
      rig.l.x = w.x + fx * 8; rig.l.y = 1.6; rig.l.z = w.z + fz * 8
    }
    const br = RM ? 0 : 1
    // قصور ذاتي: الكاميرا تلحق الهدف بنعومة (حركة سينمائية بدل الحركة الآلية)
    const sm = sm_.current
    if (!sm.init) { sm.p.set(rig.p.x, rig.p.y, rig.p.z); sm.l.set(rig.l.x, rig.l.y, rig.l.z); sm.init = true }
    const kp = 1 - Math.exp(-dt * (rig.mode === 'walk' ? 5.5 : 4.2))
    const kl = 1 - Math.exp(-dt * (rig.mode === 'walk' ? 7 : 3.2))
    sm.p.x += (rig.p.x - sm.p.x) * kp; sm.p.y += (rig.p.y - sm.p.y) * kp; sm.p.z += (rig.p.z - sm.p.z) * kp
    sm.l.x += (rig.l.x - sm.l.x) * kl; sm.l.y += (rig.l.y - sm.l.y) * kl; sm.l.z += (rig.l.z - sm.l.z) * kl
    // اهتزاز ناعم منخفض التردد بدل العشوائي + تنفّس يدوي خفيف
    const sk = rig.shake.v * br
    const shx = (Math.sin(t * 17.3) * Math.sin(t * 5.1)) * 0.07 * sk
    const shy = (Math.sin(t * 13.1 + 1.7) * Math.sin(t * 4.3)) * 0.05 * sk
    camera.position.set(sm.p.x + Math.sin(t * 0.23) * 0.045 * br + shx, sm.p.y + Math.sin(t * 0.37) * 0.03 * br + shy, sm.p.z + Math.sin(t * 0.17) * 0.03 * br)
    camera.lookAt(sm.l.x + Math.sin(t * 0.19) * 0.06 * br, sm.l.y + Math.sin(t * 0.29 + 1) * 0.04 * br, sm.l.z)
    camera.rotateZ(rig.roll.v + Math.sin(t * 0.21) * 0.004 * br)
    const cam = camera as THREE.PerspectiveCamera
    const wantFov = baseFov.current + rig.fov.punch - rig.push.v
    if (Math.abs(cam.fov - wantFov) > 0.01) { cam.fov = wantFov; cam.updateProjectionMatrix() }

    const fkr = 1 - rig.flick.v * (Math.random() > 0.4 ? 0.92 : 0.2)
    const lit = (1 - rig.black.v) * rig.dim.v * fkr
    const fk = (1 - rig.black.v) * fkr
    const mc = moodColor(rig.mood.m)
    if (amb.current) amb.current.intensity = 0.38 * lit
    if (key.current) { key.current.intensity = 95 * Math.max(lit, 0.12 * fk); key.current.color.set(C.warm).lerp(mc, 0.12) }
    if (cool.current) { cool.current.intensity = (2.4 + rig.hall.v * 6 + rig.mood.m * 1.2) * fk * Math.max(lit, 0.4); cool.current.color.copy(mc) }
    if (fl.current) { fl.current.position.set(rig.focusLight.x, rig.focusLight.y, rig.focusLight.z); fl.current.intensity = rig.focusLight.v * 16 * fk; fl.current.color.set(C.warm).lerp(mc, 0.25) }
  })

  return (
    <>
      <ambientLight ref={amb} color={C.steel} intensity={0.38} />
      <spotLight ref={key} position={[-1.5, 4.8, -0.6]} angle={0.8} penumbra={1} intensity={95} color={C.warm} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} />
      <pointLight ref={cool} position={[DOOR_X, 3.2, -1.5]} color={C.blue} intensity={2.4} distance={12} />
      <pointLight position={[DOOR_X, 3.6, 1.2]} color={C.warm} intensity={9} distance={9} />
      <pointLight ref={fl} color={C.warm} distance={7} intensity={0} />
    </>
  )
}

/* ---------- نقطة تفاعل ---------- */
function Hotspot({ id, pos, size, hint, done, children }: { id: Exclude<Focus, null | 'token4'>; pos: [number, number, number]; size: [number, number, number]; hint: [number, number, number]; done: boolean; children?: React.ReactNode }) {
  const dot = useRef<THREE.Mesh>(null)
  const halo = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const { phase, focus } = useGame.getState()
    const on = phase === 'room' && !focus && !done
    const s = 0.75 + 0.25 * Math.sin(clock.elapsedTime * 2.2 + pos[0] * 1.3)
    const d = Math.hypot(rig.p.x - pos[0], rig.p.z - pos[2])
    const near = Math.max(0, Math.min(1, (4.5 - d) / 3))
    const col = moodColor(rig.mood.m)
    if (dot.current) { dot.current.visible = on; dot.current.scale.setScalar(s * (1 + near * 0.9)); (dot.current.material as THREE.MeshBasicMaterial).color.copy(col) }
    if (halo.current) { halo.current.visible = on; halo.current.scale.setScalar((1 + (1 - s) * 2.2) * (1 + near * 0.8)); (halo.current.material as THREE.MeshBasicMaterial).opacity = (0.28 + near * 0.5) * s; (halo.current.material as THREE.MeshBasicMaterial).color.copy(col) }
  })
  const click = (e: ThreeEvent<MouseEvent>) => {
    const { phase, focus, setFocus } = useGame.getState()
    if (e.delta > 6 || phase !== 'room' || focus) return
    e.stopPropagation(); sfx.tap(); setFocus(id)
  }
  return (
    <group position={pos}>
      {children}
      <mesh ref={dot} position={hint}><sphereGeometry args={[0.05, 16, 16]} /><meshBasicMaterial color={C.blue} toneMapped={false} /></mesh>
      <mesh ref={halo} position={hint}><ringGeometry args={[0.09, 0.115, 32]} /><meshBasicMaterial color={C.blue} transparent opacity={0.3} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      <mesh onClick={click} onPointerOver={() => { if (!done) document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
        <boxGeometry args={size} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

const steelMat = <meshStandardMaterial color={C.steel} roughness={0.45} metalness={0.7} />
const navyMat = <meshStandardMaterial color={C.navy} roughness={0.7} metalness={0.3} />

/* ---------- المكتب وما عليه ---------- */
function Desk({ tex }: { tex: Textures }) {
  const tokens = useGame((s) => s.tokens)
  const phase = useGame((s) => s.phase)
  const lamp = useRef<THREE.MeshBasicMaterial>(null)
  const screenMat = useRef<THREE.MeshStandardMaterial>(null)
  const leds = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const b = 1 - rig.black.v
    if (lamp.current) lamp.current.color.set(C.warm).multiplyScalar(0.25 + 0.75 * b)
    if (screenMat.current) screenMat.current.emissiveIntensity = 1.3 * b
    if (rig.video.on) { if (Math.floor(t * 20) !== Math.floor((t - dt) * 20)) tex.drawVideo(rig.video.t, t) }
    else if (rig.profile.on) { if (Math.floor(t * 20) !== Math.floor((t - dt) * 20)) tex.drawProfile(rig.profile.t, t) }
    else if (rig.twist.on) { if (Math.floor(t * 12) !== Math.floor((t - dt) * 12)) tex.drawTwist(rig.twist.wrong, t) }
    else if (rig.noise && !RM && !rig.black.v && Math.floor(t * 8) !== Math.floor((t - dt) * 8)) tex.drawScreen(rig.progress, t, true)
    leds.current.forEach((m, i) => { if (m) m.emissiveIntensity = (rig.tokens[i] ? 2.2 : 0) * b })
  })
  return (
    <group>
      <group position={[-1.5, 0, -2.8]}>
        <mesh position={[0, 0.9, 0]} castShadow receiveShadow><boxGeometry args={[3.2, 0.08, 1.4]} />{steelMat}</mesh>
        {[[-1.5, -0.62], [1.5, -0.62], [-1.5, 0.62], [1.5, 0.62]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.45, z]} castShadow><boxGeometry args={[0.08, 0.9, 0.08]} />{navyMat}</mesh>
        ))}
        <mesh position={[0.9, 0.55, 0]} castShadow><boxGeometry args={[1.0, 0.7, 1.2]} />{navyMat}</mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[-1.1 + i * 0.16, 0.94, 0.66]}>
            <boxGeometry args={[0.09, 0.02, 0.05]} />
            <meshStandardMaterial ref={(m) => { leds.current[i] = m }} color={C.steel} emissive={C.blue} emissiveIntensity={0} />
          </mesh>
        ))}
      </group>
      {/* الملف 01 */}
      <Hotspot id="file" pos={[-2.3, 0.98, -2.65]} size={[0.9, 0.5, 1.1]} hint={[0, 0.4, 0]} done={tokens[0]}>
        <mesh rotation={[0, 0.2, 0]} castShadow><boxGeometry args={[0.58, 0.05, 0.78]} /><meshStandardMaterial color={C.navy} roughness={0.6} /></mesh>
        <mesh position={[0, 0.0265, 0]} rotation={[-Math.PI / 2, 0, 0.2]}><planeGeometry args={[0.58, 0.78]} /><meshStandardMaterial map={tex.cover} roughness={0.7} /></mesh>
      </Hotspot>
      {/* الشاشة */}
      <Hotspot id="requests" pos={[-1.35, 1.0, -3.15]} size={[1.0, 0.9, 0.7]} hint={[0, 0.75, 0.2]} done={tokens[1]}>
        <mesh position={[0, 0.3, 0]} castShadow><boxGeometry args={[0.9, 0.68, 0.52]} />{steelMat}</mesh>
        <mesh position={[0, 0.3, 0.265]}><planeGeometry args={[0.74, 0.55]} /><meshStandardMaterial ref={screenMat} map={tex.screen} emissiveMap={tex.screen} emissive={C.warm} emissiveIntensity={1.3} roughness={0.2} /></mesh>
        <mesh position={[0, -0.02, 0.05]}><boxGeometry args={[0.3, 0.1, 0.3]} />{navyMat}</mesh>
        <pointLight position={[0, 0.4, 0.8]} color={C.blue} intensity={1.4} distance={2.5} />
        {phase === 'twist' && [0, 1, 2].map((i) => {
          const b = tex.TW_BTN
          const cy = b.y0 + i * (b.h + b.gap) + b.h / 2
          return (
            <mesh key={i} position={[0, 0.3 + (0.5 - cy / 384) * 0.55, 0.285]}
              onClick={(e) => { if (e.delta > 6 || !rig.twist.on) return; e.stopPropagation(); sfx.tap(); twistPick(i) }}
              onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
              <planeGeometry args={[0.74 * (b.w / 512), 0.55 * ((b.h + b.gap) / 384)]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          )
        })}
      </Hotspot>
      {/* الطلبات المطبوعة (تفتح نفس التحقيق) */}
      <Hotspot id="requests" pos={[-0.35, 0.96, -2.6]} size={[0.7, 0.3, 0.8]} hint={[0, 0.3, 0]} done={tokens[1]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[i * 0.02, i * 0.006, i * 0.015]} rotation={[-Math.PI / 2, 0, 0.35 - i * 0.28]}>
            <planeGeometry args={[0.42, 0.55]} /><meshStandardMaterial map={tex.paper} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </Hotspot>
      {/* مصباح معلّق */}
      <group position={[-1.5, 3.7, -2.6]}>
        <mesh><cylinderGeometry args={[0.15, 0.5, 0.35, 24, 1, true]} /><meshStandardMaterial color={C.navy} side={THREE.DoubleSide} metalness={0.5} roughness={0.5} /></mesh>
        <mesh position={[0, -0.1, 0]}><circleGeometry args={[0.28, 24]} /><meshBasicMaterial ref={lamp} color={C.warm} toneMapped={false} /></mesh>
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.015, 0.015, 1.5, 6]} />{navyMat}</mesh>
      </group>
    </group>
  )
}

/* ---------- خريطة وتقويم وبطاقة ---------- */
function Walls({ tex }: { tex: Textures }) {
  const tokens = useGame((s) => s.tokens)
  const calendarDone = useGame((s) => s.calendarDone)
  const cardDone = useGame((s) => s.cardDone)
  return (
    <group>
      <Hotspot id="map" pos={[-6.2, 2.3, -3.97]} size={[3.2, 2.3, 0.3]} hint={[0, 0, 0.2]} done={tokens[2]}>
        <mesh><boxGeometry args={[3.2, 2.25, 0.08]} />{steelMat}</mesh>
        <mesh position={[0, 0, 0.045]}><planeGeometry args={[3.0, 2.05]} /><meshStandardMaterial map={tex.map} emissiveMap={tex.map} emissive={C.warm} emissiveIntensity={0.28} roughness={0.5} /></mesh>
      </Hotspot>
      <Hotspot id="calendar" pos={[2.8, 2.1, -3.97]} size={[1.3, 1.75, 0.3]} hint={[0, 0, 0.2]} done={calendarDone}>
        <mesh><boxGeometry args={[1.18, 1.62, 0.08]} />{steelMat}</mesh>
        <mesh position={[0, 0, 0.045]}><planeGeometry args={[1.04, 1.45]} /><meshStandardMaterial map={tex.calendar} emissiveMap={tex.calendar} emissive={C.warm} emissiveIntensity={0.3} roughness={0.5} /></mesh>
      </Hotspot>
      <mesh position={[4.0, 0.45, -3.3]} castShadow receiveShadow><boxGeometry args={[1.2, 0.9, 0.7]} />{steelMat}</mesh>
      <Hotspot id="card" pos={[4.0, 0.93, -3.25]} size={[0.8, 0.4, 0.6]} hint={[0, 0.25, 0]} done={cardDone}>
        <mesh rotation={[-Math.PI / 2, 0, 0.25]}><planeGeometry args={[0.5, 0.32]} /><meshStandardMaterial map={tex.idBack} roughness={0.5} metalness={0.3} /></mesh>
      </Hotspot>
    </group>
  )
}

/* ---------- الباب والقاعة ---------- */
function Door({ tex }: { tex: Textures }) {
  const L = useRef<THREE.Mesh>(null)
  const Rr = useRef<THREE.Mesh>(null)
  const hall = useRef<THREE.MeshBasicMaterial>(null)
  const hallLight = useRef<THREE.PointLight>(null)
  const spill = useRef<THREE.SpotLight>(null)
  const plateRef = useRef<THREE.Mesh>(null)
  const segs = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  useEffect(() => { if (spill.current) { spill.current.target.position.set(DOOR_X, 0, 2); spill.current.target.updateMatrixWorld() } }, [])
  useFrame(() => {
    const o = rig.door.open
    if (plateRef.current) plateRef.current.visible = o < 0.02
    if (L.current) L.current.position.x = DOOR_X - 0.8 - o * 1.75
    if (Rr.current) Rr.current.position.x = DOOR_X + 0.8 + o * 1.75
    if (hall.current) hall.current.color.set(C.navy).lerp(new THREE.Color(C.warm), rig.hall.v)
    if (hallLight.current) hallLight.current.intensity = rig.hall.v * 30
    if (spill.current) spill.current.intensity = rig.hall.v * 260
    const b = 1 - rig.black.v
    segs.current.forEach((m, i) => {
      if (!m) return
      const on = rig.tokens[i]
      m.emissive.copy(moodColor(rig.mood.m))
      m.emissiveIntensity = ((on ? 2.2 + Math.sin(performance.now() * 0.004 + i) * 0.5 : 0.0) + rig.surge.v * 3) * b
    })
  })
  const segX = [6.4, 6.95, 8.05, 8.6]
  return (
    <group>
      {/* القاعة خلف الباب */}
      <mesh position={[DOOR_X, 2.1, -8]}><planeGeometry args={[3.4, 4.4]} /><meshBasicMaterial ref={hall} color={C.navy} toneMapped={false} /></mesh>
      <mesh position={[DOOR_X, 0.01, -6.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[3.4, 4]} /><meshStandardMaterial color={C.warm} roughness={0.3} metalness={0.1} emissive={C.warm} emissiveIntensity={0.15} /></mesh>
      <pointLight ref={hallLight} position={[DOOR_X, 2.4, -5.5]} color={C.warm} intensity={0} distance={14} />
      <spotLight ref={spill} position={[DOOR_X, 2.4, -5.6]} angle={0.9} penumbra={0.8} intensity={0} color={C.warm} distance={16} />
      {/* لوحة وجدار */}
      <mesh ref={L} position={[DOOR_X - 0.8, 2.1, -3.88]} castShadow><boxGeometry args={[1.6, 4.2, 0.2]} />{steelMat}</mesh>
      <mesh ref={Rr} position={[DOOR_X + 0.8, 2.1, -3.88]} castShadow><boxGeometry args={[1.6, 4.2, 0.2]} />{steelMat}</mesh>
      <mesh ref={plateRef} position={[DOOR_X, 2.1, -3.77]}><planeGeometry args={[0.7, 0.7]} /><meshStandardMaterial map={tex.plate} roughness={0.5} /></mesh>
      {segX.map((x, i) => (
        <mesh key={i} position={[x, 2.1, -3.76]}><boxGeometry args={[0.07, 3.4, 0.03]} /><meshStandardMaterial ref={(m) => { segs.current[i] = m }} color={C.navy} emissive={C.blue} emissiveIntensity={0} /></mesh>
      ))}
      <mesh position={[DOOR_X, 4.6, -3.98]}><planeGeometry args={[3.6, 0.9]} /><meshStandardMaterial map={tex.sign} emissiveMap={tex.sign} emissive={C.warm} emissiveIntensity={0.35} roughness={0.5} /></mesh>
      <mesh position={[DOOR_X, 4.22, -3.9]}><boxGeometry args={[3.5, 0.08, 0.3]} />{navyMat}</mesh>
    </group>
  )
}

/* ---------- خطوط الطاقة في الأرضية (مع نبضات تجري نحو الباب) ---------- */
function Lines() {
  const mats = useRef<(THREE.MeshStandardMaterial | null)[][]>([[], [], [], []])
  const dots = useRef<(THREE.Mesh | null)[]>([])
  const data = useMemo(() => LINE_START.map(([sx, sz], i) => {
    const ex = 6.35 + i * 0.7
    const pts: [number, number][] = [[sx, sz], [sx, LINE_LANE[i]], [ex, LINE_LANE[i]], [ex, -3.7]]
    const segs = []; let total = 0
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k]; const [bx, bz] = pts[k + 1]
      const len = Math.abs(bx - ax) + Math.abs(bz - az)
      segs.push({ cx: (ax + bx) / 2, cz: (az + bz) / 2, w: Math.abs(bx - ax) + 0.06, d: Math.abs(bz - az) + 0.06, len }); total += len
    }
    return { pts, segs, total }
  }), [])
  useFrame(({ clock }) => {
    const b = 1 - rig.black.v
    const col = moodColor(rig.mood.m)
    data.forEach(({ segs, pts, total }, i) => {
      const p = rig.lines[i]
      segs.forEach((_, k) => {
        const m = mats.current[i][k]; if (!m) return
        const lit = Math.max(0, Math.min(1, p * segs.length - k))
        m.emissiveIntensity = (lit * 2.4 + rig.surge.v * 1.6 * lit) * b
        m.emissive.copy(col)
      })
      const d = dots.current[i]
      if (d) {
        d.visible = p > 0.98 && b > 0.2
        if (d.visible) {
          const speed = 1.6 + rig.surge.v * 4
          let dist = ((clock.elapsedTime * speed + i * 1.7) % total)
          for (let k = 0; k < pts.length - 1; k++) {
            const L = segs[k].len
            if (dist <= L) {
              const f = dist / L
              d.position.set(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, 0.05, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f)
              break
            }
            dist -= L
          }
          ;(d.material as THREE.MeshBasicMaterial).color.copy(col).lerp(_w, 0.55)
        }
      }
    })
  })
  return (
    <group>
      {data.map(({ segs }, i) => segs.map((s, k) => (
        <mesh key={`${i}-${k}`} position={[s.cx, 0.012, s.cz]}>
          <boxGeometry args={[s.w, 0.016, s.d]} />
          <meshStandardMaterial ref={(m) => { mats.current[i][k] = m }} color={C.navy} emissive={C.blue} emissiveIntensity={0} roughness={0.6} />
        </mesh>
      )))}
      {data.map((_, i) => (
        <mesh key={`d${i}`} ref={(m) => { dots.current[i] = m }} visible={false}>
          <sphereGeometry args={[0.075, 12, 12]} /><meshBasicMaterial color={C.warm} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- شرارات حول الباب + أشعة ضوء ---------- */
function Sparks() {
  const ref = useRef<THREE.Points>(null)
  const N = 70
  const pos = useMemo(() => new Float32Array(N * 3), [])
  const life = useRef(new Float32Array(N))
  useFrame((_, dt) => {
    const p = ref.current; if (!p) return
    const emit = rig.surge.v > 0.05 || (rig.door.open > 0.02 && rig.door.open < 0.98)
    const arr = p.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < N; i++) {
      life.current[i] -= dt
      if (life.current[i] <= 0) {
        if (emit && Math.random() < 0.3) {
          const side = Math.random() > 0.5 ? 1 : -1
          arr.setXYZ(i, DOOR_X + side * (0.8 + Math.random() * 0.2 + rig.door.open * 1.75), 0.1 + Math.random() * 4, -3.7)
          life.current[i] = 0.4 + Math.random() * 0.7
        } else arr.setXYZ(i, 0, -50, 0)
      } else arr.setXYZ(i, arr.getX(i) + (Math.random() - 0.5) * dt * 2, arr.getY(i) - dt * 1.8, arr.getZ(i) + dt * (0.6 + Math.random()))
    }
    arr.needsUpdate = true
    ;(p.material as THREE.PointsMaterial).color.copy(moodColor(rig.mood.m)).lerp(_w, 0.5)
  })
  return <points ref={ref} frustumCulled={false}><bufferGeometry><bufferAttribute attach="attributes-position" args={[pos, 3]} /></bufferGeometry><pointsMaterial size={0.055} transparent opacity={0.95} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>
}

function Beams() {
  const lamp = useRef<THREE.MeshBasicMaterial>(null)
  const door = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    const b = 1 - rig.black.v
    if (lamp.current) lamp.current.opacity = (0.055 + Math.sin(clock.elapsedTime * 0.8) * 0.01) * b * (1 - rig.flick.v * 0.7)
    if (door.current) door.current.opacity = rig.hall.v * 0.22 * b
  })
  return (
    <group>
      <mesh position={[-1.5, 2.1, -2.6]}>
        <coneGeometry args={[1.5, 3.2, 28, 1, true]} />
        <meshBasicMaterial ref={lamp} color={C.warm} transparent opacity={0.055} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh position={[DOOR_X, 2.1, -3.6]}>
        <planeGeometry args={[3.4, 4.2]} />
        <meshBasicMaterial ref={door} color={C.warm} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------- هيكل الغرفة ---------- */
function Shell() {
  const seams = useMemo(() => Array.from({ length: 12 }, (_, i) => -14.5 + i * 2.5).filter((x) => x < 5.2 || x > 9.7), [])
  const grid = useMemo(() => Array.from({ length: 22 }, (_, i) => -14 + i * 2), [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1]} receiveShadow><planeGeometry args={[44, 14]} /><meshStandardMaterial color={C.steel} roughness={0.5} metalness={0.45} /></mesh>
      {grid.map((x) => <mesh key={x} position={[x, 0.004, -1]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.03, 14]} /><meshBasicMaterial color={C.navy} /></mesh>)}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 5.4, -1]}><planeGeometry args={[44, 14]} /><meshStandardMaterial color={C.navy} roughness={0.9} /></mesh>
      {/* الجدار الخلفي حول الباب */}
      <mesh position={[-5.2, 3.0, -4.3]} receiveShadow><boxGeometry args={[21.2, 6.0, 0.6]} /><meshStandardMaterial color={C.steel} roughness={0.6} metalness={0.35} /></mesh>
      <mesh position={[13.3, 3.0, -4.3]} receiveShadow><boxGeometry args={[7.6, 6.0, 0.6]} /><meshStandardMaterial color={C.steel} roughness={0.6} metalness={0.35} /></mesh>
      <mesh position={[DOOR_X, 5.2, -4.3]}><boxGeometry args={[3.6, 1.6, 0.6]} /><meshStandardMaterial color={C.steel} roughness={0.6} metalness={0.35} /></mesh>
      {seams.map((x) => <mesh key={x} position={[x, 2.8, -3.98]}><boxGeometry args={[0.05, 5.6, 0.03]} /><meshStandardMaterial color={C.navy} /></mesh>)}
      <mesh position={[-5.2, 1.1, -3.97]}><boxGeometry args={[21.2, 0.08, 0.05]} /><meshStandardMaterial color={C.navy} /></mesh>
      <mesh position={[-5.2, 4.5, -3.97]}><boxGeometry args={[21.2, 0.08, 0.05]} /><meshStandardMaterial color={C.navy} /></mesh>
      {/* أعمدة */}
      {[-3.9, 1.1, 5.0].map((x) => <mesh key={x} position={[x, 2.7, -3.7]} castShadow><boxGeometry args={[0.55, 5.4, 0.55]} /><meshStandardMaterial color={C.navy} roughness={0.6} metalness={0.5} /></mesh>)}
      {/* أنابيب وعوارض */}
      {[[-3.3, 0.13], [-2.9, 0.08], [-3.55, 0.06]].map(([z, r], i) => (
        <mesh key={i} position={[0, 4.75 - i * 0.18, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r, r, 40, 12]} />{steelMat}</mesh>
      ))}
      {Array.from({ length: 10 }, (_, i) => <mesh key={i} position={[-14 + i * 3.4, 5.1, -1]}><boxGeometry args={[0.3, 0.4, 12]} />{navyMat}</mesh>)}
    </group>
  )
}

/* ---------- غبار معلّق ---------- */
function Dust() {
  const ref = useRef<THREE.Points>(null)
  const pos = useMemo(() => {
    const a = new Float32Array(140 * 3)
    for (let i = 0; i < 140; i++) { a[i * 3] = -9 + Math.random() * 19; a[i * 3 + 1] = Math.random() * 4.6; a[i * 3 + 2] = -4 + Math.random() * 7 }
    return a
  }, [])
  useFrame((_, dt) => {
    if (RM || !ref.current) return
    const p = ref.current.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < 140; i++) { p.setY(i, (p.getY(i) + dt * 0.03) % 4.6); p.setX(i, p.getX(i) + dt * 0.02) }
    p.needsUpdate = true
  })
  return <points ref={ref}><bufferGeometry><bufferAttribute attach="attributes-position" args={[pos, 3]} /></bufferGeometry><pointsMaterial size={0.025} color={C.warm} transparent opacity={0.35} depthWrite={false} sizeAttenuation /></points>
}

/* ---------- المشهد ---------- */

/* ---------- ديكور حيّ: حلقات هولوغرام، شظايا طافية، شرائط نيون، موجات أرضية ---------- */
/** لون يدور باستمرار على لوحة الألوان؛ off يزيح الطور فيتعدّد اللون بين العناصر */
const cyc = (t: number, off: number, out: THREE.Color) => {
  const m = (((t * 0.25 + off) % 4) + 4) % 4
  const i = Math.floor(m)
  return out.copy(PAL[i]).lerp(PAL[(i + 1) % 4], m - i)
}
const _c = new THREE.Color()

function Holo() {
  const g = useRef<THREE.Group>(null)
  const rings = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, b = 1 - rig.black.v
    if (g.current) { g.current.position.y = 3.35 + Math.sin(t * 0.8) * 0.12; g.current.visible = b > 0.05 }
    rings.current.forEach((m, i) => {
      if (!m) return
      m.rotation.x = t * (0.5 + i * 0.25) * (i % 2 ? -1 : 1) + i
      m.rotation.y = t * (0.35 + i * 0.2)
      const mat = m.material as THREE.MeshBasicMaterial
      mat.color.copy(cyc(t, i * 0.9 + rig.mood.m * 0.3, _c)); mat.opacity = 0.75 * b
    })
  })
  return (
    <group ref={g} position={[-1.5, 3.35, -2.7]}>
      {[0.55, 0.78, 1.02].map((r, i) => (
        <mesh key={i} ref={(m) => { rings.current[i] = m }}>
          <torusGeometry args={[r, 0.012 + i * 0.004, 8, 80]} />
          <meshBasicMaterial transparent opacity={0.75} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  )
}

function Shards() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const N = 26
  const seed = useMemo(() => Array.from({ length: N }, (_, i) => ({ a: Math.random() * 6.28, r: 1.6 + Math.random() * 5.5, y: 0.8 + Math.random() * 3.4, s: 0.05 + Math.random() * 0.08, sp: 0.15 + Math.random() * 0.35, z: -3.4 + Math.random() * 3.0, o: i / N * 4 })), [])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    const m = ref.current; if (!m) return
    const t = clock.elapsedTime, b = 1 - rig.black.v
    seed.forEach((p, i) => {
      const ang = p.a + t * p.sp
      dummy.position.set(0.4 + Math.cos(ang) * p.r * 1.25, p.y + Math.sin(t * 0.9 + i) * 0.25, p.z + Math.sin(ang) * 0.9)
      dummy.rotation.set(t * 0.8 + i, t * 0.6, 0)
      dummy.scale.setScalar(p.s * b * (1 + rig.surge.v * 1.5))
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix)
      m.setColorAt(i, cyc(t, p.o, _c))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

function Neon() {
  const bars = useRef<(THREE.Mesh | null)[]>([])
  const spec = useMemo(() => [
    { x: -1.5, y: 4.15, w: 11, h: 0.12, o: 0 }, { x: -1.5, y: 0.55, w: 11, h: 0.1, o: 1.3 },
    { x: -6.2, y: 2.4, w: 0.1, h: 3.4, o: 2.2 }, { x: 3.2, y: 2.4, w: 0.1, h: 3.4, o: 3.1 },
  ], [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, b = 1 - rig.black.v
    bars.current.forEach((m, i) => {
      if (!m) return
      const mat = m.material as THREE.MeshBasicMaterial
      const pulse = 0.55 + 0.45 * Math.sin(t * (1.1 + i * 0.35) + i * 1.7)
      mat.color.copy(cyc(t, spec[i].o, _c)).multiplyScalar(pulse * b * (1.1 + rig.progress / 60))
    })
  })
  return (
    <group>
      {spec.map((s, i) => (
        <mesh key={i} ref={(m) => { bars.current[i] = m }} position={[s.x, s.y, -4.02]}>
          <boxGeometry args={[s.w, s.h, 0.03]} />
          <meshBasicMaterial toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

function Pulses() {
  const rings = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, b = 1 - rig.black.v
    rings.current.forEach((m, i) => {
      if (!m) return
      const k = ((t * 0.28 + i / 3) % 1)
      m.scale.setScalar(0.3 + k * 6)
      const mat = m.material as THREE.MeshBasicMaterial
      mat.opacity = (1 - k) * 0.5 * b
      mat.color.copy(cyc(t, i * 1.3 + k, _c))
    })
  })
  return (
    <group position={[-1.5, 0.02, -2.2]} rotation={[-Math.PI / 2, 0, 0]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => { rings.current[i] = m }}>
          <ringGeometry args={[0.96, 1, 64]} />
          <meshBasicMaterial transparent toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  )
}

/** ضوء ملوّن يدور في الغرفة فيغسل الجدران بألوان متغيّرة */
function Wash() {
  const a = useRef<THREE.PointLight>(null), b2 = useRef<THREE.PointLight>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, k = (1 - rig.black.v) * (0.5 + rig.progress / 100)
    if (a.current) { a.current.position.set(-1.5 + Math.cos(t * 0.45) * 6.5, 2.4 + Math.sin(t * 0.7) * 0.8, -1.6 + Math.sin(t * 0.45) * 1.8); a.current.color.copy(cyc(t, 0, _c)); a.current.intensity = 11 * k }
    if (b2.current) { b2.current.position.set(-1.5 + Math.cos(t * 0.45 + 3.14) * 6.5, 2 + Math.cos(t * 0.6) * 0.8, -1.6 + Math.sin(t * 0.45 + 3.14) * 1.8); b2.current.color.copy(cyc(t, 2, _c)); b2.current.intensity = 9 * k }
  })
  return (<><pointLight ref={a} distance={14} decay={1.6} /><pointLight ref={b2} distance={14} decay={1.6} /></>)
}

export function Scene({ tex, onLost }: { tex: Textures; onLost: () => void }) {
  const tokens = useGame((s) => s.tokens)
  useEffect(() => { rig.tokens = tokens }, [tokens])
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: 62, near: 0.1, far: 60, position: [7.5, 2, -0.2] }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05
        scene.background = new THREE.Color(C.navy); scene.fog = new THREE.Fog(C.navy, 8, 26)
        gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost() })
      }}
      style={{ position: 'absolute', inset: 0, touchAction: 'none' }}
    >
      <Rig /><Shell /><Desk tex={tex} /><Walls tex={tex} /><Door tex={tex} /><Lines /><Sparks /><Beams /><Wash /><Dust />
    </Canvas>
  )
}
