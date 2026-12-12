/* بطاقة توصية داخل القناة — كل المستويات (CountUp) + الشارت + التحليل + التفاعلات + Gold Sweep */
import { memo } from 'react'
import { motion } from 'framer-motion'
import type { ChannelPost, Signal } from '@/types/channel'
import { analystOf, STATUS } from '@/data/seed'
import { baseOf, useChannel } from '@/store/channelStore'
import { displayCounts } from '@/utils/display'
import { ago, compact, num, price as fmtPrice } from '@/utils/format'
import { prefersReducedMotion } from '@/utils/fx'
import { canViewAudience } from '@/utils/gate'
import { Icon, VerifiedBadge } from '@/utils/icons'
import { legacyPage } from '@/utils/legacy'
import { STRINGS } from '@/utils/strings'
import { Avatar, DirBadge } from '@/components/ui/primitives'
import { MiniCandles } from '@/components/charts/MiniCandles'
import { EngagementBar } from '@/components/engagement/EngagementBar'
import { TakeSignalButton } from '@/components/engagement/TakeSignalButton'
import { CountUp } from '@/components/fx/CountUp'
import { GoldSweep } from '@/components/fx/GoldSweep'
import { PostHoverTools } from './PostHoverTools'
import { usePostTools } from './PostToolsCtx'

const ORDINAL = ['الأول', 'الثاني', 'الثالث']

function LevelCell({ label, value, cls = '' }: { label: string; value: number; cls?: string }) {
  return (
    <div className={`level-cell ${cls}`}>
      <div className="lv-label">{label}</div>
      <div className="lv-value">
        <CountUp value={value} decimals={2} duration={420} fromZero formatter={fmtPrice} />
      </div>
    </div>
  )
}

export const SignalPostCard = memo(function SignalPostCard({
  post,
  signal,
  isNew,
  entryAnim,
  live,
  staggerIndex = 0,
}: {
  post: ChannelPost
  signal?: Signal
  isNew: boolean
  entryAnim: boolean
  live?: boolean
  staggerIndex?: number
}) {
  const tools = usePostTools()
  const author = analystOf(post.authorId)
  const inter = useChannel((s) => s.interactions[post.id])
  const c = displayCounts(baseOf(post.id), inter)
  const anim = entryAnim ? `anim-${post.template}` : ''
  const reduced = prefersReducedMotion()
  const delay = reduced ? 0 : Math.min(staggerIndex, 10) * 0.048

  if (!signal) return null

  /* المحتوى المقفل حسب الخطة — للمستخدم فقط */
  if (!tools.canManage && !canViewAudience(signal.audience)) {
    return (
      <motion.article
        id={`post-${post.id}`}
        className={`ch-post ch-signal-card tpl-${post.template} ${anim}`}
        data-testid={`post-${post.id}`}
        data-post-type="signal-locked"
        initial={reduced ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay, ease: [0.22, 1, 0.36, 1] }}
      >
        <PostHoverTools post={post} />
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
        <div className="ch-pair-row">
          <div className="flex items-center gap-12" style={{ flexWrap: 'wrap' }}>
            <span className="ch-pair num">{signal.pair}</span>
            <DirBadge dir={signal.dir} sm />
          </div>
        </div>
        <div className="empty-state" style={{ padding: '26px 12px' }}>
          <div className="es-ico">
            <Icon name="lock" size={26} />
          </div>
          <h4>{STRINGS.upgradedLocked}</h4>
          <p>هذه التوصية متاحة لخطط أعلى. قم بترقية اشتراكك لعرض التفاصيل الكاملة والأهداف.</p>
          <a className="btn btn-gold btn-sm" href={legacyPage('subscriptions.html')} target="_blank" rel="noreferrer">
            <Icon name="crown" size={15} /> {STRINGS.upgradeCta}
          </a>
        </div>
      </motion.article>
    )
  }

  const pending = signal.entryType === 'pending'
  const entryVal = pending ? signal.pendingPrice ?? signal.entry : signal.entry

  return (
    <motion.article
      id={`post-${post.id}`}
      className={`ch-post ch-signal-card tpl-${post.template} ${anim} ${live ? 'fx-signal' : ''}`}
      data-testid={`post-${post.id}`}
      data-post-type="signal"
      initial={reduced ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {(live || post.template === 'gold') && <GoldSweep triggerKey={`${post.id}-${post.template}-${live ? 'live' : 'init'}`} />}
      <PostHoverTools post={post} />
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
          <div className="flex items-center gap-6" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            {post.pinned && (
              <span className="badge badge-gold" style={{ fontSize: 11, height: 22 }}>
                <Icon name="pin" size={12} /> {STRINGS.pinned}
              </span>
            )}
            {post.editedAt && (
              <span className="ch-edited" data-testid={`edited-${post.id}`}>
                <Icon name="edit" size={11} /> {STRINGS.edited}
              </span>
            )}
            {isNew && <span className="ch-new">{STRINGS.newBadge}</span>}
          </div>
        </div>
      </div>

      <div className="ch-pair-row">
        <div className="flex items-center gap-12" style={{ flexWrap: 'wrap' }}>
          <span className="ch-pair num">{signal.pair}</span>
          <DirBadge dir={signal.dir} />
          {pending && signal.pendingType ? (
            <span className="badge badge-gold num">
              {signal.pendingType} @ {fmtPrice(signal.pendingPrice ?? signal.entry)}
            </span>
          ) : null}
        </div>
        <span className="ch-total num" title={`إجمالي التفاعلات: ${num(c.total)}`} data-testid={`total-${post.id}`}>
          <CountUp value={c.total} duration={320} formatter={compact} /> تفاعل
        </span>
      </div>

      <div className="sc-levels ch-levels" style={{ marginTop: 14 }}>
        <LevelCell label={pending ? STRINGS.levels.pending : STRINGS.levels.entry} value={entryVal} cls={pending ? '' : 'cur'} />
        <LevelCell label={STRINGS.levels.sl} value={signal.sl} cls="sl" />
        {signal.tps.map((tp, i) => (
          <LevelCell key={i} label={`الهدف ${ORDINAL[i] ?? i + 1}`} value={tp} cls="tp" />
        ))}
      </div>

      <div className="ch-chart">
        <MiniCandles seed={signal.seed} entry={signal.entry} sl={signal.sl} tps={signal.tps} end={signal.current ?? signal.entry} height={150} testId={`chart-${post.id}`} />
      </div>

      <p className="ch-analysis">{signal.analysis}</p>

      <div className="flex-between" style={{ marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
        <StatusBadge status={signal.status} />
        <span className="ticker-note num" style={{ fontSize: 12, color: 'var(--text-3)' }}>
          <Icon name="activity" size={13} /> {STATUS[signal.status]?.label}
        </span>
      </div>

      <div className="ch-take-row">
        <TakeSignalButton postId={post.id} />
        <button type="button" className="btn btn-dark" onClick={() => tools.onDetails(signal.id)} data-testid={`details-${post.id}`}>
          {STRINGS.details}
          <Icon name="chevEnd" size={15} />
        </button>
      </div>

      <EngagementBar postId={post.id} onOpenComments={tools.onOpenComments} />
    </motion.article>
  )
})

function StatusBadge({ status }: { status: string }) {
  const st = STATUS[status] ?? STATUS.active
  return <span className={`badge ${st.badge} ${status === 'active' ? 'badge-pulse' : ''}`}>{st.label}</span>
}
