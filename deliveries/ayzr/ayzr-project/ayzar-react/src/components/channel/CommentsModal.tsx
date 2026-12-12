/* نافذة التعليقات — تعليقات تجريبية ثابتة + تعليقات المستخدم (تُحفظ) */
import { useState } from 'react'
import { baseOf, interOf, useChannel } from '@/store/channelStore'
import { displayCounts } from '@/utils/display'
import { num } from '@/utils/format'
import { STRINGS } from '@/utils/strings'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { Avatar } from '@/components/ui/primitives'
import { Icon } from '@/utils/icons'
import { clock } from '@/utils/format'

const POOL = [
  { name: 'خالد العتيبي', text: 'التزام ممتاز بإدارة المخاطر — دخلت بنصف الحجم كما نصحت.' },
  { name: 'نورة القحطاني', text: 'أفضل قناة توصيات تابعتها، التحديثات تصل لحظياً فعلاً.' },
  { name: 'فيصل الدوسري', text: 'سؤال: هل نؤمّن الأرباح جزئياً عند TP1؟' },
  { name: 'سارة العمري', text: 'وصلني التحديد قبل الحركة بدقائق — شكراً للفريق.' },
  { name: 'عبدالله الشمري', text: 'الشرح واضح جداً حتى للمبتدئين مثلي.' },
  { name: 'دانة الحربي', text: 'تحقق الهدف الأول بالفعل ✅ متابعة للهدف الثاني.' },
]

function demoCommentsFor(postId: string) {
  const h = postId.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const start = h % 4
  return [POOL[start % POOL.length], POOL[(start + 1) % POOL.length], POOL[(start + 2) % POOL.length]]
}

export function CommentsModal({ postId, onClose }: { postId: string | null; onClose: () => void }) {
  const toast = useToast()
  const [text, setText] = useState('')
  const inter = useChannel((s) => (postId ? s.interactions[postId] : undefined))
  if (!postId) return null
  const c = displayCounts(baseOf(postId), inter)
  const mine = interOf(useChannel.getState(), postId).userComments ?? []

  const send = () => {
    const t = text.trim()
    if (!t) return
    useChannel.getState().addComment(postId, t)
    setText('')
    toast(STRINGS.toasts.commentAdded, '', 'success')
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`${STRINGS.comments} (${num(c.comments)})`}
      testId="comments-modal"
      foot={
        <div style={{ display: 'flex', gap: 8, width: '100%' }}>
          <input
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={STRINGS.addComment}
            data-testid="comment-input"
            onKeyDown={(e) => {
              if (e.key === 'Enter') send()
            }}
          />
          <button className="btn btn-gold" onClick={send} data-testid="comment-send">
            <Icon name="send" size={16} />
          </button>
        </div>
      }
    >
      <div className="comments-list">
        {demoCommentsFor(postId).map((cm, i) => (
          <div className="comment-row" key={`d${i}`}>
            <Avatar name={cm.name} size="sm" />
            <div style={{ minWidth: 0 }}>
              <div className="comment-bubble">
                <b style={{ fontSize: 12.5 }}>{cm.name}</b>
                <div className="text-sm">{cm.text}</div>
              </div>
              <div className="comment-time">تعليق تجريبي (Demo Data)</div>
            </div>
          </div>
        ))}
        {mine.map((t, i) => (
          <div className="comment-row" key={`u${i}`}>
            <Avatar name="أحمد محمد" size="sm" />
            <div style={{ minWidth: 0 }}>
              <div className="comment-bubble">
                <b style={{ fontSize: 12.5 }}>أحمد محمد</b>
                <div className="text-sm">{t}</div>
              </div>
              <div className="comment-time">{clock(Date.now())}</div>
            </div>
          </div>
        ))}
        {c.comments === 0 && mine.length === 0 && <p className="text-dim text-sm">{STRINGS.noComments}</p>}
      </div>
    </Modal>
  )
}
