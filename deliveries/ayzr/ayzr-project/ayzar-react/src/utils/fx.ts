/* مؤثرات بصرية: Confetti + اهتزاز — مع احترام prefers-reduced-motion */
import confetti from 'canvas-confetti'

const GOLDS = ['#F1D488', '#D9A93F', '#E9C468', '#BF8E2C', '#FAEBC4', '#22C55E']

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export type BurstKind = 'tp1' | 'tp2' | 'tp3' | 'celebration' | 'boost'

/** جزيئات ذهبية: 20 لـ TP1 ، 50 لـ TP2 ، 100+ لـ TP3 ، وخفيف لقالب celebration وBoost */
export function confettiBurst(kind: BurstKind): void {
  if (prefersReducedMotion()) return
  const base = { colors: GOLDS, disableForReducedMotion: true, zIndex: 300 }
  if (kind === 'boost') {
    confetti({ ...base, particleCount: 16, spread: 48, startVelocity: 22, scalar: 0.65, origin: { y: 0.56 } })
  } else if (kind === 'celebration') {
    confetti({ ...base, particleCount: 24, spread: 60, startVelocity: 24, scalar: 0.72, origin: { y: 0.6 } })
  } else if (kind === 'tp1') {
    confetti({ ...base, particleCount: 20, spread: 55, startVelocity: 26, scalar: 0.75, origin: { y: 0.62 } })
  } else if (kind === 'tp2') {
    confetti({ ...base, particleCount: 50, spread: 70, scalar: 0.9, origin: { y: 0.55 } })
  } else {
    confetti({ ...base, particleCount: 70, spread: 95, scalar: 0.95, origin: { y: 0.5 } })
    window.setTimeout(() => confetti({ ...base, particleCount: 40, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } }), 150)
    window.setTimeout(() => confetti({ ...base, particleCount: 40, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } }), 260)
  }
}

export function vibrate(pattern: number | number[]): void {
  if (prefersReducedMotion()) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* ignore */
  }
}
