/* شريط الفلاتر القابل للطي — Expand/Collapse سلس بـ transform/opacity */
import { AnimatePresence, motion } from 'framer-motion'
import type { SignalStatus } from '@/types/channel'
import { analysts } from '@/data/seed'
import { prefersReducedMotion } from '@/utils/fx'
import { Icon } from '@/utils/icons'
import { STRINGS } from '@/utils/strings'

export interface FeedFilters {
  status: 'all' | SignalStatus
  dir: 'all' | 'BUY' | 'SELL'
  analyst: 'all' | string
  q: string
}

export const DEFAULT_FILTERS: FeedFilters = { status: 'all', dir: 'all', analyst: 'all', q: '' }

const STATUSES: { id: FeedFilters['status']; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'active', label: 'نشطة' },
  { id: 'completed', label: 'مكتملة' },
  { id: 'partially', label: 'تحقق جزئي' },
  { id: 'cancelled', label: 'ملغاة' },
  { id: 'scheduled', label: 'مجدولة' },
]

export function FiltersBar({
  open,
  f,
  onChange,
}: {
  open: boolean
  f: FeedFilters
  onChange: (patch: Partial<FeedFilters>) => void
}) {
  const reduced = prefersReducedMotion()
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className="ch-filters"
          data-testid="channel-filters"
          role="search"
          initial={reduced ? { opacity: 1 } : { opacity: 0, y: -10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="tabs">
            {STATUSES.map((s) => (
              <button key={s.id} type="button" className={`tab ${f.status === s.id ? 'active' : ''}`} onClick={() => onChange({ status: s.id })} data-testid={`filter-status-${s.id}`}>
                {s.label}
              </button>
            ))}
          </div>
          <div className="toolbar">
            <button type="button" className={`chip ${f.dir === 'all' ? 'active' : ''}`} onClick={() => onChange({ dir: 'all' })}>
              جميع الاتجاهات
            </button>
            <button type="button" className={`chip ${f.dir === 'BUY' ? 'active' : ''}`} onClick={() => onChange({ dir: 'BUY' })} style={f.dir === 'BUY' ? { color: 'var(--green)' } : undefined}>
              <Icon name="arrowUp" size={14} /> شراء BUY
            </button>
            <button type="button" className={`chip ${f.dir === 'SELL' ? 'active' : ''}`} onClick={() => onChange({ dir: 'SELL' })} style={f.dir === 'SELL' ? { color: 'var(--red-2)' } : undefined}>
              <Icon name="trendDown" size={14} /> بيع SELL
            </button>
            <select className="select" style={{ width: 180, height: 36 }} value={f.analyst} onChange={(e) => onChange({ analyst: e.target.value })} aria-label="فلترة المحلل">
              <option value="all">جميع المحللين</option>
              {analysts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <div className="search-box" style={{ flex: 1, minWidth: 200, height: 36 }}>
              <input type="search" placeholder={STRINGS.searchPlaceholder} value={f.q} onChange={(e) => onChange({ q: e.target.value })} data-testid="feed-search" aria-label={STRINGS.searchPlaceholder} />
              <Icon name="search" size={16} />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
