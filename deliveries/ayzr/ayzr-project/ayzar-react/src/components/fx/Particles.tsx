/* جزيئات تفاعل صغيرة (6–8 جزيئات) — تعتمد على transform وopacity فقط */
import { useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { prefersReducedMotion } from '@/utils/fx'

export function Particles({
  triggerKey,
  count = 7,
  color = 'var(--gold-300)',
}: {
  triggerKey: number
  count?: number
  color?: string
}) {
  const dots = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2
        const dist = 16 + (i % 3) * 5
        return {
          id: i,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          size: i % 2 === 0 ? 5 : 3.5,
        }
      }),
    [count],
  )

  if (triggerKey <= 0 || prefersReducedMotion()) return null

  return (
    <AnimatePresence>
      <span className="fx-particles" aria-hidden="true" key={triggerKey}>
        {dots.map((d) => (
          <motion.span
            key={d.id}
            className="fx-particle-dot"
            style={{ width: d.size, height: d.size, background: color }}
            initial={{ opacity: 0.95, x: 0, y: 0, scale: 0.4 }}
            animate={{ opacity: 0, x: d.x, y: d.y, scale: 1.15 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.52, ease: 'easeOut' }}
          />
        ))}
      </span>
    </AnimatePresence>
  )
}
