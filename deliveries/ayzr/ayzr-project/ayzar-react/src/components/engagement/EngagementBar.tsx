/* شريط التفاعلات — عدادات مختصرة (1.2K) والقيمة الكاملة في title
   تحديث فوري بدون إعادة رسم القناة: المحدد يعيد مرجع تفاعلات هذا المنشور فقط
   حركات تفاعلية: Heart Pop + جزيئات + Count Roll + نبضة الحفظ + سهم المشاركة */
import { memo, useState } from 'react'
import { motion } from 'framer-motion'
import { baseOf, useChannel } from '@/store/channelStore'
import { useSound } from '@/hooks/useSound'
import { displayCounts } from '@/utils/display'
import { compact, num } from '@/utils/format'
import { prefersReducedMotion } from '@/utils/fx'
import { Icon, type IconName } from '@/utils/icons'
import { STRINGS } from '@/utils/strings'
import { useToast } from '@/components/ui/Toast'
import { CountUp } from '@/components/fx/CountUp'
import { Particles } from '@/components/fx/Particles'

interface Props {
  postId: string
  showComments?: boolean
  showTookCount?: boolean
  onOpenComments?: (postId: string) => void
}

function Stat({
  icon,
  value,
  label,
  onClick,
  active,
  testId,
  filled,
  animKey = 0,
  animType,
  children,
}: {
  icon: IconName
  value: number
  label?: string
  onClick?: () => void
  active?: boolean
  testId?: string
  filled?: boolean
  animKey?: number
  animType?: 'heart' | 'share'
  children?: React.ReactNode
}) {
  const reduced = prefersReducedMotion()
  const iconAnimate =
    reduced || animKey === 0
      ? undefined
      : animType === 'heart'
        ? { scale: [1, 1.38, 0.9, 1] }
        : animType === 'share'
          ? { y: [0, -4, 0], x: [0, -3, 0] }
          : undefined

  const inner = (
    <>
      <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
        <motion.span
          key={animKey}
          style={{ display: 'inline-flex' }}
          animate={iconAnimate}
          transition={{ duration: 0.36, ease: [0.34, 1.56, 0.64, 1] }}
        >
          <Icon name={icon} size={17} className={filled && active ? 'ico-filled' : ''} />
        </motion.span>
        {children}
      </span>
      <CountUp
        value={value}
        duration={320}
        formatter={compact}
        className="num"
        title={`${label ?? ''} ${num(value)}`.trim()}
      />
      {label ? <span className="eng-label">{label}</span> : null}
    </>
  )
  if (!onClick) {
    return <span className={`sc-stat eng-view ${active ? 'is-liked' : ''}`}>{inner}</span>
  }
  return (
    <button type="button" className={`sc-stat ${active ? 'is-liked' : ''}`} onClick={onClick} data-testid={testId}>
      {inner}
    </button>
  )
}

export const EngagementBar = memo(function EngagementBar({ postId, showComments = true, showTookCount = true, onOpenComments }: Props) {
  const toast = useToast()
  const sfx = useSound()
  const inter = useChannel((s) => s.interactions[postId])
  const c = displayCounts(baseOf(postId), inter)
  const [likeKey, setLikeKey] = useState(0)
  const [saveKey, setSaveKey] = useState(0)
  const [shareKey, setShareKey] = useState(0)
  const reduced = prefersReducedMotion()

  const like = () => {
    const was = !!useChannel.getState().interactions[postId]?.user.liked
    useChannel.getState().toggleLike(postId)
    if (!was) {
      setLikeKey((k) => k + 1)
      sfx.play('like')
    }
    toast(was ? STRINGS.toasts.unliked : STRINGS.toasts.liked, '', was ? 'gold' : 'success')
  }
  const save = () => {
    const was = !!useChannel.getState().interactions[postId]?.user.saved
    useChannel.getState().toggleSave(postId)
    if (!was) setSaveKey((k) => k + 1)
    toast(was ? STRINGS.toasts.unsaved : STRINGS.toasts.saved, '', was ? 'gold' : 'success')
  }
  const share = () => {
    useChannel.getState().addShare(postId)
    setShareKey((k) => k + 1)
    try {
      void navigator.clipboard?.writeText(window.location.href)
    } catch {
      /* ignore */
    }
    toast(STRINGS.toasts.copied, '', 'gold')
  }

  return (
    <div className="ch-eng" data-testid={`engagement-${postId}`}>
      <Stat
        icon="heart"
        value={c.likes}
        onClick={like}
        active={!!inter?.user.liked}
        filled
        animKey={likeKey}
        animType="heart"
        testId={`like-${postId}`}
      >
        <Particles triggerKey={likeKey} count={7} color="var(--red-2)" />
      </Stat>
      {showTookCount && <Stat icon="users" value={c.took} label="أخذوها" />}
      {showComments && onOpenComments && (
        <Stat icon="msg" value={c.comments} label="تعليق" onClick={() => onOpenComments(postId)} testId={`comments-${postId}`} />
      )}
      <Stat
        icon="share"
        value={c.shares}
        label="مشاركة"
        onClick={share}
        animKey={shareKey}
        animType="share"
        testId={`share-${postId}`}
      />
      <Stat icon="eye" value={c.views} />
      <button
        type="button"
        className={`sc-stat save ${inter?.user.saved ? 'is-saved' : ''}`}
        style={{ marginInlineStart: 'auto' }}
        onClick={save}
        data-testid={`save-${postId}`}
      >
        <motion.span
          key={saveKey}
          style={{ display: 'inline-flex' }}
          animate={!reduced && saveKey > 0 ? { scale: [1, 1.26, 0.94, 1] } : undefined}
          transition={{ duration: 0.34, ease: 'easeOut' }}
        >
          <Icon name="bookmark" size={17} className={inter?.user.saved ? 'ico-filled' : ''} />
        </motion.span>
        <span>{inter?.user.saved ? 'محفوظة' : 'حفظ'}</span>
      </button>
    </div>
  )
})
