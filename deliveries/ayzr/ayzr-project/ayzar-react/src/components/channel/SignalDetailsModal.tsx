/* نافذة تفاصيل التوصية — المستويات والتحليل وسجل التحديثات + رابط النسخة الكاملة */
import type { Signal } from '@/types/channel'
import { analystOf, STATUS } from '@/data/seed'
import { price as fmtPrice, ago, pct as fmtPct } from '@/utils/format'
import { Icon, VerifiedBadge } from '@/utils/icons'
import { STRINGS } from '@/utils/strings'
import { legacyDetailsUrl } from '@/utils/legacy'
import { Modal } from '@/components/ui/Modal'
import { Avatar, DirBadge } from '@/components/ui/primitives'
import { MiniCandles } from '@/components/charts/MiniCandles'

const ORDINAL = ['الأول', 'الثاني', 'الثالث']

export function SignalDetailsModal({ signal, onClose }: { signal: Signal | null; onClose: () => void }) {
  if (!signal) return null
  const a = analystOf(signal.analystId)
  const st = STATUS[signal.status] ?? STATUS.active
  const pending = signal.entryType === 'pending'
  return (
    <Modal open onClose={onClose} lg title={<>التوصية #{signal.no} — {signal.pair}</>} sub={<>نُشرت {ago(signal.createdAt)} · {st.label}</>} testId="details-modal">
      <div className="flex items-center gap-12" style={{ flexWrap: 'wrap' }}>
        <Avatar name={a.name} size="sm" />
        <span className="text-sm fw-600" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {a.name} {a.verified && <VerifiedBadge size={14} />}
        </span>
        <DirBadge dir={signal.dir} sm />
        <span className={`badge ${st.badge}`}>{st.label}</span>
        {typeof signal.gain === 'number' && (
          <b className={`num ${signal.gain >= 0 ? 'text-green' : 'text-red'}`}>{fmtPct(signal.gain)}</b>
        )}
      </div>

      <div className="sc-levels" style={{ marginTop: 16 }}>
        <div className="level-cell cur">
          <div className="lv-label">{pending ? 'أمر معلق' : STRINGS.levels.entry}</div>
          <div className="lv-value">{fmtPrice(pending ? signal.pendingPrice ?? signal.entry : signal.entry)}</div>
        </div>
        <div className="level-cell sl">
          <div className="lv-label">{STRINGS.levels.sl}</div>
          <div className="lv-value">{fmtPrice(signal.sl)}</div>
        </div>
        {signal.tps.map((tp, i) => (
          <div className="level-cell tp" key={i}>
            <div className="lv-label">الهدف {ORDINAL[i] ?? i + 1}</div>
            <div className="lv-value">{fmtPrice(tp)}</div>
          </div>
        ))}
      </div>

      <div className="ch-chart" style={{ height: 170 }}>
        <MiniCandles seed={signal.seed} entry={signal.entry} sl={signal.sl} tps={signal.tps} end={signal.current ?? signal.entry} height={170} />
      </div>

      <p className="text-muted" style={{ fontSize: 13.5, lineHeight: 1.9, marginTop: 14 }}>
        {signal.analysis}
      </p>

      {signal.updates.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <h4 style={{ fontSize: 14.5, marginBottom: 10 }}>تحديثات المحلل</h4>
          <div className="timeline">
            {signal.updates.slice(0, 6).map((u, i) => (
              <div className={`tl-item ${u.type === 'success' ? 'success' : u.type === 'danger' ? 'danger' : ''}`} key={i}>
                <span className="tl-dot" />
                <div className="tl-title">{u.text}</div>
                <div className="tl-time">
                  <Icon name="clock" size={12} /> {ago(u.at)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="preview-note" style={{ marginTop: 16 }}>
        <Icon name="external" size={13} /> التجربة الكاملة (إضافة للحساب الشخصي وتعديل المستويات) متاحة في النسخة الثابتة:
        <a href={legacyDetailsUrl(signal.id)} target="_blank" rel="noreferrer" style={{ color: 'var(--gold-300)', fontWeight: 600 }}>
          {STRINGS.openFullDetails}
        </a>
      </div>
    </Modal>
  )
}
