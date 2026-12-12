/* ============================================================
   لوحة الإدارة — إشراف القناة: Boost لأي منشور، تثبيت/حذف/إخفاء،
   رسائل نظام، إجمالي التفاعلات المزودة، سجل تدقيق، ومختبر الأصوات والحركات (FX Lab)
   ============================================================ */
import { useMemo, useState } from 'react'
import type { ChannelPost } from '@/types/channel'
import { baseOf, useChannel } from '@/store/channelStore'
import { useRole } from '@/hooks/useRole'
import { useChannelSync } from '@/hooks/useChannelSync'
import { analystOf } from '@/data/seed'
import { displayCounts, sumBoost } from '@/utils/display'
import { ago, compact, num } from '@/utils/format'
import { STRINGS } from '@/utils/strings'
import { Icon } from '@/utils/icons'
import { TemplateChip } from '@/components/ui/primitives'
import { BoostModal } from '@/components/engagement/BoostModal'
import { SystemMessageModal } from '@/components/channel/SystemMessageModal'
import { ConfirmDialog } from '@/components/ui/Confirm'
import { useToast } from '@/components/ui/Toast'
import { FxLab } from '@/components/fx/FxLab'

type Tab = 'channel' | 'boosts' | 'fxlab' | 'audit'

export function AdminDashboard() {
  const { canPublish, isAdmin } = useRole()
  const toast = useToast()
  useChannelSync()

  const posts = useChannel((s) => s.posts)
  const signals = useChannel((s) => s.signals)
  const interactions = useChannel((s) => s.interactions)
  const audit = useChannel((s) => s.audit)
  const hidden = useChannel((s) => s.hidden)
  const subsBoost = useChannel((s) => s.subscribersBoost)

  const [tab, setTab] = useState<Tab>('channel')
  const [boostId, setBoostId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [sysOpen, setSysOpen] = useState(false)

  if (!canPublish || !isAdmin) {
    return (
      <main className="page">
        <div className="empty-state card">
          <div className="es-ico">
            <Icon name="shield" size={26} />
          </div>
          <h4>صلاحيات الإدارة غير مفعّلة</h4>
          <p>افتح الرابط بـ <b>?as=admin</b> لتفعيل وضع الإدارة التجريبي. في الإنتاج يتحقق الخادم من صلاحيات المالك لكل عملية.</p>
          <a className="btn btn-blue" href="?as=admin#/admin">
            <Icon name="shield" size={16} /> تفعيل وضع الإدارة
          </a>
        </div>
      </main>
    )
  }

  const boosted = useMemo(() => sumBoost(interactions, subsBoost), [interactions, subsBoost])
  const boostedRows = useMemo(
    () =>
      posts
        .filter((p) => {
          const b = interactions[p.id]?.boost
          return b && (b.likes || b.took || b.views || b.comments || b.shares)
        })
        .reverse(),
    [posts, interactions],
  )

  const postTitle = (p: ChannelPost): string => {
    if (p.type === 'signal') {
      const sig = signals.find((s) => s.id === p.signalId)
      return sig ? `توصية #${sig.no} — ${sig.pair} ${sig.dir}` : 'توصية'
    }
    if (p.type === 'target') return STRINGS.targets[String(p.targetIndex)] ?? 'حدث هدف'
    if (p.type === 'system') return 'رسالة نظام'
    return (p.text ?? '').slice(0, 80) || 'رسالة'
  }

  const auditIcons: Record<string, string> = { signal: 'trend', target: 'target', boost: 'trendUp', delete: 'trash', pin: 'pin', edit: 'edit', system: 'shield', hide: 'eyeOff', post: 'msg' }

  return (
    <main className="page">
      <div className="page-head">
        <div className="page-title">
          <span className="pt-ico">
            <Icon name="shield" size={22} />
          </span>
          <div>
            لوحة الإدارة — إشراف القناة
            <div className="page-sub">Boost أي منشور · تثبيت/حذف/إخفاء · رسائل نظام · مختبر الأصوات والحركات · سجل تدقيق</div>
          </div>
        </div>
        <div className="toolbar">
          <span className="badge badge-gold">صلاحيات المالك</span>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">إجمالي المستخدمين</span>
            <span className="stat-ico blue" style={{ width: 34, height: 34 }}>
              <Icon name="users" size={16} />
            </span>
          </div>
          <div className="kpi-value num">248K</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">متابعو القناة (الحالي)</span>
            <span className="stat-ico gold" style={{ width: 34, height: 34 }}>
              <Icon name="users" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{compact(12400 + subsBoost)}</div>
          {subsBoost > 0 && <div className="text-dim text-xs num mt-4">شامل Boost: +{num(subsBoost)}</div>}
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">منشورات القناة</span>
            <span className="stat-ico purple" style={{ width: 34, height: 34 }}>
              <Icon name="layers" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{num(posts.length)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">إجمالي التفاعلات المزودة</span>
            <span className="stat-ico green" style={{ width: 34, height: 34 }}>
              <Icon name="trendUp" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{compact(boosted.total)}</div>
          <div className="text-dim text-xs mt-4">للعرض/التسويق فقط — موثقة في Audit Log</div>
        </div>
      </section>

      <div className="tabs dash-tabs" role="tablist">
        <button className={`tab ${tab === 'channel' ? 'active' : ''}`} onClick={() => setTab('channel')} data-testid="admin-tab-channel">
          <Icon name="msg" size={15} /> القناة
        </button>
        <button className={`tab ${tab === 'boosts' ? 'active' : ''}`} onClick={() => setTab('boosts')} data-testid="admin-tab-boosts">
          <Icon name="trendUp" size={15} /> التفاعلات المزودة
        </button>
        <button className={`tab ${tab === 'fxlab' ? 'active' : ''}`} onClick={() => setTab('fxlab')} data-testid="admin-tab-fxlab">
          <Icon name="volume" size={15} /> مختبر الأصوات والحركات
        </button>
        <button className={`tab ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')} data-testid="admin-tab-audit">
          <Icon name="shield" size={15} /> سجل التدقيق
        </button>
      </div>

      {tab === 'channel' && (
        <article className="card">
          <div className="section-head">
            <h3 className="section-title" style={{ fontSize: 16 }}>
              <span className="title-dot" /> جميع منشورات القناة
            </h3>
            <div className="toolbar">
              <span className="badge badge-gray">{num(posts.length)} منشور</span>
              <button className="btn btn-blue btn-sm" onClick={() => setSysOpen(true)} data-testid="admin-system-btn">
                <Icon name="shield" size={15} /> {STRINGS.systemMessage}
              </button>
            </div>
          </div>
          <div className="dash-list" data-testid="admin-posts">
            {[...posts].reverse().map((p) => (
              <div className="dash-row" key={p.id}>
                <span className={`type-pill ${p.type}`}>{p.type === 'signal' ? 'توصية' : p.type === 'text' ? 'رسالة' : p.type === 'target' ? 'حدث هدف' : 'نظام'}</span>
                <div className="dr-main">
                  <div className="dr-title">{postTitle(p)}</div>
                  <div className="dr-sub">
                    <span>{analystOf(p.authorId).name}</span>
                    <span className="num">{ago(p.at)}</span>
                    <TemplateChip template={p.template} />
                    {p.pinned && <span className="badge badge-gold" style={{ fontSize: 10.5, height: 20 }}>مثبتة</span>}
                    {hidden[p.id] && <span className="hidden-tag">مخفي عن المستخدمين</span>}
                    {p.type !== 'target' && <span className="num">{compact(displayCounts(baseOf(p.id), interactions[p.id]).total)} تفاعل</span>}
                  </div>
                </div>
                <div className="dr-actions">
                  <button className="btn btn-dark btn-sm" onClick={() => setBoostId(p.id)} data-testid={`admin-boost-${p.id}`}>
                    <Icon name="trendUp" size={14} /> Boost
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => useChannel.getState().togglePin(p.id, 'admin')} data-testid={`admin-pin-${p.id}`}>
                    <Icon name="pin" size={14} /> {p.pinned ? 'إلغاء التثبيت' : 'تثبيت'}
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => { useChannel.getState().hidePost(p.id, !hidden[p.id], 'admin'); toast(hidden[p.id] ? STRINGS.toasts.unhidden : STRINGS.toasts.hidden, '', 'success') }} data-testid={`admin-hide-${p.id}`}>
                    <Icon name={hidden[p.id] ? 'eye' : 'eyeOff'} size={14} /> {hidden[p.id] ? 'إظهار' : 'إخفاء'}
                  </button>
                  <button className="btn btn-red btn-sm" onClick={() => setDeleting(p.id)} data-testid={`admin-delete-${p.id}`}>
                    <Icon name="trash" size={14} /> حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>
      )}

      {tab === 'boosts' && (
        <>
          <section className="kpi-grid">
            {[
              { label: 'إعجابات مزودة', value: boosted.likes, icon: 'heart', cls: 'red' },
              { label: 'أخذوها (مزود)', value: boosted.took, icon: 'users', cls: 'blue' },
              { label: 'مشاهدات مزودة', value: boosted.views, icon: 'eye', cls: 'purple' },
              { label: 'تعليقات مزودة', value: boosted.comments, icon: 'msg', cls: 'amber' },
              { label: 'مشاركات مزودة', value: boosted.shares, icon: 'share', cls: 'green' },
              { label: 'متابعون مزودون', value: boosted.subscribers, icon: 'users', cls: 'gold' },
            ].map((k) => (
              <div className="kpi-card" key={k.label}>
                <div className="kpi-top">
                  <span className="kpi-label">{k.label}</span>
                  <span className={`stat-ico ${k.cls}`} style={{ width: 34, height: 34 }}>
                    <Icon name={k.icon} size={16} />
                  </span>
                </div>
                <div className="kpi-value num">{num(k.value)}</div>
              </div>
            ))}
          </section>
          <article className="card">
            <div className="section-head">
              <h3 className="section-title" style={{ fontSize: 16 }}>
                <span className="title-dot" /> المنشورات التي حصلت على Boost
              </h3>
              <span className="badge badge-gray">{num(boostedRows.length)} منشور</span>
            </div>
            {boostedRows.length === 0 && <p className="text-dim text-sm">لا توجد Boosts بعد — استخدم زر Boost في تبويب القناة.</p>}
            <div className="dash-list">
              {boostedRows.map((p) => {
                const b = interactions[p.id].boost
                return (
                  <div className="dash-row" key={p.id}>
                    <span className={`type-pill ${p.type}`}>{p.type}</span>
                    <div className="dr-main">
                      <div className="dr-title">{postTitle(p)}</div>
                      <div className="dr-sub num">
                        {b.likes > 0 && <span>+{num(b.likes)} إعجاب</span>}
                        {b.took > 0 && <span>+{num(b.took)} أخذوها</span>}
                        {b.views > 0 && <span>+{num(b.views)} مشاهدة</span>}
                        {b.comments > 0 && <span>+{num(b.comments)} تعليق</span>}
                        {b.shares > 0 && <span>+{num(b.shares)} مشاركة</span>}
                      </div>
                    </div>
                    <button className="btn btn-dark btn-sm" onClick={() => setBoostId(p.id)}>
                      <Icon name="edit" size={14} /> تعديل الـ Boost
                    </button>
                  </div>
                )
              })}
            </div>
          </article>
        </>
      )}

      {tab === 'fxlab' && <FxLab />}

      {tab === 'audit' && (
        <article className="card">
          <div className="section-head">
            <h3 className="section-title" style={{ fontSize: 16 }}>
              <span className="title-dot" /> سجل التدقيق — كل عملية Boost أو حذف أو تثبيت
            </h3>
          </div>
          <div data-testid="admin-audit">
            {audit.slice(0, 40).map((a) => (
              <div className="audit-mini" key={a.id}>
                <span className="act-ico badge-gold">
                  <Icon name={auditIcons[a.type] ?? 'shield'} size={15} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="text-sm fw-600">{a.action}</div>
                  <div className="text-dim text-xs num mt-4">
                    {a.actor} · {a.target}
                  </div>
                </div>
                <span className="text-dim text-xs" style={{ whiteSpace: 'nowrap' }}>
                  {ago(a.at)}
                </span>
              </div>
            ))}
          </div>
        </article>
      )}

      <BoostModal postId={boostId} onClose={() => setBoostId(null)} />
      <SystemMessageModal open={sysOpen} onClose={() => setSysOpen(false)} />
      <ConfirmDialog
        open={!!deleting}
        title={STRINGS.confirms.deleteTitle}
        body={STRINGS.confirms.deleteBody}
        danger
        onOk={() => {
          if (!deleting) return
          useChannel.getState().deletePost(deleting, 'admin')
          toast(STRINGS.toasts.deleted, '', 'success')
        }}
        onClose={() => setDeleting(null)}
        testId="confirm-delete-admin"
      />
    </main>
  )
}
