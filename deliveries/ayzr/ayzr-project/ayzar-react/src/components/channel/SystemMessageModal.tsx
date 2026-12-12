/* رسالة نظام من الإدارة — تظهر بهدوء في القناة وتُسجل في Audit Log */
import { useState } from 'react'
import type { TemplateId } from '@/types/channel'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { useChannel } from '@/store/channelStore'
import { STRINGS } from '@/utils/strings'
import { Icon } from '@/utils/icons'
import { TemplatePicker } from './TemplatePicker'

export function SystemMessageModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast()
  const [text, setText] = useState('')
  const [template, setTemplate] = useState<TemplateId>('minimal')

  const send = () => {
    const t = text.trim()
    if (!t) return
    useChannel.getState().addSystemPost({ text: t, template, actor: 'admin' })
    toast(STRINGS.toasts.systemSent, '', 'success')
    setText('')
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={STRINGS.systemMessage}
      sub="تظهر بهدوق في التدفق بأسلوب مختلف — للاشتراكات والسياسات والتنبيهات الإدارية"
      foot={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            إلغاء
          </button>
          <button className="btn btn-blue" onClick={send} data-testid="sys-send">
            <Icon name="send" size={16} /> {STRINGS.send}
          </button>
        </>
      }
    >
      <div className="field">
        <label className="field-label">نص الرسالة</label>
        <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} placeholder="مثال: صيانة مجدولة اليوم الساعة 3 فجراً — قد تتأخر التحديثات لمدة 10 دقائق." data-testid="sys-text" />
      </div>
      <div className="field" style={{ marginTop: 12, maxWidth: 200 }}>
        <label className="field-label">{STRINGS.templateLabel}</label>
        <TemplatePicker value={template} onChange={setTemplate} testId="sys-template" />
      </div>
    </Modal>
  )
}
