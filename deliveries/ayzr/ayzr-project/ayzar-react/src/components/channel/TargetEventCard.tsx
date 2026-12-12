/* بطاقة حدث تحقق الهدف — احتفالية، صوت وحركة مختلفة لكل هدف، مع إعادة تشغيل + aria-live */
import { memo, useCallback, useState } from 'react'
import { motion } from 'framer-motion'
import type { ChannelPost, Signal } from '@/types/channel'
import { analystOf } from '@/data/seed'
import { ago, pct as fmtPct, price as fmtPrice } from '@/utils/format'
import { confettiBurst, prefersReducedMotion, vibrate } from '@/utils/fx'
import { Icon, VerifiedBadge } from '@/utils/icons'
import { soundForTarget } from '@/utils/sound'
import { STRINGS } from '@/utils/strings'
import { useSound } from '@/hooks/useSound'
import { Avatar } from '@/components/ui/primitives'
import { CountUp } from '@/components/fx/CountUp'
import { GoldSweep } from '@/components/fx/GoldSweep'
import { PostHoverTools } from './PostHoverTools'
import { usePostTools } from './PostToolsCtx'

interface TargetMeta {
  price: number
  pct: number
  points: number
}

export const TargetEventCard = memo(function TargetEventCard({
  post,
  signal,
  isNew,
  live,
  entryAnim,
  staggerIndex = 0,
}: {
  post: ChannelPost
  signal?: Signal
  isNew: boolean
  /** الحدث وصل لحظياً الآن (بث مباشر) → تشغيل الحركة عند الظهور */
  live?: boolean
  entryAnim: boolean
  staggerIndex?: number
}) {
  const tools = usePostTools()
  const sfx = useSound()
  const author = analystOf(post.authorId)
  const [runKey, setRunKey] = useState(0)
  const [fxActive, setFxActive] = useState(!!live)
  const reduced = prefersReducedMotion()
  const delay = reduced ? 0 : Math.min(staggerIndex, 10) * 0.048

  const idx = post.targetIndex
  const kind = idx === 'sl' ? 'tg-sl' : idx === 'entry' ? 'tg-entry' : `tg-${idx}`
  const meta = (post.meta ?? {}) as Partial<TargetMeta>
  const priceV = typeof meta.price === 'number' ? meta.price : signal?.entry ?? 0
  const pctV = typeof meta.pct === 'number' ? meta.pct : 0
  const pointsV = typeof meta.points === 'number' ? meta.points : 0

  const runFx = useCallback(() => {
    sfx.play(soundForTarget(idx))
    if (idx === 1) confettiBurst('tp1')
    if (idx === 2) confettiBurst('tp2')
    if (idx === 3) {
      confettiBurst('tp3')
      vibrate([60, 40, 60])
    }
    setRunKey((k) => k + 1)
    setFxActive(true)
  }, [idx, sfx])

  const fxClass =
    idx === 'sl'
      ? 'fx-pulse-red fx-shake'
      : idx === 'entry'
        ? 'fx-pulse-blue'
        : idx === 3
          ? 'fx-glow-gold fx-flash fx-scale-settle'
          : idx === 2
            ? 'fx-glow-gold'
            : 'fx-pulse-green'

  const icoName = idx === 'sl' ? 'alert' : idx === 'entry' ? 'send' : idx === 3 ? 'trophy' : 'target'

  return (
    <motion.article
      id={`post-${post.id}`}
      className={`ch-post tpl-${post.template} ch-target ${kind} ${fxActive ? fxClass : ''} ${entryAnim ? `anim-${post.template}` : ''}`}
      data-testid={`post-${post.id}`}
      data-post-type="target"
      data-target-kind={String(idx)}
      aria-live="polite"
      initial={reduced ? false : idx === 3 && live ? { opacity: 0, scale: 0.9 } : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.36, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {idx === 2 && fxActive && <GoldSweep triggerKey={`tp2-${runKey}`} />}
      <PostHoverTools post={post} />
      {idx === 2 && fxActive && !reduced && (
        <>
          <span className="tg-plus" style={{ top: 18, insetInlineStart: '38%' }}>+</span>
          <span className="tg-plus" style={{ top: 44, insetInlineStart: '62%', animationDelay: '.18s' }}>+</span>
          <span className="tg-plus" style={{ top: 30, insetInlineStart: '80%', animationDelay: '.34s' }}>+</span>
        </>
      )}
      <div className="ch-head">
        <Avatar name={author.name} />
        <div className="ch-who">
          <span className="name">
            {author.name} {author.verified && <VerifiedBadge size={15} />}
          </span>
          <span className="role">{author.title}</span>
        </div>
        <div className="ch-meta">
          <span className="ch-time num">{ago(post.at)}</span>
          {isNew && <span className="ch-new">{STRINGS.newBadge}</span>}
        </div>
      </div>

      <div className="tg-wrap" key={runKey}>
        <div className={`tg-ico ${idx === 3 && fxActive ? 'fx-trophy' : ''}`} data-testid={`target-ico-${post.id}`}>
          <Icon name={icoName} size={24} />
        </div>
        <div className="tg-main">
          <div className="tg-title" data-testid={`target-title-${post.id}`}>
            {STRINGS.targets[String(idx)] ?? 'تحقق الهدف'}
          </div>
          <div className="tg-row">
            <span className="tg-price num">{fmtPrice(priceV)}</span>
            <span className="tg-chip pct num">
              <CountUp value={pctV} fromZero={fxActive} duration={480} formatter={fmtPct} />
            </span>
            {pointsV !== 0 && (
              <span className="tg-points num">
                {pointsV > 0 ? '+' : ''}
                {pointsV} نقطة
              </span>
            )}
            {signal && (
              <button type="button" className="tg-chip sig num" onClick={() => tools.onDetails(signal.id)} title="عرض التوصية">
                <Icon name="trend" size={13} /> #{signal.no}
              </button>
            )}
          </div>
          <div className="tg-row" style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-ghost btn-sm tg-replay" onClick={runFx} title={STRINGS.replay} aria-label={STRINGS.replay} data-testid={`replay-${post.id}`}>
              <Icon name="volume" size={15} /> إعادة التشغيل
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  )
})
