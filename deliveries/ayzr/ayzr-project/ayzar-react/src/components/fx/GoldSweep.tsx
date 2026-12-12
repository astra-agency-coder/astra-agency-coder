/* وميض/مسح ذهبي عابر للبطاقة (Gold Sweep) — transform/opacity فقط */
import { motion } from 'framer-motion'
import { prefersReducedMotion } from '@/utils/fx'

export function GoldSweep({
  active = true,
  triggerKey,
}: {
  active?: boolean
  triggerKey?: number | string
}) {
  if (!active || prefersReducedMotion()) return null
  return (
    <motion.span
      key={triggerKey ?? 'sweep'}
      className="fx-gold-sweep"
      aria-hidden="true"
      initial={{ x: '-120%', opacity: 0 }}
      animate={{ x: '130%', opacity: [0, 0.85, 0] }}
      transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
    />
  )
}
