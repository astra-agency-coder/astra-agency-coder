/* اختيار قالب الرسالة — القوالب الستة (للمحلل/الإدارة فقط في الواجهة) */
import type { TemplateId } from '@/types/channel'
import { STRINGS } from '@/utils/strings'

const TEMPLATES: TemplateId[] = ['classic', 'gold', 'celebration', 'alert', 'glass', 'minimal']

export function TemplatePicker({ value, onChange, testId = 'template-picker' }: { value: TemplateId; onChange: (t: TemplateId) => void; testId?: string }) {
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value as TemplateId)} aria-label={STRINGS.templateLabel} data-testid={testId} title={STRINGS.templateLabel}>
      {TEMPLATES.map((t) => (
        <option key={t} value={t}>
          {STRINGS.templates[t]}
        </option>
      ))}
    </select>
  )
}
