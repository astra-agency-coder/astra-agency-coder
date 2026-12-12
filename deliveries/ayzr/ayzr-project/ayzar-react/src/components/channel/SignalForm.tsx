/* نموذج إنشاء/نشر توصية — نفس حقول النسخة الثابتة + قالب عرض + معاينة مباشرة */
import { useMemo, useState } from 'react'
import type { Signal, TemplateId } from '@/types/channel'
import { useChannel } from '@/store/channelStore'
import { price as fmtPrice } from '@/utils/format'
import { STRINGS } from '@/utils/strings'
import { useToast } from '@/components/ui/Toast'
import { TemplatePicker } from './TemplatePicker'
import { SignalPostCard } from './SignalPostCard'
import { PostToolsCtx, NOOP_TOOLS } from './PostToolsCtx'
import { Icon } from '@/utils/icons'

const PLANS: { id: string; label: string }[] = [
  { id: 'free', label: 'جميع المستخدمين (يشمل Free)' },
  { id: 'basic', label: 'Basic' },
  { id: 'silver', label: 'Silver' },
  { id: 'pro', label: 'Pro' },
  { id: 'premium', label: 'Premium' },
  { id: 'vip', label: 'VIP فقط' },
]

export interface PublishInput {
  signal: Signal
  template: TemplateId
  pinned: boolean
}

export function SignalForm({ onPublish, withPreview = false }: { onPublish: (input: PublishInput) => void; withPreview?: boolean }) {
  const toast = useToast()
  const [dir, setDir] = useState<'BUY' | 'SELL'>('BUY')
  const [entryType, setEntryType] = useState<'market' | 'pending'>('market')
  const [pendingType, setPendingType] = useState('Buy Limit')
  const [entry, setEntry] = useState('4250')
  const [sl, setSl] = useState('4230')
  const [tp1, setTp1] = useState('4270')
  const [tp2, setTp2] = useState('4290')
  const [tp3, setTp3] = useState('')
  const [analysis, setAnalysis] = useState('')
  const [audience, setAudience] = useState<string[]>(PLANS.map((p) => p.id))
  const [template, setTemplate] = useState<TemplateId>('gold')
  const [pinned, setPinned] = useState(false)

  const draft = useMemo<Signal | null>(() => {
    const e = Number(entry)
    const s = Number(sl)
    const tps = [tp1, tp2, tp3].map(Number).filter((v) => v > 0)
    if (!e || !s) return null
    return {
      id: 'preview',
      no: 0,
      analystId: 'a1',
      pair: 'XAUUSD',
      dir,
      entryType,
      pendingType: entryType === 'pending' ? pendingType : undefined,
      pendingPrice: entryType === 'pending' ? e : undefined,
      entry: e,
      sl: s,
      tps,
      current: e,
      status: 'active',
      createdAt: Date.now(),
      likes: 0,
      registered: 0,
      views: 0,
      audience,
      analysis: analysis || 'معاينة مباشرة — اكتب التحليل لرؤيته هنا كما سيظهر للمستخدمين.',
      updates: [{ at: Date.now(), type: 'info', text: 'معاينة قبل النشر' }],
      seed: 77,
    }
  }, [dir, entryType, pendingType, entry, sl, tp1, tp2, tp3, analysis, audience])

  const previewPost = useMemo(
    () => ({ id: 'preview', type: 'signal' as const, signalId: 'preview', authorId: 'a1', at: Date.now(), template, pinned: false, editedAt: null }),
    [template],
  )

  const publish = () => {
    const e = Number(entry)
    const s = Number(sl)
    const tps = [tp1, tp2, tp3].map(Number).filter((v) => v > 0)
    const a = analysis.trim()
    if (!e || !s || !tps.length || !a || !audience.length) {
      toast(STRINGS.toasts.completeRequired, 'الدخول والوقف وهدف واحد وتحليل واختيار جمهور مطلوبة.', 'error')
      return
    }
    if ((dir === 'BUY' && s >= e) || (dir === 'SELL' && s <= e)) {
      toast(dir === 'BUY' ? STRINGS.toasts.slInvalidBuy : STRINGS.toasts.slInvalidSell, '', 'error')
      return
    }
    const signals = useChannel.getState().signals
    const no = Math.max(...signals.map((x) => x.no)) + 1
    const signal: Signal = {
      id: `s-${no}`,
      no,
      analystId: 'a1',
      pair: 'XAUUSD',
      dir,
      entryType,
      pendingType: entryType === 'pending' ? pendingType : undefined,
      pendingPrice: entryType === 'pending' ? e : undefined,
      entry: e,
      sl: s,
      tps,
      current: e,
      status: 'active',
      createdAt: Date.now(),
      likes: 0,
      registered: 0,
      views: 0,
      audience: [...audience],
      analysis: a,
      updates: [{ at: Date.now(), type: 'info', text: 'بدء التوصية — الدخول بالسعر الحالي متاح الآن.' }],
      seed: Math.floor(Math.random() * 900) + 100,
    }
    onPublish({ signal, template, pinned })
    setAnalysis('')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
        <div className="field">
          <label className="field-label">اتجاه الصفقة <span className="req">*</span></label>
          <select className="select" value={dir} onChange={(e) => setDir(e.target.value as 'BUY' | 'SELL')} data-testid="sf-dir">
            <option value="BUY">شراء BUY</option>
            <option value="SELL">بيع SELL</option>
          </select>
        </div>
        <div className="field">
          <label className="field-label">نوع الدخول</label>
          <select className="select" value={entryType} onChange={(e) => setEntryType(e.target.value as 'market' | 'pending')} data-testid="sf-type">
            <option value="market">دخول مباشر Market</option>
            <option value="pending">أمر معلق Pending</option>
          </select>
        </div>
        {entryType === 'pending' && (
          <div className="field">
            <label className="field-label">نوع الأمر المعلق</label>
            <select className="select" value={pendingType} onChange={(e) => setPendingType(e.target.value)}>
              <option>Buy Limit</option>
              <option>Sell Limit</option>
              <option>Buy Stop</option>
              <option>Sell Stop</option>
            </select>
          </div>
        )}
        <div className="field">
          <label className="field-label">سعر الدخول <span className="req">*</span></label>
          <input className="input num" type="number" step="0.01" value={entry} onChange={(e) => setEntry(e.target.value)} data-testid="sf-entry" />
        </div>
        <div className="field">
          <label className="field-label">وقف الخسارة <span className="req">*</span></label>
          <input className="input num" type="number" step="0.01" value={sl} onChange={(e) => setSl(e.target.value)} data-testid="sf-sl" />
        </div>
        <div className="field">
          <label className="field-label">الهدف الأول</label>
          <input className="input num" type="number" step="0.01" value={tp1} onChange={(e) => setTp1(e.target.value)} />
        </div>
        <div className="field">
          <label className="field-label">الهدف الثاني</label>
          <input className="input num" type="number" step="0.01" value={tp2} onChange={(e) => setTp2(e.target.value)} />
        </div>
        <div className="field">
          <label className="field-label">الهدف الثالث (اختياري)</label>
          <input className="input num" type="number" step="0.01" value={tp3} onChange={(e) => setTp3(e.target.value)} placeholder="—" />
        </div>
        <div className="field" style={{ gridColumn: '1 / -1' }}>
          <label className="field-label">وصف التحليل <span className="req">*</span></label>
          <textarea className="textarea" value={analysis} onChange={(e) => setAnalysis(e.target.value)} placeholder="اكتب التحليل: البنية السعرية، مناطق الدعم والمقاومة، ومبررات الدخول..." data-testid="sf-analysis" />
        </div>
        <div className="field" style={{ gridColumn: '1 / -1' }}>
          <label className="field-label">الجمهور المستهدف — من يرى هذه التوصية؟ <span className="req">*</span></label>
          <div className="audience-grid">
            {PLANS.map((p) => (
              <label key={p.id} className="check-row">
                <input
                  type="checkbox"
                  checked={audience.includes(p.id)}
                  onChange={(e) => setAudience((xs) => (e.target.checked ? [...xs, p.id] : xs.filter((x) => x !== p.id)))}
                />
                <span className="check-box">
                  <Icon name="check" size={12} />
                </span>
                {p.label}
              </label>
            ))}
          </div>
          {/* ⚠️ الإنتاج: التحقق من صلاحية المشاهدة يُطبق في الخادم وليس في الواجهة فقط */}
          <span className="field-hint">التحقق النهائي من الصلاحية يتم في الخادم — هذه القائمة تحدد الجمهور المستهدف.</span>
        </div>
        <div className="field" style={{ gridColumn: 'span 2' }}>
          <label className="field-label">{STRINGS.templateLabel}</label>
          <TemplatePicker value={template} onChange={setTemplate} testId="sf-template" />
        </div>
        <div className="field" style={{ gridColumn: 'span 2', flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 12 }}>
          <label className="check-row">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
            <span className="check-box">
              <Icon name="check" size={12} />
            </span>
            تثبيت في رأس القناة
          </label>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn btn-gold" onClick={publish} data-testid="sf-publish">
          <Icon name="send" size={17} /> نشر التوصية في القناة الآن
        </button>
        <span className="preview-note">
          <Icon name="info" size={13} /> النشر فوري — يظهر في كل التبويبات المفتوحة على القناة (BroadcastChannel) مع إشعار وتوصية جديدة في التدفق
        </span>
      </div>

      {withPreview && draft && (
        <div>
          <div className="section-head" style={{ marginTop: 6 }}>
            <h3 className="section-title" style={{ fontSize: 15 }}>
              <span className="title-dot" /> معاينة مباشرة قبل النشر
            </h3>
            <span className="tpl-chip">{STRINGS.templates[template]}</span>
          </div>
          <div style={{ opacity: 0.92 }}>
            <PostToolsCtx.Provider value={NOOP_TOOLS}>
              <SignalPostCard post={previewPost} signal={draft} isNew={false} entryAnim={false} />
            </PostToolsCtx.Provider>
          </div>
          <div className="preview-note" style={{ marginTop: 8 }}>
            سعر الدخول {fmtPrice(draft.entry)} — وقف {fmtPrice(draft.sl)} — الأهداف {draft.tps.map((t) => fmtPrice(t)).join(' · ')}
          </div>
        </div>
      )}
    </div>
  )
}
