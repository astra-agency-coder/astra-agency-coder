/* عداد رقمي متحرك (Count-up / Count-roll) — يحترم prefers-reduced-motion */
import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@/utils/fx'

interface CountUpProps {
  value: number
  duration?: number
  formatter?: (n: number) => string
  decimals?: number
  fromZero?: boolean
  className?: string
  title?: string
}

export function CountUp({
  value,
  duration = 460,
  formatter,
  decimals = 0,
  fromZero = false,
  className,
  title,
}: CountUpProps) {
  const reduced = prefersReducedMotion()
  const [display, setDisplay] = useState<number>(() => (fromZero && !reduced ? 0 : value))
  const prevRef = useRef<number>(fromZero && !reduced ? 0 : value)

  useEffect(() => {
    if (reduced) {
      prevRef.current = value
      setDisplay(value)
      return
    }
    const startVal = prevRef.current
    if (startVal === value) return

    let raf = 0
    const startTime = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const current = startVal + (value - startVal) * eased
      setDisplay(decimals > 0 ? Number(current.toFixed(decimals)) : Math.round(current))
      if (t < 1) {
        raf = requestAnimationFrame(step)
      } else {
        prevRef.current = value
        setDisplay(value)
      }
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, duration, decimals, reduced])

  const out = formatter ? formatter(display) : decimals > 0 ? display.toFixed(decimals) : String(Math.round(display))
  return (
    <span className={className} title={title}>
      {out}
    </span>
  )
}
