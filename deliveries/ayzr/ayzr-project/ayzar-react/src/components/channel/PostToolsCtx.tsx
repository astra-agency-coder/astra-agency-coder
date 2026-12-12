/* سياق أدوات المنشور — يوحد المسميات بين الصفحات ويحافظ على ثبات المراجع (memo) */
import { createContext, useContext } from 'react'

export interface PostTools {
  /** محلل أو إدارة — يرى أدوات التحرير */
  canManage: boolean
  isAdmin: boolean
  /** المحلل يعزز منشوراته فقط، الإدارة أي منشور */
  canBoostThis(postId: string, authorId: string): boolean
  onEdit(postId: string): void
  onDelete(postId: string): void
  onTogglePin(postId: string): void
  onBoost(postId: string): void
  onHide(postId: string): void
  onDetails(signalId: string): void
  onOpenComments(postId: string): void
}

export const NOOP_TOOLS: PostTools = {
  canManage: false,
  isAdmin: false,
  canBoostThis: () => false,
  onEdit: () => {},
  onDelete: () => {},
  onTogglePin: () => {},
  onBoost: () => {},
  onHide: () => {},
  onDetails: () => {},
  onOpenComments: () => {},
}

export const PostToolsCtx = createContext<PostTools>(NOOP_TOOLS)
export const usePostTools = () => useContext(PostToolsCtx)
