/* ============================================================
   لوحة المحلل — تبويب "القناة": إدارة المنشورات + أزرار الأهداف + Boost
   + إنشاء توصية بمعاينة مباشرة + توصياتي + مختبر أصوات مصغّر
   ============================================================ */
import { useMemo, useState } from 'react'
import type { ChannelPost, TemplateId } from '@/types/channel'
import { useChannel, baseOf } from '@/store/channelStore'
import { useRole } from '@/hooks/useRole'
import { useChannelSync } from '@/hooks/useChannelSync'
import { analysts, STATUS } from '@/data/seed'
import { displayCounts } from '@/utils/display'
import { ago, compact, num, price as fmtPrice } from '@/utils/format'
import { STRINGS } from '@/utils/strings'
import { Icon } from '@/utils/icons'
import { DirBadge, StatusBadge, TemplateChip } from '@/components/ui/primitives'
import { SignalForm } from '@/components/channel/SignalForm'
import { TargetControls } from '@/components/analyst/TargetControls'
import { PostEditorModal } from '@/components/analyst/PostEditor'
import { BoostModal } from '@/components/engagement/BoostModal'
import { ConfirmDialog } from '@/components/ui/Confirm'
import { useToast } from '@/components/ui/Toast'
import { FxLab } from '@/components/fx/FxLab'

type Tab = 'channel' | 'create' | 'signals'

export function AnalystDashboard() {
  const { role, canPublish } = useRole()
  const toast = useToast()
  useChannelSync()

  const posts = useChannel((s) => s.posts)
  const signals = useChannel((s) => s.signals)
  const interactions = useChannel((s) => s.interactions)
  const subsBoost = useChannel((s) => s.subscribersBoost)

  const [tab, setTab] = useState<Tab>('channel')
  const [boostId, setBoostId] = useState<string | null>(null)
  const [editing, setEditing] = useState<ChannelPost | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [quickText, setQuickText] = useState('')
  const [quickTpl, setQuickTpl] = useState<TemplateId>('classic')
  const [quickPin, setQuickPin] = useState(false)

  if (!canPublish) {
    return (
      <main className="page">
        <div className="empty-state card">
          <div className="es-ico">
            <Icon name="lock" size={26} />
          </div>
          <h4>أدوات المحلل غير مفعّلة</h4>
          <p>هذه لوحة تجريبية: افتح الرابط بـ <b>?as=analyst</b> لتفعيل وضع المحلل، أو <b>?as=admin</b> لوضع الإدارة. في الإنتاج يتم التحقق من الدور في الخادم.</p>
          <a className="btn btn-gold" href="?as=analyst#/analyst">
            <Icon name="trend" size={16} /> تفعيل وضع المحلل
          </a>
        </div>
      </main>
    )
  }

  const mine = useMemo(() => posts.filter((p) => p.authorId === 'a1' || p.type === 'system'), [posts])
  const mySignals = useMemo(() => signals.filter((s) => s.analystId === 'a1'), [signals])
  const totals = useMemo(() => {
    let likes = 0
    let took = 0
    let views = 0
    for (const p of posts) {
      if (p.type !== 'signal') continue
      const c = displayCounts(baseOf(p.id), interactions[p.id])
      likes += c.likes
      took += c.took
      views += c.views
    }
    return { likes, took, views }
  }, [posts, interactions])

  const postTitle = (p: ChannelPost): string => {
    if (p.type === 'signal') {
      const sig = signals.find((s) => s.id === p.signalId)
      return sig ? `توصية #${sig.no} — ${sig.pair} ${sig.dir}` : 'توصية'
    }
    if (p.type === 'target') return STRINGS.targets[String(p.targetIndex)] ?? 'حدث هدف'
    if (p.type === 'system') return 'رسالة نظام'
    return (p.text ?? '').slice(0, 80) || 'رسالة'
  }

  const sendQuick = () => {
    const t = quickText.trim()
    if (!t) return
    useChannel.getState().addTextPost({ text: t, template: quickTpl, pinned: quickPin, actor: 'analyst' })
    setQuickText('')
    setQuickPin(false)
    toast(STRINGS.toasts.published, '', 'success')
  }

  const publishSignal = (input: { signal: (typeof signals)[number]; template: TemplateId; pinned: boolean }) => {
    useChannel.getState().addSignalPost(input.signal, { template: input.template, pinned: input.pinned, actor: 'analyst' })
    toast(`تم نشر التوصية #${input.signal.no}`, 'ظاهرة الآن في القناة والتوصيات مع حدث فوري في كل التبويبات.', 'success')
    setTab('channel')
  }

  const engagementOf = (p: ChannelPost) => displayCounts(baseOf(p.id), interactions[p.id])

  return (
    <main className="page">
      <div className="page-head">
        <div className="page-title">
          <span className="pt-ico">
            <Icon name="trend" size={22} />
          </span>
          <div>
            لوحة المحلل — القناة
            <div className="page-sub">حساب: AYZR Analyst · نشر الرسائل والتوصيات وأحداث الأهداف وBoost التفاعلات</div>
          </div>
        </div>
        <div className="toolbar">
          <span className="badge badge-gray">لا تملك صلاحية تعديل النتائج الرسمية</span>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">منشورات القناة</span>
            <span className="stat-ico gold" style={{ width: 34, height: 34 }}>
              <Icon name="layers" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{num(mine.length)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">إعجابات التوصيات</span>
            <span className="stat-ico red" style={{ width: 34, height: 34 }}>
              <Icon name="heart" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{compact(totals.likes)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">أخذوا التوصيات</span>
            <span className="stat-ico blue" style={{ width: 34, height: 34 }}>
              <Icon name="users" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{compact(totals.took)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">متابعو القناة</span>
            <span className="stat-ico purple" style={{ width: 34, height: 34 }}>
              <Icon name="users" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{compact(12400 + subsBoost)}</div>
        </div>
      </section>

      <div className="tabs dash-tabs" role="tablist">
        <button className={`tab ${tab === 'channel' ? 'active' : ''}`} onClick={() => setTab('channel')} data-testid="tab-channel">
          <Icon name="msg" size={15} /> القناة
        </button>
        <button className={`tab ${tab === 'create' ? 'active' : ''}`} onClick={() => setTab('create')} data-testid="tab-create">
          <Icon name="plus" size={15} /> إنشاء توصية
        </button>
        <button className={`tab ${tab === 'signals' ? 'active' : ''}`} onClick={() => setTab('signals')} data-testid="tab-signals">
          <Icon name="trend" size={15} /> توصياتي وأزرار الأهداف
        </button>
      </div>

      {tab === 'channel' && (
        <>
          <article className="card">
            <div className="section-head">
              <h3 className="section-title" style={{ fontSize: 16 }}>
                <span className="title-dot" /> رسالة سريعة للقناة
              </h3>
              <span className="badge badge-gold">XAUUSD فقط</span>
            </div>
            <div className="field">
              <textarea className="textarea" placeholder="اكتب رسالة نصية للمشتركين — تحليل سريع، تنبيه، أو خلاصة جلسة..." value={quickText} onChange={(e) => setQuickText(e.target.value)} data-testid="quick-text" />
            </div>
            <div className="toolbar" style={{ marginTop: 10 }}>
              <select className="select" style={{ width: 150, height: 38 }} value={quickTpl} onChange={(e) => setQuickTpl(e.target.value as TemplateId)} aria-label={STRINGS.templateLabel}>
                {(Object.keys(STRINGS.templates) as TemplateId[]).map((t) => (
                  <option key={t} value={t}>
                    {STRINGS.templates[t]}
                  </option>
                ))}
              </select>
              <label className="check-row">
                <input type="checkbox" checked={quickPin} onChange={(e) => setQuickPin(e.target.checked)} />
                <span className="check-box">
                  <Icon name="check" size={12} />
                </span>
                تثبيت في رأس القناة
              </label>
              <button className="btn btn-gold btn-sm" onClick={sendQuick} disabled={!quickText.trim()} data-testid="quick-send">
                <Icon name="send" size={15} /> {STRINGS.send}
              </button>
            </div>
          </article>

          <article className="card">
            <div className="section-head">
              <h3 className="section-title" style={{ fontSize: 16 }}>
                <span className="title-dot" /> إدارة منشورات القناة
              </h3>
              <span className="badge badge-gray">{num(posts.length)} منشور</span>
            </div>
            <div className="dash-list" data-testid="analyst-posts">
              {[...posts].reverse().map((p) => (
                <div key={p.id}>
                  <div className="dash-row">
                    <span className={`type-pill ${p.type}`}>{p.type === 'signal' ? 'توصية' : p.type === 'text' ? 'رسالة' : p.type === 'target' ? 'حدث هدف' : 'نظام'}</span>
                    <div className="dr-main">
                      <div className="dr-title">{postTitle(p)}</div>
                      <div className="dr-sub">
                        <span className="num">{ago(p.at)}</span>
                        <TemplateChip template={p.template} />
                        {p.pinned && <span className="badge badge-gold" style={{ fontSize: 10.5, height: 20 }}>مثبتة</span>}
                        {p.editedAt && <span className="ch-edited">تم التعديل</span>}
                        {p.type !== 'signal' && p.type !== 'target' && <span className="num">{compact(engagementOf(p).likes)} إعجاب</span>}
                      </div>
                    </div>
                    <div className="dr-actions">
                      <button className="btn btn-dark btn-sm" onClick={() => setBoostId(p.id)} data-testid={`row-boost-${p.id}`}>
                        <Icon name="trendUp" size={14} /> Boost
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setEditing(p)} data-testid={`row-edit-${p.id}`}>
                        <Icon name="edit" size={14} /> تعديل
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => useChannel.getState().togglePin(p.id, 'analyst')}>
                        <Icon name="pin" size={14} /> {p.pinned ? 'إلغاء التثبيت' : 'تثبيت'}
                      </button>
                      <button className="btn btn-red btn-sm" onClick={() => setDeleting(p.id)} data-testid={`row-delete-${p.id}`}>
                        <Icon name="trash" size={14} /> حذف
                      </button>
                    </div>
                  </div>
                  {p.type === 'signal' && p.signalId && (() => {
                    const sig = signals.find((s) => s.id === p.signalId)
                    if (!sig || (sig.status !== 'active' && sig.status !== 'partially')) return null
                    return <TargetControls signal={sig} role={role} />
                  })()}
                </div>
              ))}
            </div>
          </article>
        </>
      )}

      {tab === 'create' && (
        <article className="card">
          <div className="section-head">
            <h3 className="section-title" style={{ fontSize: 17 }}>
              <span className="title-dot" /> إنشاء توصية جديدة
            </h3>
            <span className="badge badge-gold">السوق: XAUUSD فقط</span>
          </div>
          <SignalForm onPublish={publishSignal} withPreview />
        </article>
      )}

      {tab === 'signals' && (
        <>
          <article className="card">
            <div className="section-head">
              <h3 className="section-title" style={{ fontSize: 16 }}>
                <span className="title-dot" /> أزرار الأهداف السريعة — كل ضغطة تضيف حدثاً للقناة فوراً
              </h3>
            </div>
            {mySignals.filter((s) => s.status === 'active' || s.status === 'partially').length === 0 && (
              <p className="text-dim text-sm">لا توجد توصيات نشطة حالياً — أنشئ توصية من تبويب "إنشاء توصية".</p>
            )}
            {mySignals
              .filter((s) => s.status === 'active' || s.status === 'partially')
              .map((s) => (
                <div key={s.id} style={{ marginBottom: 18 }}>
                  <div className="flex items-center gap-10" style={{ flexWrap: 'wrap' }}>
                    <b className="num">#{s.no}</b>
                    <DirBadge dir={s.dir} sm />
                    <span className="text-sm num">
                      دخول {fmtPrice(s.entry)} · وقف {fmtPrice(s.sl)} · أهداف {s.tps.map((t) => fmtPrice(t)).join(' · ')}
                    </span>
                    <StatusBadge status={s.status} />
                  </div>
                  <TargetControls signal={s} role={role} />
                </div>
              ))}

            <div className="table-wrap" style={{ marginTop: 16 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>رقم</th>
                    <th>الاتجاه</th>
                    <th>الدخول</th>
                    <th>وقف</th>
                    <th>الأهداف</th>
                    <th>الحالة</th>
                    <th>الإعجابات</th>
                    <th>أخذوها</th>
                    <th>الجمهور</th>
                  </tr>
                </thead>
                <tbody>
                  {mySignals.map((s) => {
                    const p = posts.find((x) => x.type === 'signal' && x.signalId === s.id)
                    const c = p ? displayCounts(baseOf(p.id), interactions[p.id]) : null
                    return (
                      <tr key={s.id}>
                        <td className="cell-strong num">#{s.no}</td>
                        <td>
                          <span className={`dir-badge sm ${s.dir === 'BUY' ? 'buy' : 'sell'}`}>{s.dir}</span>
                        </td>
                        <td className="num">{fmtPrice(s.entry)}</td>
                        <td className="num text-red">{fmtPrice(s.sl)}</td>
                        <td className="num text-green">{s.tps.map((t) => fmtPrice(t)).join(' · ')}</td>
                        <td>
                          <StatusBadge status={s.status} />
                        </td>
                        <td className="num">{c ? compact(c.likes) : '—'}</td>
                        <td className="num">{c ? compact(c.took) : '—'}</td>
                        <td className="text-dim text-xs">{(s.audience || []).join(' · ')}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </article>

          <FxLab compact />
        </>
      )}

      <BoostModal postId={boostId} onClose={() => setBoostId(null)} />
      {editing && <PostEditorModal post={editing} role={role} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!deleting}
        title={STRINGS.confirms.deleteTitle}
        body={STRINGS.confirms.deleteBody}
        danger
        onOk={() => {
          if (!deleting) return
          useChannel.getState().deletePost(deleting, 'analyst')
          toast(STRINGS.toasts.deleted, '', 'success')
        }}
        onClose={() => setDeleting(null)}
        testId="confirm-delete-analyst"
      />

      <p className="preview-note" style={{ marginTop: 8 }}>
        <Icon name="users" size={13} /> المحللون المعتمدون في هذه اللوحة: {analysts.map((a) => a.name).join(' · ')} — حالات التوصية: {Object.keys(STATUS).length} حالات مدعومة.
      </p>
    </main>
  )
}
