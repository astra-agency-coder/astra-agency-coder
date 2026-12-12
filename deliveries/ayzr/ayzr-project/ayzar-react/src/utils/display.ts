/* عدادات العرض: display = base + (تفاعل المستخدم) + boost
   — قاعدة البرومبت الصريحة للعدادات */
import type { BaseCounts, PostInteractions } from '@/types/channel'

export const ZERO: BaseCounts = { likes: 0, took: 0, views: 0, comments: 0, shares: 0 }

export interface DisplayCounts extends BaseCounts {
  total: number
}

export function displayCounts(base: BaseCounts | undefined, inter?: PostInteractions): DisplayCounts {
  const b = base ?? ZERO
  const u = inter?.user
  const bo = inter?.boost ?? ZERO
  const likes = b.likes + (u?.liked ? 1 : 0) + (bo.likes || 0)
  const took = b.took + (u?.took ? 1 : 0) + (bo.took || 0)
  const views = b.views + (bo.views || 0)
  const comments = b.comments + (inter?.userComments?.length || 0) + (bo.comments || 0)
  const shares = b.shares + (u?.shares || 0) + (bo.shares || 0)
  return { likes, took, views, comments, shares, total: likes + took + comments + shares }
}

/** مجموع قيم الـ Boost فقط (للإدارة — لا يظهر للمستخدم) */
export function sumBoost(interactions: Record<string, PostInteractions> | undefined, subscribersBoost = 0) {
  const out = { likes: 0, took: 0, views: 0, comments: 0, shares: 0, subscribers: subscribersBoost, total: subscribersBoost }
  if (!interactions) return out
  for (const v of Object.values(interactions)) {
    out.likes += v.boost.likes || 0
    out.took += v.boost.took || 0
    out.views += v.boost.views || 0
    out.comments += v.boost.comments || 0
    out.shares += v.boost.shares || 0
  }
  out.total += out.likes + out.took + out.views + out.comments + out.shares
  return out
}
