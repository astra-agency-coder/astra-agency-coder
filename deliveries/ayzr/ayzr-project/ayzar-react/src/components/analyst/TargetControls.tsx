/* أزرار أحداث الأهداف لكل توصية نشطة — تضيف حدثاً للقناة فوراً + Audit Log */
import type { Signal, TargetIndex } from '@/types/channel'
import { useChannel } from '@/store/channelStore'
import { STRINGS } from '@/utils/strings'
import { Icon } from '@/utils/icons'
import { useToast } from '@/components/ui/Toast'
import type { Role } from '@/types/channel'

export function TargetControls({ signal, role, onFired }: { signal: Signal; role: Role; onFired?: (idx: TargetIndex) => void }) {
  const toast = useToast()
  const actor = role === 'admin' ? ('admin' as const) : ('analyst' as const)

  /* الأهداف التي تحققت فعلاً — من منشورات target الموجودة */
  const fired = useChannel((s) => new Set(s.posts.filter((p) => p.type === 'target' && p.signalId === signal.id).map((p) => String(p.targetIndex))))

  const fire = (idx: TargetIndex) => {
    const post = useChannel.getState().fireTarget(signal.id, idx, actor)
    if (!post) {
      toast('تعذر إرسال الحدث', 'تحقق من بيانات التوصية.', 'error')
      return
    }
    toast(STRINGS.toasts.targetSent, `${STRINGS.targets[String(idx)]} — افتح القناة في تبويب آخر لرؤية الصوت والأنيميشن.`, 'success')
    onFired?.(idx)
  }

  const btn = (idx: TargetIndex, label: string, cls: string, disabled = false) => (
    <button
      key={String(idx)}
      type="button"
      className={`btn ${cls}`}
      disabled={disabled}
      data-testid={`fire-${String(idx)}-${signal.id}`}
      onClick={() => fire(idx)}
    >
      <Icon name={idx === 'sl' ? 'alert' : idx === 'entry' ? 'send' : 'target'} size={14} />
      {label}
      {disabled ? ' ✓' : ''}
    </button>
  )

  const pending = signal.entryType === 'pending' && signal.status === 'active'
  const activeLike = signal.status === 'active' || signal.status === 'partially'

  return (
    <div className="target-controls" data-testid={`target-controls-${signal.id}`}>
      {pending && btn('entry', STRINGS.targetShort.entry, 'btn-blue', fired.has('entry'))}
      {[1, 2, 3].map((n) => {
        if (!signal.tps[n - 1]) return null
        const label = `${STRINGS.targetShort[String(n)]}${fired.has(String(n)) ? ' ✓' : ''}`
        return btn(n as TargetIndex, label, 'btn-green', fired.has(String(n)) || !activeLike)
      })}
      {btn('sl', STRINGS.targetShort.sl, 'btn-red', fired.has('sl') || !activeLike)}
    </div>
  )
}
