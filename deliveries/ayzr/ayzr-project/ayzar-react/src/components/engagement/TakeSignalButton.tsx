/* زر "أخذت التوصية" — Toggle مع حفظ فوري + رسم SVG Checkmark + صوت تأكيد */
import { memo, type ComponentProps } from 'react'
import { motion } from 'framer-motion'
import { useChannel } from '@/store/channelStore'
import { useSound } from '@/hooks/useSound'
import { prefersReducedMotion } from '@/utils/fx'
import { Icon } from '@/utils/icons'
import { STRINGS } from '@/utils/strings'
import { useToast } from '@/components/ui/Toast'

type PathProps = ComponentProps<typeof motion.path>

// framer-motion 11 types `pathLength` on motion.path as CustomValueType only,
// so the numeric draw animation needs a cast.
const drawProps = (reduced: boolean) => ({
  initial: { pathLength: reduced ? 1 : 0 },
  animate: { pathLength: 1 },
  transition: { duration: 0.28, ease: 'easeOut' },
} as unknown as PathProps)

export const TakeSignalButton = memo(function TakeSignalButton({ postId }: { postId: string }) {
  const toast = useToast()
  const sfx = useSound()
  const took = useChannel((s) => s.interactions[postId]?.user.took ?? false)
  const reduced = prefersReducedMotion()

  const toggle = () => {
    const was = !!useChannel.getState().interactions[postId]?.user.took
    useChannel.getState().toggleTook(postId)
    if (!was) sfx.play('take')
    toast(was ? STRINGS.toasts.untaken : STRINGS.toasts.taken, was ? '' : 'ستجدها في صفحة حساب التداول الشخصي بالنسخة الثابتة.', was ? 'gold' : 'success')
  }

  return (
    <motion.button
      type="button"
      className={`btn ${took ? 'btn-outline-gold' : 'btn-gold'}`}
      onClick={toggle}
      whileTap={reduced ? undefined : { scale: 0.97 }}
      data-testid={`take-${postId}`}
    >
      {took ? (
        <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <motion.path d="M5 13l4 4L19 7" {...drawProps(reduced)} />
        </svg>
      ) : (
        <Icon name="users" size={17} />
      )}
      {took ? STRINGS.taken : STRINGS.take}
    </motion.button>
  )
})
