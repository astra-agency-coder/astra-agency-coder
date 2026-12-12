/* ============================================================
   مختبر الأصوات والحركات (FX Lab)
   - لتجربة كل صوت وحركة فوراً من لوحة الإدارة أو لوحة المحلل
   - يدعم التحكم بمستوى الصوت + معاينة بصرية فورية + وصف كل تأثير
   ============================================================ */
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSound } from '@/hooks/useSound'
import { confettiBurst, prefersReducedMotion, vibrate } from '@/utils/fx'
import { Icon, type IconName } from '@/utils/icons'
import { playSound, type SoundName } from '@/utils/sound'
import { GoldSweep } from './GoldSweep'
import { Particles } from './Particles'
import { CountUp } from './CountUp'

interface FxItem {
  id: SoundName
  label: string
  btnCls: string
  icon: IconName
  desc: string
  badge: string
}

const FX_ITEMS: FxItem[] = [
  {
    id: 'tp1',
    label: 'TP1',
    btnCls: 'btn-green',
    icon: 'target',
    badge: '+100% · +20 نقطة',
    desc: 'نغمة صاعدة قصيرة (Coin/Chime) + نبضة خضراء + 20 جزيء ذهبي + عد تصاعدي للنسبة.',
  },
  {
    id: 'tp2',
    label: 'TP2',
    btnCls: 'btn-gold',
    icon: 'target',
    badge: '+200% · +40 نقطة',
    desc: 'نغمة احتفالية ثلاثية + توهج ذهبي + 50 جزيء + علامات «+» متطايرة + Gold Sweep.',
  },
  {
    id: 'tp3',
    label: 'TP3',
    btnCls: 'btn-gold',
    icon: 'trophy',
    badge: '+320% · +64 نقطة',
    desc: 'فانفير احتفالي أطول + Trophy Bounce + 100 Confetti + Flash ذهبي + اهتزاز Haptic خفيف.',
  },
  {
    id: 'sl',
    label: 'SL',
    btnCls: 'btn-red',
    icon: 'alert',
    badge: '-100% · وقف الخسارة',
    desc: 'نغمة تحذير منخفضة + نبضة حمراء + Shake خفيف + إطار أحمر بدون Confetti.',
  },
  {
    id: 'entry',
    label: 'Entry',
    btnCls: 'btn-blue',
    icon: 'send',
    badge: 'تفعيل الدخول',
    desc: 'Ping قصير + نبضة زرقاء + إطار مضيء لتفعيل الأمر المعلق.',
  },
  {
    id: 'signal',
    label: 'New Signal',
    btnCls: 'btn-outline-gold',
    icon: 'trend',
    badge: 'توصية جديدة XAUUSD',
    desc: 'نغمة إشعار خفيف + Slide-in أنيق + Gold Sweep عابر للبطاقة.',
  },
  {
    id: 'like',
    label: 'Like',
    btnCls: 'btn-dark',
    icon: 'heart',
    badge: 'إعجاب +1',
    desc: 'نقرة قلب صاعدة + Heart Pop + 7 جزيئات صغيرة + Count Roll.',
  },
  {
    id: 'take',
    label: 'Take',
    btnCls: 'btn-dark',
    icon: 'check',
    badge: 'أخذت التوصية',
    desc: 'تأكيد مزدوج + رسم SVG Checkmark + Count Roll.',
  },
  {
    id: 'boost',
    label: 'Boost',
    btnCls: 'btn-dark',
    icon: 'trendUp',
    badge: '+100 تفاعل',
    desc: 'وميض صاعد + Burst ذهبي خفيف + تدحرج أرقام المعاينة.',
  },
]

export function FxLab({ compact = false }: { compact?: boolean }) {
  const sfx = useSound()
  const [active, setActive] = useState<FxItem>(FX_ITEMS[0])
  const [runKey, setRunKey] = useState(0)
  const [previewCount, setPreviewCount] = useState(128)
  const reduced = prefersReducedMotion()

  const trigger = (item: FxItem) => {
    setActive(item)
    setRunKey((k) => k + 1)

    if (!sfx.muted && !document.hidden && sfx.volume > 0) {
      playSound(item.id)
    }

    if (item.id === 'tp1') confettiBurst('tp1')
    else if (item.id === 'tp2') confettiBurst('tp2')
    else if (item.id === 'tp3') {
      confettiBurst('tp3')
      vibrate([60, 40, 60])
    } else if (item.id === 'boost') {
      confettiBurst('boost')
      setPreviewCount((c) => c + 100)
    } else if (item.id === 'like' || item.id === 'take') {
      setPreviewCount((c) => c + 1)
    }
  }

  const previewCardClass = () => {
    if (active.id === 'tp1') return 'ch-target tg-1 fx-pulse-green'
    if (active.id === 'tp2') return 'ch-target tg-2 fx-glow-gold'
    if (active.id === 'tp3') return 'ch-target tg-3 fx-glow-gold fx-flash'
    if (active.id === 'sl') return 'ch-target tg-sl fx-pulse-red fx-shake'
    if (active.id === 'entry') return 'ch-target tg-entry fx-pulse-blue'
    if (active.id === 'signal') return 'tpl-gold fx-signal'
    return 'tpl-classic'
  }

  return (
    <article className="card fx-lab-card" data-testid="fx-lab">
      <div className="section-head">
        <div>
          <h3 className="section-title" style={{ fontSize: compact ? 15 : 16 }}>
            <span className="title-dot" /> مختبر الأصوات والحركات (FX Lab)
          </h3>
          <p className="text-dim text-xs mt-4">
            جرّب كل صوت وحركة فوراً بدون انتظار صفقة حقيقية
            {reduced ? ' · وضع تقليل الحركة (Reduced Motion) مفعّل' : ''}
          </p>
        </div>
        <div className="fx-lab-audio">
          <button
            type="button"
            className={`btn btn-sm ${sfx.muted ? 'btn-red' : 'btn-ghost'}`}
            onClick={() => sfx.toggleMute()}
            data-testid="fxlab-mute"
            aria-pressed={sfx.muted}
          >
            <Icon name={sfx.muted ? 'volumeOff' : 'volume'} size={15} />
            {sfx.muted ? 'مكتوم' : 'الصوت مفعّل'}
          </button>
          <label className="fx-vol-wrap" title="مستوى الصوت">
            <span className="text-xs text-dim num">{Math.round(sfx.volume * 100)}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(sfx.volume * 100)}
              onChange={(e) => sfx.setVolume(Number(e.target.value) / 100)}
              aria-label="مستوى الصوت"
              className="fx-vol-slider"
              data-testid="fxlab-volume"
            />
          </label>
        </div>
      </div>

      <div className={`fx-lab-grid ${compact ? 'is-compact' : ''}`}>
        {FX_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`btn btn-sm ${item.btnCls} ${active.id === item.id && runKey > 0 ? 'fx-btn-active' : ''}`}
            onClick={() => trigger(item)}
            data-testid={`fxlab-btn-${item.id}`}
          >
            <Icon name={item.icon} size={14} />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className="fx-lab-stage" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${active.id}-${runKey}`}
            className={`ch-post fx-lab-preview ${previewCardClass()}`}
            initial={
              reduced
                ? { opacity: 1 }
                : active.id === 'tp3'
                  ? { opacity: 0, scale: 0.9 }
                  : active.id === 'signal'
                    ? { opacity: 0, y: 14 }
                    : { opacity: 0.7, scale: 0.98 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {(active.id === 'tp2' || active.id === 'signal') && runKey > 0 && <GoldSweep triggerKey={runKey} />}
            {active.id === 'tp2' && runKey > 0 && !reduced && (
              <>
                <span className="tg-plus" style={{ top: 10, insetInlineStart: '35%' }}>+</span>
                <span className="tg-plus" style={{ top: 22, insetInlineStart: '65%', animationDelay: '.16s' }}>+</span>
              </>
            )}

            <div className="tg-wrap" style={{ marginTop: 0 }}>
              <div className={`tg-ico ${active.id === 'tp3' && runKey > 0 ? 'fx-trophy' : ''}`} style={{ position: 'relative' }}>
                <Icon name={active.icon} size={22} />
                {(active.id === 'like' || active.id === 'boost') && runKey > 0 && <Particles triggerKey={runKey} count={7} />}
              </div>
              <div className="tg-main">
                <div className="flex items-center gap-8" style={{ flexWrap: 'wrap' }}>
                  <span className="tg-title" style={{ fontSize: 15 }}>{active.label}</span>
                  <span className="tg-chip pct num">{active.badge}</span>
                  {(active.id === 'like' || active.id === 'take' || active.id === 'boost') && (
                    <span className="badge badge-gold num">
                      <CountUp value={previewCount} />
                    </span>
                  )}
                  {(active.id === 'tp1' || active.id === 'tp2' || active.id === 'tp3') && (
                    <span className="badge badge-green num">
                      +<CountUp key={runKey} value={active.id === 'tp1' ? 100 : active.id === 'tp2' ? 200 : 320} fromZero />%
                    </span>
                  )}
                </div>
                <p className="text-dim text-xs mt-6" style={{ lineHeight: 1.7 }} data-testid="fxlab-desc">
                  {active.desc}
                </p>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </article>
  )
}
