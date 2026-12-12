/* شريط الرسالة المثبتة — حركة Pin Drop عند التثبيت */
import { motion } from 'framer-motion'
import type { ChannelPost } from '@/types/channel'
import { prefersReducedMotion } from '@/utils/fx'
import { Icon } from '@/utils/icons'

export function PinnedBar({ post, onShow }: { post: ChannelPost; onShow: () => void }) {
  const text = post.text ?? (post.type === 'signal' ? 'توصية مثبتة في القناة' : 'منشور مثبت')
  const reduced = prefersReducedMotion()
  return (
    <motion.div
      key={post.id}
      className="ch-pinned"
      data-testid="pinned-bar"
      initial={reduced ? false : { opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 360, damping: 24, delay: 0.06 }}
    >
      <motion.span
        style={{ display: 'inline-flex' }}
        initial={reduced ? false : { y: -10, rotate: -18, scale: 1.25 }}
        animate={{ y: 0, rotate: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.1 }}
      >
        <Icon name="pin" size={16} />
      </motion.span>
      <span className="pn-text">{text}</span>
      <button className="pn-show" onClick={onShow} data-testid="pinned-show">
        عرض <Icon name="chevDown" size={13} />
      </button>
    </motion.div>
  )
}
