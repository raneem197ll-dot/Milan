import { motion } from 'framer-motion'
import { useGame, progress } from '../store'
import { SCRIPT } from '../data/script'

export const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
export const ICONS = {
  vol: 'M11 5 6 9H2v6h4l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
  mute: 'M11 5 6 9H2v6h4l5 4V5ZM22 9l-6 6M16 9l6 6',
  x: 'M18 6 6 18M6 6l12 12',
  skip: 'M5 4l10 8-10 8V4ZM19 5v14',
  back: 'M9 6l6 6-6 6',
  cal: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6ZM16 2v4M8 2v4M3 10h18',
  share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14',
  redo: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5',
  enter: 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0',
}

/* إطار المعاينة المقرّبة فوق الغرفة المعتمة */
export function Inspect({ children, onClose, wide }: { children: React.ReactNode; onClose?: () => void; wide?: boolean }) {
  const close = () => { const g = useGame.getState(); g.clearSay(); (onClose ?? (() => g.setFocus(null)))() }
  return (
    <motion.div className="inspect" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, delay: 0.5 }}>
      <button className="x-btn" onClick={close} aria-label="رجوع إلى الغرفة"><Icon d={ICONS.x} /></button>
      <div className={'inspect-body' + (wide ? ' wide' : '')}>{children}</div>
    </motion.div>
  )
}

/* رمز قابل للسحب إلى الملف المهني */
export function Token({ label, onDrop }: { label: string; onDrop: () => void }) {
  return (
    <motion.div
      className="token" drag dragSnapToOrigin dragElastic={0.2}
      initial={{ opacity: 0, scale: 0.7, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 14 }}
      whileDrag={{ scale: 1.1 }}
      onDragEnd={(_, info) => {
        const els = document.elementsFromPoint(info.point.x - window.scrollX, info.point.y - window.scrollY)
        if (els.some((el) => el.closest('[data-drop="file"]'))) onDrop()
      }}
    >
      <span className="token-dot" />{label}
    </motion.div>
  )
}

export function DropTray() {
  const tokens = useGame((s) => s.tokens)
  return (
    <div className="tray" data-drop="file">
      <span>{SCRIPT.tray}</span>
      <i>{[0, 1, 2, 3].map((i) => <b key={i} className={tokens[i] ? 'on' : ''} />)}</i>
      <em>{progress(tokens)}%</em>
    </div>
  )
}
