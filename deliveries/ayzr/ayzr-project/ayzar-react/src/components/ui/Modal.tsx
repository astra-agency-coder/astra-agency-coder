/* نافذة منبثقة — بديل AYZR.ui.modal في React (بدون alert/confirm أصلية) */
import { useEffect, type ReactNode } from 'react'
import { Icon } from '@/utils/icons'

export function Modal({
  open,
  onClose,
  title,
  sub,
  children,
  foot,
  lg = false,
  testId,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  sub?: ReactNode
  children: ReactNode
  foot?: ReactNode
  lg?: boolean
  testId?: string
}) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className="modal-scrim show"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className={`modal${lg ? ' modal-lg' : ''}`} role="dialog" aria-modal="true" data-testid={testId} style={{ animation: 'chIn .22s ease' }}>
        <div className="modal-head">
          <div>
            <div className="modal-title">{title}</div>
            {sub ? <div className="text-dim text-sm mt-4">{sub}</div> : null}
          </div>
          <button className="icon-btn" aria-label="إغلاق" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {foot ? <div className="modal-foot">{foot}</div> : null}
      </div>
    </div>
  )
}
