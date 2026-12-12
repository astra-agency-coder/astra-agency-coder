/* الـ Composer — للمحلل/الإدارة فقط:
   نص + قالب + صورة + إرسال (Press + Morph) + "نشر توصية" + رسالة نظام (للإدارة) */
import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { Role, TemplateId } from '@/types/channel'
import { useChannel } from '@/store/channelStore'
import { prefersReducedMotion } from '@/utils/fx'
import { STRINGS } from '@/utils/strings'
import { Icon } from '@/utils/icons'
import { useToast } from '@/components/ui/Toast'
import { TemplatePicker } from './TemplatePicker'
import { SignalForm, type PublishInput } from './SignalForm'
import { SystemMessageModal } from './SystemMessageModal'
import { Modal } from '@/components/ui/Modal'

export function Composer({ role }: { role: Role }) {
  const toast = useToast()
  const [text, setText] = useState('')
  const [template, setTemplate] = useState<TemplateId>('classic')
  const [image, setImage] = useState<string | undefined>()
  const [signalOpen, setSignalOpen] = useState(false)
  const [sysOpen, setSysOpen] = useState(false)
  const [sentPulse, setSentPulse] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const taRef = useRef<HTMLTextAreaElement>(null)
  const reduced = prefersReducedMotion()

  if (role === 'user') {
    return (
      <div className="ch-composer" data-testid="watch-bar">
        <div className="ch-watch">
          <Icon name="eye" size={15} /> {STRINGS.watchOnly}
        </div>
      </div>
    )
  }

  const autosize = () => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = Math.min(120, ta.scrollHeight) + 'px'
  }

  const send = () => {
    const t = text.trim()
    if (!t) return
    useChannel.getState().addTextPost({ text: t, template, image, actor: role === 'admin' ? 'admin' : 'analyst' })
    setSentPulse((k) => k + 1)
    toast(STRINGS.toasts.published, 'الرسالة ظاهرة الآن في كل التبويبات المفتوحة على القناة.', 'success')
    setText('')
    setImage(undefined)
    autosize()
  }

  const attach = (file: File | undefined) => {
    if (!file) return
    if (file.size > 500 * 1024) {
      toast(STRINGS.toasts.imageTooLarge, '', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setImage(String(reader.result))
    reader.readAsDataURL(file)
  }

  const publishSignal = (input: PublishInput) => {
    useChannel.getState().addSignalPost(input.signal, { template: input.template, pinned: input.pinned, actor: role === 'admin' ? 'admin' : 'analyst' })
    setSignalOpen(false)
    toast(`تم نشر التوصية #${input.signal.no}`, 'ظاهرة الآن للجمهور المحدد مع حدث "توصية جديدة" في كل التبويبات.', 'success')
  }

  const ready = !!text.trim()

  return (
    <>
      <div className="ch-composer" data-testid="composer">
        <div className="ch-composer-box">
          {image && (
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <img src={image} alt="معاينة المرفق" style={{ maxHeight: 110, borderRadius: 10, border: '1px solid var(--border)' }} data-testid="composer-image-preview" />
              <button className="icon-btn" style={{ position: 'absolute', top: 4, insetInlineStart: 4, background: 'var(--bg-4)' }} aria-label={STRINGS.toasts.imageRemoved} onClick={() => setImage(undefined)}>
                <Icon name="x" size={14} />
              </button>
            </div>
          )}
          <div className="ch-composer-main">
            <textarea
              ref={taRef}
              className="input"
              rows={1}
              placeholder={STRINGS.composerPlaceholder}
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                autosize()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send()
                }
              }}
              data-testid="composer-input"
              aria-label={STRINGS.composerPlaceholder}
            />
            <motion.button
              className="btn btn-gold btn-sm"
              onClick={send}
              disabled={!ready}
              data-testid="composer-send"
              aria-label={STRINGS.send}
              whileTap={reduced || !ready ? undefined : { scale: 0.9 }}
              animate={
                reduced
                  ? undefined
                  : sentPulse > 0
                    ? { scale: [1, 1.12, 1] }
                    : ready
                      ? { scale: 1 }
                      : { scale: 0.96 }
              }
              transition={{ duration: 0.2 }}
            >
              <Icon name="send" size={16} />
            </motion.button>
          </div>
          <div className="ch-composer-tools">
            <TemplatePicker value={template} onChange={setTemplate} testId="composer-template" />
            <button className="icon-btn" title={STRINGS.attachImage} aria-label={STRINGS.attachImage} onClick={() => fileRef.current?.click()} data-testid="composer-attach">
              <Icon name="image" size={17} />
            </button>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => attach(e.target.files?.[0])} />
            <button className="btn btn-outline-gold btn-sm" onClick={() => setSignalOpen(true)} data-testid="composer-publish-signal">
              <Icon name="trend" size={15} /> {STRINGS.publishSignal}
            </button>
            {role === 'admin' && (
              <button className="btn btn-dark btn-sm" onClick={() => setSysOpen(true)} data-testid="composer-system">
                <Icon name="shield" size={15} /> {STRINGS.systemMessage}
              </button>
            )}
            <span className="preview-note" style={{ marginInlineStart: 'auto' }}>
              <Icon name="info" size={13} /> النشر فوري — يظهر في كل التبويبات المفتوحة على القناة
            </span>
          </div>
        </div>
      </div>

      <Modal
        open={signalOpen}
        onClose={() => setSignalOpen(false)}
        lg
        title={STRINGS.publishSignal}
        sub="السوق: XAUUSD فقط — تُنشر في القناة فوراً مع تحديد الجمهور والقالب"
      >
        <SignalForm onPublish={publishSignal} />
      </Modal>
      <SystemMessageModal open={sysOpen} onClose={() => setSysOpen(false)} />
    </>
  )
}
