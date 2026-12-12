/* محرر المنشور — تعديل النص/القالب/التثبيت (المستخدم العادي لا يرى هذا شيئاً منه) */
import { useState } from 'react'
import type { ChannelPost, Role, TemplateId } from '@/types/channel'
import { useChannel } from '@/store/channelStore'
import { STRINGS } from '@/utils/strings'
import { Icon } from '@/utils/icons'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { TemplatePicker } from '@/components/channel/TemplatePicker'

export function PostEditorModal({ post, role, onClose }: { post: ChannelPost | null; role: Role; onClose: () => void }) {
  const toast = useToast()
  const [text, setText] = useState(post?.text ?? '')
  const [template, setTemplate] = useState<TemplateId>(post?.template ?? 'classic')
  const [pinned, setPinned] = useState(post?.pinned ?? false)

  if (!post) return null
  const isTextLike = post.type === 'text' || post.type === 'system'
  const actor = role === 'admin' ? ('admin' as const) : ('analyst' as const)

  const save = () => {
    const patch: { text?: string; template?: TemplateId; pinned?: boolean } = { template, pinned }
    if (isTextLike) patch.text = text.trim()
    useChannel.getState().editPost(post.id, patch, actor)
    toast(STRINGS.toasts.edited, '', 'success')
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`تعديل المنشور`}
      sub="تغيير القالب أو النص يُظهر علامة «تم التعديل» في القناة"
      testId="post-editor"
      foot={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            إلغاء
          </button>
          <button className="btn btn-gold" onClick={save} data-testid="editor-save">
            <Icon name="check" size={16} /> حفظ التعديل
          </button>
        </>
      }
    >
      {isTextLike && (
        <div className="field">
          <label className="field-label">نص الرسالة</label>
          <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} data-testid="editor-text" />
        </div>
      )}
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 12 }}>
        <div className="field" style={{ width: 200 }}>
          <label className="field-label">{STRINGS.templateLabel}</label>
          <TemplatePicker value={template} onChange={setTemplate} testId="editor-template" />
        </div>
        <label className="check-row" style={{ paddingBottom: 8 }}>
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} data-testid="editor-pinned" />
          <span className="check-box">
            <Icon name="check" size={12} />
          </span>
          تثبيت في رأس القناة
        </label>
      </div>
      <p className="preview-note" style={{ marginTop: 12 }}>
        <Icon name="info" size={13} /> المستخدم العادي لا يستطيع تغيير القالب — أدوات التحرير للمحلل والإدارة فقط.
      </p>
    </Modal>
  )
}
