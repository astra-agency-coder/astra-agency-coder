/* أدوات الناشر — تظهر عند التحويم فوق المنشور (محلل/إدارة فقط، ولا شيء للمستخدم) */
import type { ChannelPost } from '@/types/channel'
import { Icon } from '@/utils/icons'
import { STRINGS } from '@/utils/strings'
import { usePostTools } from './PostToolsCtx'

export function PostHoverTools({ post }: { post: ChannelPost }) {
  const tools = usePostTools()
  if (!tools.canManage) return null
  const canBoost = tools.canBoostThis(post.id, post.authorId)
  return (
    <div className="ch-hover" onClick={(e) => e.stopPropagation()}>
      {canBoost && (
        <button className="icon-btn" title={STRINGS.boostAction} aria-label={STRINGS.boostAction} data-testid={`boost-${post.id}`} onClick={() => tools.onBoost(post.id)}>
          <Icon name="trendUp" size={15} />
        </button>
      )}
      <button className="icon-btn" title={STRINGS.editAction} aria-label={STRINGS.editAction} data-testid={`edit-${post.id}`} onClick={() => tools.onEdit(post.id)}>
        <Icon name="edit" size={15} />
      </button>
      <button className="icon-btn" title={post.pinned ? STRINGS.unpinAction : STRINGS.pinAction} aria-label={post.pinned ? STRINGS.unpinAction : STRINGS.pinAction} data-testid={`pin-${post.id}`} onClick={() => tools.onTogglePin(post.id)}>
        <Icon name="pin" size={15} />
      </button>
      {tools.isAdmin && (
        <button className="icon-btn" title={STRINGS.hideAction} aria-label={STRINGS.hideAction} data-testid={`hide-${post.id}`} onClick={() => tools.onHide(post.id)}>
          <Icon name="eyeOff" size={15} />
        </button>
      )}
      <button className="icon-btn" title={STRINGS.deleteAction} aria-label={STRINGS.deleteAction} data-testid={`delete-${post.id}`} style={{ color: 'var(--red-2)' }} onClick={() => tools.onDelete(post.id)}>
        <Icon name="trash" size={15} />
      </button>
    </div>
  )
}
