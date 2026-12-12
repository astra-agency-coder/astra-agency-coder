/* رسالة نصية من المحلل — نص + وقت + قالب + صورة + "تم التعديل" + Gold Sweep + Morphed template */
import { memo } from 'react'
import { motion } from 'framer-motion'
import type { ChannelPost } from '@/types/channel'
import { analystOf } from '@/data/seed'
import { ago } from '@/utils/format'
import { prefersReducedMotion } from '@/utils/fx'
import { Icon, VerifiedBadge } from '@/utils/icons'
import { STRINGS } from '@/utils/strings'
import { Avatar } from '@/components/ui/primitives'
import { EngagementBar } from '@/components/engagement/EngagementBar'
import { GoldSweep } from '@/components/fx/GoldSweep'
import { PostHoverTools } from './PostHoverTools'

export const TextPostCard = memo(function TextPostCard({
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
  const author = analystOf(post.authorId)
  const anim = entryAnim ? `anim-${post.template}` : ''
  const reduced = prefersReducedMotion()
  const delay = reduced ? 0 : Math.min(staggerIndex, 10) * 0.048

  return (
    <motion.article
      id={`post-${post.id}`}
      className={`ch-post ch-tpl-morph tpl-${post.template} ${anim}`}
      data-testid={`post-${post.id}`}
      data-post-type="text"
      initial={reduced ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {post.template === 'gold' && <GoldSweep triggerKey={`${post.id}-${post.template}-${post.editedAt ?? 0}`} />}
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
      {post.text ? <div className="ch-text">{post.text}</div> : null}
      {post.image ? <img className="ch-img" src={post.image} alt="مرفق الرسالة" data-testid={`img-${post.id}`} /> : null}
      <EngagementBar postId={post.id} showComments={false} showTookCount={false} />
    </motion.article>
  )
})
