/* فاصل تاريخ — اليوم / أمس / التاريخ */
import { dayLabel } from '@/utils/format'

export function DateSeparator({ at }: { at: number }) {
  return (
    <div className="day-sep ch-day" role="separator">
      <span>{dayLabel(at)}</span>
    </div>
  )
}
