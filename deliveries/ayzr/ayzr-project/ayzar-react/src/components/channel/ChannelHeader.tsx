/* رأس القناة الثابت — الاسم والتوثيق والمتابعون (Count-up) والكتم (Micro-animation) والبحث */
import { memo } from 'react'
import { motion } from 'framer-motion'
import { compact, num } from '@/utils/format'
import { prefersReducedMotion } from '@/utils/fx'
import { Icon, VerifiedBadge } from '@/utils/icons'
import { STRINGS } from '@/utils/strings'
import { CountUp } from '@/components/fx/CountUp'

export const ChannelHeader = memo(function ChannelHeader({
  subs,
  muted,
  onToggleMute,
  onToggleFilters,
}: {
  subs: number
  muted: boolean
  onToggleMute: () => void
  onToggleFilters: () => void
}) {
  const reduced = prefersReducedMotion()
  return (
    <motion.header
      className="ch-header"
      data-testid="channel-header"
      initial={reduced ? false : { opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="avatar ch-ava" aria-hidden="true">
        AS
      </span>
      <div className="ch-id">
        <div className="ch-name">
          {STRINGS.channelName} <VerifiedBadge size={17} />
        </div>
        <div className="ch-subs">
          <b title={`${num(subs)} ${STRINGS.subsSuffix}`}>
            <CountUp value={subs} fromZero duration={560} formatter={compact} />
          </b>
          <span>{STRINGS.subsSuffix}</span>
          <span className="dot dot-green" aria-hidden="true" />
          <span>القناة الرسمية لتوصيات XAUUSD</span>
        </div>
      </div>
      <div className="ch-actions">
        <motion.button
          className="icon-btn"
          title={muted ? STRINGS.muteOff : STRINGS.muteOn}
          aria-label={muted ? STRINGS.muteOff : STRINGS.muteOn}
          aria-pressed={muted}
          data-testid="mute-btn"
          onClick={onToggleMute}
          whileTap={reduced ? undefined : { scale: 0.9 }}
        >
          <motion.span
            key={muted ? 'off' : 'on'}
            style={{ display: 'inline-flex' }}
            initial={reduced ? false : { scale: 0.72, rotate: -14 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 20 }}
          >
            <Icon name={muted ? 'volumeOff' : 'volume'} size={19} />
          </motion.span>
        </motion.button>
        <motion.button
          className="icon-btn"
          title="بحث وفلاتر"
          aria-label="بحث وفلاتر"
          data-testid="search-btn"
          onClick={onToggleFilters}
          whileTap={reduced ? undefined : { scale: 0.92 }}
        >
          <Icon name="search" size={19} />
        </motion.button>
      </div>
    </motion.header>
  )
})
