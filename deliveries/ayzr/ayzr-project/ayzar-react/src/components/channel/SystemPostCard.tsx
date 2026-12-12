/* رسالة نظام/إدارة — هادئة ومختلفة مع دخول متدرج */
import { memo } from 'react'
import { motion } from 'framer-motion'
import type { ChannelPost } from '@/types/channel'
import { ago } from '@/utils/format'
import { prefersReducedMotion } from '@/utils/fx'
import { Icon } from '@/utils/icons'
import { STRINGS } from '@/utils/strings'
import { PostHoverTools } from './PostHoverTools'

export const SystemPostCard = memo(function SystemPostCard({
  post,
  isNew,
  entryAnim,
  staggerIndex = 0,
}: {
  post: ChannelPost
  isNew: boolean
  entryAnim: boolean
  staggerIndex?: number
}) {
  const anim = entryAnim ? `anim-${post.template}` : ''
  const reduced = prefersReducedMotion()
  const delay = reduced ? 0 : Math.min(staggerIndex, 10) * 0.048

  return (
    <motion.article
      id={`post-${post.id}`}
      className={`ch-post ch-sys ch-tpl-morph tpl-${post.template} ${anim}`}
      data-testid={`post-${post.id}`}
      data-post-type="system"
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      <PostHoverTools post={post} />
      <div className="ch-head">
        <span className="sys-chip">
          <Icon name="shield" size={13} /> {STRINGS.adminBadge}
        </span>
        <div className="ch-meta" style={{ marginInlineStart: 'auto' }}>
          <span className="ch-time num">{ago(post.at)}</span>
          {isNew && <span className="ch-new">{STRINGS.newBadge}</span>}
        </div>
      </div>
      {post.text ? <div className="ch-text">{post.text}</div> : null}
    </motion.article>
  )
})
