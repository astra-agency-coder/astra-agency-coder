/* نافذة Boost — زيادة عدادات العرض/التسويق (محلل لمنشوراته، الإدارة لأي منشور)
   معاينة أرقام متحركة (Count Roll) + Burst خفيف وصوت عند الحفظ */
import { useEffect, useMemo, useState } from 'react'
import type { BaseCounts, BoostMode } from '@/types/channel'
import { baseOf, useChannel } from '@/store/channelStore'
import { useSound } from '@/hooks/useSound'
import { displayCounts } from '@/utils/display'
import { compact, num } from '@/utils/format'
import { confettiBurst } from '@/utils/fx'
import { Icon } from '@/utils/icons'
import { STRINGS } from '@/utils/strings'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { CountUp } from '@/components/fx/CountUp'

type FieldKey = 'likes' | 'took' | 'views' | 'comments' | 'shares' | 'subscribers'

const FIELDS: { key: FieldKey; label: string; icon: 'heart' | 'users' | 'eye' | 'msg' | 'share' | 'users' }[] = [
  { key: 'likes', label: 'إعجابات', icon: 'heart' },
  { key: 'took', label: 'أخذوها', icon: 'users' },
  { key: 'views', label: 'مشاهدات', icon: 'eye' },
  { key: 'comments', label: 'تعليقات', icon: 'msg' },
  { key: 'shares', label: 'مشاركات', icon: 'share' },
  { key: 'subscribers', label: 'متابعو القناة', icon: 'users' },
]

const QUICK = [10, 50, 100, 500, 1000]

export function BoostModal({ postId, onClose }: { postId: string | null; onClose: () => void }) {
  const toast = useToast()
  const sfx = useSound()
  const post = useChannel((s) => (postId ? s.posts.find((p) => p.id === postId) : undefined))
  const inter = useChannel((s) => (postId ? s.interactions[postId] : undefined))
  const subscribersBoost = useChannel((s) => s.subscribersBoost)
  const [values, setValues] = useState<Record<FieldKey, string>>({ likes: '', took: '', views: '', comments: '', shares: '', subscribers: '' })
  const [mode, setMode] = useState<BoostMode>('add')
  const [focused, setFocused] = useState<FieldKey>('likes')

  useEffect(() => {
    if (postId) {
      setValues({ likes: '', took: '', views: '', comments: '', shares: '', subscribers: '' })
      setMode('add')
      setFocused('likes')
    }
  }, [postId])

  const current = useMemo(
    () => displayCounts(baseOf(postId ?? ''), inter),
    [inter, postId],
  )
  const subsBase = useMemo(() => 12400 + subscribersBoost, [subscribersBoost])

  if (!postId || !post) return null

  const preview = (key: FieldKey): number => {
    const v = Math.max(0, Math.round(Number(values[key]) || 0))
    if (key === 'subscribers') return mode === 'add' ? subsBase + v : v
    const cur = current[key]
    return mode === 'add' ? cur + v : v
  }
  const currentOf = (key: FieldKey): number => (key === 'subscribers' ? subsBase : current[key])

  const quick = (q: number) => {
    setValues((vs) => ({ ...vs, [focused]: String((Number(vs[focused]) || 0) + q) }))
  }

  const save = () => {
    const patch: Partial<BaseCounts> = {
      likes: Math.max(0, Math.round(Number(values.likes) || 0)),
      took: Math.max(0, Math.round(Number(values.took) || 0)),
      views: Math.max(0, Math.round(Number(values.views) || 0)),
      comments: Math.max(0, Math.round(Number(values.comments) || 0)),
      shares: Math.max(0, Math.round(Number(values.shares) || 0)),
    }
    const subscribers = Math.max(0, Math.round(Number(values.subscribers) || 0))
    const anyValue = Object.values(patch).some((v) => (v ?? 0) > 0) || subscribers > 0
    if (!anyValue) {
      toast('أدخل قيمة واحدة على الأقل', '', 'error')
      return
    }
    useChannel.getState().boost(postId, { ...patch, subscribers }, mode, 'analyst')
    sfx.play('boost')
    confettiBurst('boost')
    toast(STRINGS.toasts.boosted, 'حُفظ في localStorage وسُجل في Audit Log — بلا أي أثر للمستخدم النهائي.', 'success')
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Boost تفاعلات المنشور`}
      sub={`معاينة النتيجة قبل الحفظ — الوضع: ${mode === 'add' ? 'إضافة (+)' : 'تعيين قيمة مطلقة (=)'}`}
      testId="boost-modal"
      foot={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            إلغاء
          </button>
          <button className="btn btn-gold" onClick={save} data-testid="boost-save">
            <Icon name="trendUp" size={16} /> حفظ الـ Boost
          </button>
        </>
      }
    >
      <div className="tabs" style={{ marginBottom: 14 }}>
        <button type="button" className={`tab ${mode === 'add' ? 'active' : ''}`} onClick={() => setMode('add')} data-testid="boost-mode-add">
          إضافة (+)
        </button>
        <button type="button" className={`tab ${mode === 'set' ? 'active' : ''}`} onClick={() => setMode('set')} data-testid="boost-mode-set">
          تعيين قيمة (=)
        </button>
      </div>

      <div className="boost-grid">
        {FIELDS.map((f) => (
          <div className="field" key={f.key}>
            <label className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Icon name={f.icon} size={13} /> {f.label}
            </label>
            <input
              className="input num input-sm"
              type="number"
              min="0"
              value={values[f.key]}
              onChange={(e) => setValues((vs) => ({ ...vs, [f.key]: e.target.value }))}
              onFocus={() => setFocused(f.key)}
              placeholder={mode === 'add' ? '+0' : '=0'}
              data-testid={`boost-${f.key}`}
            />
            <span className="field-hint num" title={`القيمة الحالية: ${num(currentOf(f.key))}`}>
              {compact(currentOf(f.key))} ←{' '}
              <b style={{ color: 'var(--gold-300)' }}>
                <CountUp value={preview(f.key)} duration={260} formatter={compact} />
              </b>
            </span>
          </div>
        ))}
      </div>

      <div className="quick-btns" style={{ marginTop: 14 }}>
        <span className="text-dim text-xs" style={{ alignSelf: 'center' }}>
          أزرار سريعة للحقل المحدد ({FIELDS.find((f) => f.key === focused)?.label}):
        </span>
        {QUICK.map((q) => (
          <button key={q} type="button" className="chip" onClick={() => quick(q)} data-testid={`boost-quick-${q}`}>
            +{q}
          </button>
        ))}
      </div>

      <p className="preview-note" style={{ marginTop: 14 }}>
        <Icon name="shield" size={13} /> ميزة عرض/تسويقية داخل الديمو — لا تظهر للمستخدم النهائي، ويُسجل كل إجراء في سجل التدقيق. في الإنتاج يجب ربطها بسياسة استخدام معلنة.
      </p>
    </Modal>
  )
}
