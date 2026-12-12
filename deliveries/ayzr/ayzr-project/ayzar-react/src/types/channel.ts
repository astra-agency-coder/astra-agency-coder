/* ============================================================
   AYZR React — نماذج البيانات الأساسية للقناة
   (مطابقة لنموذج البرومبت: posts / engagement / boost)
   ============================================================ */

export type Role = 'user' | 'analyst' | 'admin'
export type PostType = 'signal' | 'text' | 'target' | 'system'
/** 1 | 2 | 3 أهداف — أو 'sl' وقف الخسارة — أو 'entry' تفعيل الدخول */
export type TargetIndex = 1 | 2 | 3 | 'sl' | 'entry'
export type TemplateId = 'classic' | 'gold' | 'celebration' | 'alert' | 'glass' | 'minimal'
export type SignalStatus = 'active' | 'completed' | 'partially' | 'cancelled' | 'scheduled' | 'draft'
export type Dir = 'BUY' | 'SELL'

export interface SignalUpdate {
  at: number
  type: 'info' | 'success' | 'warning' | 'danger'
  text: string
}

export interface Signal {
  id: string
  no: number
  analystId: string
  pair: string
  dir: Dir
  entryType: 'market' | 'pending'
  pendingType?: string
  pendingPrice?: number
  entry: number
  sl: number
  tps: number[]
  current?: number
  status: SignalStatus
  createdAt: number
  closedAt?: number
  likes: number
  registered: number
  views: number
  gain?: number
  audience: string[]
  analysis: string
  updates: SignalUpdate[]
  seed: number
  scheduledFor?: number | null
}

export interface ChannelPost {
  id: string
  type: PostType
  signalId?: string
  authorId: string
  at: number
  template: TemplateId
  pinned: boolean
  editedAt?: number | null
  text?: string
  image?: string
  targetIndex?: TargetIndex
  meta?: Record<string, unknown>
}

export interface BaseCounts {
  likes: number
  took: number
  views: number
  comments: number
  shares: number
}

export interface UserFlags {
  liked: boolean
  saved: boolean
  took: boolean
  /** عدد مرات المشاركة (Share ليس Toggle) */
  shares: number
}

/** boost = زيادة عرض/تسويق من المحلل أو الإدارة — لا يظهر للمستخدم النهائي */
export type BoostCounts = BaseCounts

export interface PostInteractions {
  user: UserFlags
  boost: BoostCounts
  userComments?: string[]
}

export interface AuditEntry {
  id: string
  actor: string
  action: string
  target: string
  at: number
  type: string
}

export interface ChannelInfo {
  id: string
  name: string
  analystId: string
  subscribers: number
}

export interface Analyst {
  id: string
  name: string
  title: string
  verified: boolean
  winRate: number
  signals: number
  gain: number
  planBadge: string
  bio: string
}

export interface BoostPatch extends Partial<BaseCounts> {
  subscribers?: number
}

export type BoostMode = 'add' | 'set'
