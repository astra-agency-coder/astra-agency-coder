/* عناصر عرض أساسية — بنفس هوية AYZR (avatar/shارات الاتجاه والحالة والخطة) */
import type { Analyst, SignalStatus } from '@/types/channel'
import { STATUS } from '@/data/seed'
import { VerifiedBadge } from '@/utils/icons'
import { Icon } from '@/utils/icons'
import { STRINGS } from '@/utils/strings'

export function Avatar({ name, src, size = 'md' }: { name: string; src?: string | null; size?: 'sm' | 'md' | 'lg' }) {
  const cls = size === 'sm' ? 'avatar avatar-sm' : size === 'lg' ? 'avatar avatar-lg' : 'avatar'
  const initials = String(name || '؟').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('')
  if (src) return <img className={cls} src={src} alt={name} loading="lazy" />
  return (
    <span className={cls} aria-hidden="true">
      {initials}
    </span>
  )
}

export function AnalystName({ analyst, size }: { analyst: Analyst; size?: 'sm' | 'md' }) {
  return (
    <>
      <span className="name" style={size === 'sm' ? { fontSize: 13.5 } : undefined}>
        {analyst.name} {analyst.verified && <VerifiedBadge size={15} />}
      </span>
      <span className="role">{analyst.title}</span>
    </>
  )
}

export function DirBadge({ dir, sm = false }: { dir: 'BUY' | 'SELL'; sm?: boolean }) {
  const buy = dir === 'BUY'
  return (
    <span className={`dir-badge ${buy ? 'buy' : 'sell'} ${sm ? 'sm' : ''}`}>
      <Icon name={buy ? 'arrowUp' : 'trendDown'} size={sm ? 14 : 17} />
      {buy ? 'BUY' : 'SELL'}
    </span>
  )
}

export function StatusBadge({ status }: { status: SignalStatus | string }) {
  const st = STATUS[status] ?? STATUS.active
  return <span className={`badge ${st.badge}`}>{st.label}</span>
}

const PLAN_CLS: Record<string, string> = { free: 'free', silver: 'silver', premium: 'premium', vip: 'vip' }
export function PlanPill({ badge, id }: { badge: string; id?: string }) {
  const cls = (id && PLAN_CLS[id]) || ''
  return <span className={`plan-pill ${cls}`}>{badge}</span>
}

export function TemplateChip({ template }: { template: string }) {
  return <span className="tpl-chip">{STRINGS.templates[template] ?? template}</span>
}
