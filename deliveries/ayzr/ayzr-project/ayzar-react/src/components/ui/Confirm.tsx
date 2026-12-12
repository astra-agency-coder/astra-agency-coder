/* نافذة تأكيد — بديل AYZR.ui.confirm */
import { Modal } from './Modal'
import { STRINGS } from '@/utils/strings'

export function ConfirmDialog({
  open,
  title,
  body,
  danger = false,
  okLabel,
  onOk,
  onClose,
  testId,
}: {
  open: boolean
  title: string
  body: React.ReactNode
  danger?: boolean
  okLabel?: string
  onOk: () => void
  onClose: () => void
  testId?: string
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      testId={testId}
      foot={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            إلغاء
          </button>
          <button
            className={`btn ${danger ? 'btn-red' : 'btn-gold'}`}
            data-testid={testId ? `${testId}-ok` : undefined}
            onClick={() => {
              onClose()
              onOk()
            }}
          >
            {okLabel ?? STRINGS.confirms.ok}
          </button>
        </>
      }
    >
      <div className="text-muted" style={{ lineHeight: 1.9 }}>
        {body}
      </div>
    </Modal>
  )
}
