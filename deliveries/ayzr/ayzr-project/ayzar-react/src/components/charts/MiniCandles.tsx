/* شارت الشموع المصغر — نقل AYZR.chart.candles إلى React SVG بنفس المنطق
   مع حركة ظهور/رسم متدرجة عند أول ظهور (تحترم prefers-reduced-motion) */
import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { prefersReducedMotion } from '@/utils/fx'

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s >>>= 0
    s ^= s >> 17
    s ^= s << 5
    s >>>= 0
    return (s >>> 0) / 4294967296
  }
}

function series(seed: number, n: number, start: number, vol: number, drift: number): number[] {
  const r = rng(seed * 7919 + 17)
  const out: number[] = []
  let v = start
  for (let i = 0; i < n; i++) {
    v = Math.max(1, v + (r() - 0.5 + drift) * vol)
    out.push(v)
  }
  return out
}

export function MiniCandles({
  seed,
  entry,
  sl,
  tps,
  end = 4256.4,
  height = 150,
  count = 34,
  testId,
}: {
  seed: number
  entry: number
  sl: number
  tps?: number[]
  end?: number
  height?: number
  count?: number
  testId?: string
}) {
  const reduced = prefersReducedMotion()

  const svg = useMemo(() => {
    const n = count
    const vol = 9
    const drift = 0.4
    const start = end - n * drift * 0.9
    let closes = series(seed, n, start, vol, drift)
    const diff = end - closes[n - 1]
    closes = closes.map((v, i) => v + (diff * i) / (n - 1))

    const W = 560
    const H = 150
    const padT = 10
    const padB = 12
    const padL = 6
    const padR = 6
    const cw = (W - padL - padR) / n
    const lo = Math.min(...closes) - vol
    const hi = Math.max(...closes) + vol
    const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB)

    const grid: React.ReactNode[] = []
    for (let i = 1; i < 4; i++) {
      const yy = padT + (i * (H - padT - padB)) / 4
      grid.push(<line key={`g${i}`} x1={padL} x2={W - padR} y1={yy} y2={yy} stroke="var(--border)" strokeWidth={1} strokeDasharray="3 5" />)
    }

    const candles: React.ReactNode[] = []
    let prev = closes[0]
    const bodyW = Math.max(2.4, cw * 0.58)
    closes.forEach((c, i) => {
      const o = prev
      prev = c
      const up = c >= o
      const col = up ? 'var(--green)' : 'var(--red)'
      const hO = y(o)
      const hC = y(c)
      const top = Math.min(hO, hC)
      const hgt = Math.max(1.6, Math.abs(hC - hO))
      const x = padL + i * cw + cw / 2
      candles.push(
        <g
          key={`c${i}`}
          className={reduced ? undefined : 'ch-candle-item'}
          style={reduced ? undefined : { animationDelay: `${Math.min(i * 14, 420)}ms` }}
        >
          <line x1={x} x2={x} y1={y(Math.max(o, c) + vol * 0.42)} y2={y(Math.min(o, c) - vol * 0.42)} stroke={col} strokeWidth={1} opacity={0.85} />
          <rect x={x - bodyW / 2} y={top} width={bodyW} height={hgt} rx={1} fill={col} opacity={up ? 0.95 : 0.92} />
        </g>,
      )
    })

    const markers = [
      { v: entry, c: 'var(--gold-400)', t: 'الدخول' },
      { v: sl, c: 'var(--red)', t: 'الوقف' },
      ...(tps ?? []).slice(0, 2).map((tp, i) => ({ v: tp, c: 'var(--green)', t: `TP${i + 1}` })),
    ].filter((m) => m.v > lo && m.v < hi)

    const mk: React.ReactNode[] = markers.map((m, i) => (
      <g key={`m${i}`} className={reduced ? undefined : 'ch-candle-line'} style={reduced ? undefined : { animationDelay: `${180 + i * 70}ms` }}>
        <line x1={padL} x2={W - padR} y1={y(m.v)} y2={y(m.v)} stroke={m.c} strokeWidth={1.3} strokeDasharray="7 5" opacity={0.8} />
        <text x={W - padR - 3} y={y(m.v) - 4} textAnchor="end" fontSize={9} fill={m.c} fontWeight={600} fontFamily="inherit">
          {m.t}
        </text>
      </g>
    ))

    return (
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" data-testid={testId}>
        {grid}
        {candles}
        {mk}
      </svg>
    )
  }, [seed, entry, sl, tps, end, count, reduced, testId])

  return (
    <motion.div
      style={{ height }}
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
    >
      {svg}
    </motion.div>
  )
}
