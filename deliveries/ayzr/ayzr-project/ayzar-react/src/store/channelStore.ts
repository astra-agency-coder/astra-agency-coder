/* ============================================================
   AYZR Channel Store — Zustand + persist
   - الحالة المحفوظة (user flags + boosts + posts + audit + muted)
     تُخزَّن داخل ayzar_state_v1.channelState لتحافظ على حالة
     النسخة الثابتة المجاورة (theme/plan/likes...) دون حذفها.
   - عدادات القاعدة base لا تُحفظ أبداً → لا تضاعف عند التحديث.
   - كل تعديل يبثّ حدث مزامنة لتبويبات القناة الأخرى.
   ============================================================ */
import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import {
  migrateUserFlags,
  seedAudit,
  seedBase,
  seedChannel,
  seedPosts,
  seedSignals,
  signalOf as seedSignalOf,
} from '@/data/seed'
import type {
  AuditEntry,
  BaseCounts,
  BoostCounts,
  BoostMode,
  BoostPatch,
  ChannelInfo,
  ChannelPost,
  PostInteractions,
  Signal,
  TargetIndex,
  TemplateId,
  UserFlags,
} from '@/types/channel'
import { publishChange } from '@/utils/broadcast'
import { ZERO } from '@/utils/display'
import { price as fmtPrice } from '@/utils/format'
import { STRINGS } from '@/utils/strings'

const ROOT_KEY = 'ayzar_state_v1'
const SLICE_KEY = 'channelState'

/* تخزين متداخل: يقرأ/يكتب فقط المفتاح channelState داخل ayzr_state_v1 */
const ayzrStorage: StateStorage = {
  getItem: () => {
    try {
      const root = JSON.parse(localStorage.getItem(ROOT_KEY) || '{}')
      return root[SLICE_KEY] != null ? JSON.stringify(root[SLICE_KEY]) : null
    } catch {
      return null
    }
  },
  setItem: (_name, value: string) => {
    let root: Record<string, unknown> = {}
    try {
      root = JSON.parse(localStorage.getItem(ROOT_KEY) || '{}')
    } catch {
      root = {}
    }
    try {
      root[SLICE_KEY] = JSON.parse(value)
    } catch {
      return
    }
    try {
      localStorage.setItem(ROOT_KEY, JSON.stringify(root))
    } catch {
      /* ignore */
    }
  },
  removeItem: () => {
    try {
      const root = JSON.parse(localStorage.getItem(ROOT_KEY) || '{}')
      delete root[SLICE_KEY]
      localStorage.setItem(ROOT_KEY, JSON.stringify(root))
    } catch {
      /* ignore */
    }
  },
}

/* ---------- أدوات ---------- */
let seq = 0
const newId = (prefix = 'p'): string =>
  `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.floor(Math.random() * 46656).toString(36)}`

export const blankInter = (): PostInteractions => ({
  user: { liked: false, saved: false, took: false, shares: 0 },
  boost: { likes: 0, took: 0, views: 0, comments: 0, shares: 0 },
  userComments: [],
})

const blankBoost = (): BoostCounts => ({ likes: 0, took: 0, views: 0, comments: 0, shares: 0 })

export const actorLabel = (role: 'analyst' | 'admin'): string =>
  role === 'admin' ? 'Super Admin' : 'Analyst — AYZR Analyst'

const mkAudit = (actor: string, action: string, target: string, type: string): AuditEntry => ({
  id: newId('al'),
  actor,
  action,
  target,
  at: Date.now(),
  type,
})

/* ---------- واجهة الحالة ---------- */
export interface ChannelStore {
  signals: Signal[]
  posts: ChannelPost[]
  interactions: Record<string, PostInteractions>
  subscribersBoost: number
  hidden: Record<string, boolean>
  audit: AuditEntry[]
  muted: boolean
  lastSeenAt: number

  toggleLike(id: string): void
  toggleSave(id: string): void
  toggleTook(id: string): void
  addShare(id: string): void
  addComment(id: string, text: string): void
  setMuted(v: boolean): void
  markAllSeen(): void

  addTextPost(input: { text: string; template: TemplateId; pinned?: boolean; image?: string; actor?: 'analyst' | 'admin' }): ChannelPost
  addSystemPost(input: { text: string; template?: TemplateId; actor?: 'analyst' | 'admin' }): ChannelPost
  addSignalPost(signal: Signal, opts?: { template?: TemplateId; pinned?: boolean; actor?: 'analyst' | 'admin' }): ChannelPost
  editPost(id: string, patch: { text?: string; template?: TemplateId; pinned?: boolean }, actor?: 'analyst' | 'admin'): void
  togglePin(id: string, actor?: 'analyst' | 'admin'): void
  deletePost(id: string, actor?: 'analyst' | 'admin'): void
  hidePost(id: string, hidden: boolean, actor?: 'analyst' | 'admin'): void
  boost(id: string, patch: BoostPatch, mode: BoostMode, actor?: 'analyst' | 'admin'): void

  fireTarget(signalId: string, idx: TargetIndex, actor?: 'analyst' | 'admin'): ChannelPost | null
  resetChannel(): void
}

/* الحالة الابتدائية من الـ Seed (تحويل التوصيات إلى منشورات = Migration تلقائي) */
const initial = () => ({
  signals: seedSignals,
  posts: [...seedPosts].sort((a, b) => a.at - b.at),
  interactions: migrateUserFlags(seedPosts),
  subscribersBoost: 0,
  hidden: {} as Record<string, boolean>,
  audit: seedAudit,
  muted: false,
  lastSeenAt: 0,
})

export const useChannel = create<ChannelStore>()(
  persist(
    (set, get) => ({
      ...initial(),

      /* ---------- تفاعلات المستخدم (تُحفظ في localStorage) ---------- */
      toggleLike(id) {
        set((s) => {
          const cur = s.interactions[id] ?? blankInter()
          return { interactions: { ...s.interactions, [id]: { ...cur, user: { ...cur.user, liked: !cur.user.liked } } } }
        })
        publishChange()
      },
      toggleSave(id) {
        set((s) => {
          const cur = s.interactions[id] ?? blankInter()
          return { interactions: { ...s.interactions, [id]: { ...cur, user: { ...cur.user, saved: !cur.user.saved } } } }
        })
        publishChange()
      },
      toggleTook(id) {
        set((s) => {
          const cur = s.interactions[id] ?? blankInter()
          return { interactions: { ...s.interactions, [id]: { ...cur, user: { ...cur.user, took: !cur.user.took } } } }
        })
        publishChange()
      },
      addShare(id) {
        set((s) => {
          const cur = s.interactions[id] ?? blankInter()
          return { interactions: { ...s.interactions, [id]: { ...cur, user: { ...cur.user, shares: (cur.user.shares || 0) + 1 } } } }
        })
        publishChange()
      },
      addComment(id, text) {
        const t = text.trim()
        if (!t) return
        set((s) => {
          const cur = s.interactions[id] ?? blankInter()
          return { interactions: { ...s.interactions, [id]: { ...cur, userComments: [...(cur.userComments || []), t] } } }
        })
        publishChange()
      },
      setMuted(v) {
        set({ muted: v })
        publishChange()
      },
      markAllSeen() {
        if (Date.now() - get().lastSeenAt < 1000) return
        set({ lastSeenAt: Date.now() })
      },

      /* ---------- النشر (محلل/إدارة فقط) ---------- */
      addTextPost({ text, template, pinned, image, actor = 'analyst' }) {
        const post: ChannelPost = {
          id: newId(),
          type: 'text',
          authorId: 'a1',
          at: Date.now(),
          template,
          pinned: !!pinned,
          editedAt: null,
          text,
          image,
        }
        set((s) => ({ posts: [...s.posts, post] }))
        set((s) => ({ audit: [mkAudit(actorLabel(actor), 'نشر رسالة نصية في القناة', `post ${post.id}`, 'post'), ...s.audit] }))
        publishChange()
        return post
      },
      addSystemPost({ text, template = 'minimal', actor = 'admin' }) {
        const post: ChannelPost = { id: newId(), type: 'system', authorId: 'admin', at: Date.now(), template, pinned: false, editedAt: null, text }
        set((s) => ({ posts: [...s.posts, post] }))
        set((s) => ({ audit: [mkAudit(actorLabel(actor), 'نشر رسالة نظام في القناة', `post ${post.id}`, 'system'), ...s.audit] }))
        publishChange()
        return post
      },
      addSignalPost(signal, opts = {}) {
        const { template = 'gold', pinned = false, actor = 'analyst' } = opts
        const post: ChannelPost = { id: newId(), type: 'signal', signalId: signal.id, authorId: signal.analystId, at: Date.now(), template, pinned, editedAt: null }
        set((s) => ({ signals: [...s.signals, signal], posts: [...s.posts, post] }))
        set((s) => ({ audit: [mkAudit(actorLabel(actor), 'نشر توصية جديدة في القناة', `signal #${signal.no}`, 'signal'), ...s.audit] }))
        publishChange()
        return post
      },
      editPost(id, patch, actor = 'analyst') {
        set((s) => ({
          posts: s.posts.map((p) => (p.id === id ? { ...p, ...patch, editedAt: Date.now() } : p)),
        }))
        const p = get().posts.find((x) => x.id === id)
        set((s) => ({ audit: [mkAudit(actorLabel(actor), 'تعديل منشور في القناة', `post ${id}${p?.text ? '' : ''}`, 'edit'), ...s.audit] }))
        publishChange()
      },
      togglePin(id, actor = 'analyst') {
        const p = get().posts.find((x) => x.id === id)
        if (!p) return
        set((s) => ({ posts: s.posts.map((x) => (x.id === id ? { ...x, pinned: !x.pinned } : x)) }))
        set((s) => ({
          audit: [mkAudit(actorLabel(actor), p.pinned ? 'إلغاء تثبيت منشور' : 'تثبيت منشور في القناة', `post ${id}`, 'pin'), ...s.audit],
        }))
        publishChange()
      },
      deletePost(id, actor = 'analyst') {
        set((s) => ({ posts: s.posts.filter((p) => p.id !== id) }))
        set((s) => ({ audit: [mkAudit(actorLabel(actor), 'حذف منشور من القناة', `post ${id}`, 'delete'), ...s.audit] }))
        publishChange()
      },
      hidePost(id, hidden, actor = 'admin') {
        set((s) => ({ hidden: { ...s.hidden, [id]: hidden } }))
        set((s) => ({
          audit: [mkAudit(actorLabel(actor), hidden ? 'إخفاء منشور عن المستخدمين' : 'إظهار منشور مخفي', `post ${id}`, 'hide'), ...s.audit],
        }))
        publishChange()
      },
      boost(id, patch, mode, actor = 'analyst') {
        const { subscribers = 0, ...rest } = patch
        set((s) => {
          const cur = s.interactions[id] ?? blankInter()
          const boost = { ...cur.boost }
          ;(Object.keys(rest) as (keyof BaseCounts)[]).forEach((k) => {
            const v = Math.max(0, Math.round(rest[k] ?? 0))
            boost[k] = mode === 'add' ? (boost[k] || 0) + v : v
          })
          return { interactions: { ...s.interactions, [id]: { ...cur, boost } } }
        })
        if (subscribers) {
          set((s) => ({ subscribersBoost: mode === 'add' ? s.subscribersBoost + subscribers : subscribers }))
        }
        const parts = (Object.keys(rest) as (keyof BaseCounts)[])
          .filter((k) => (rest[k] ?? 0) > 0)
          .map((k) => `+${rest[k]} ${({ likes: 'إعجاب', took: 'أخذوها', views: 'مشاهدة', comments: 'تعليق', shares: 'مشاركة' }[k])}`)
          .join('، ')
        if (subscribers) set((s) => ({ audit: [mkAudit(actorLabel(actor), `Boost متابعي القناة (${mode === 'add' ? '+' : '='}${subscribers})`, 'channel subscribers', 'boost'), ...s.audit] }))
        if (parts) set((s) => ({ audit: [mkAudit(actorLabel(actor), `Boost تفاعلات المنشور (${parts})`, `post ${id}`, 'boost'), ...s.audit] }))
        publishChange()
      },

      /* ---------- أحداث الأهداف ---------- */
      fireTarget(signalId, idx, actor = 'analyst') {
        const sig = seedSignalOf(get().signals, signalId)
        if (!sig) return null
        const dir = sig.dir === 'BUY' ? 1 : -1
        const rr = Math.abs(sig.entry - sig.sl) || 1
        let priceV = 0
        let pctV = 0
        let points = 0
        if (idx === 'sl') {
          priceV = sig.sl
          points = (sig.sl - sig.entry) * dir
          pctV = -100
        } else if (idx === 'entry') {
          priceV = sig.pendingPrice ?? sig.entry
          points = 0
          pctV = 0
        } else {
          const tp = sig.tps[idx - 1]
          if (tp == null) return null
          priceV = tp
          points = (tp - sig.entry) * dir
          pctV = Math.round(((tp - sig.entry) * dir / rr) * 100)
        }

        /* تحديث التوصية: updates + الحالة */
        const updates = [{ at: Date.now(), type: (idx === 'sl' ? 'danger' : idx === 'entry' ? 'info' : 'success') as 'info' | 'success' | 'danger', text: `${STRINGS.targets[String(idx)]} — السعر ${fmtPrice(priceV)}` }, ...sig.updates]
        let status = sig.status
        let closedAt = sig.closedAt
        let gain = sig.gain
        if (idx === 'sl') {
          status = 'cancelled'
          closedAt = Date.now()
          gain = pctV
        } else if (idx === 'entry') {
          /* تفعيل الأمر المعلق فقط — تبقى التوصية نشطة */
        } else if (idx >= sig.tps.length) {
          status = 'completed'
          closedAt = Date.now()
          gain = pctV
        } else {
          status = 'partially'
          gain = pctV
        }
        set((s) => ({
          signals: s.signals.map((x) =>
            x.id === signalId ? { ...x, updates, status, closedAt, gain, entryType: idx === 'entry' ? 'market' : x.entryType } : x,
          ),
        }))

        /* منشور الحدث — يضاف للقناة دون حذف بطاقة التوصية الأصلية */
        const post: ChannelPost = {
          id: newId(),
          type: 'target',
          signalId,
          authorId: sig.analystId,
          at: Date.now(),
          template: idx === 'sl' ? 'alert' : 'gold',
          pinned: false,
          editedAt: null,
          targetIndex: idx,
          meta: { price: priceV, pct: pctV, points },
        }
        set((s) => ({ posts: [...s.posts, post] }))
        const action =
          idx === 'sl'
            ? 'تفعيل وقف الخسارة وإرسال حدث للقناة'
            : idx === 'entry'
              ? 'تفعيل الدخول وإرسال حدث للقناة'
              : `تحقق ${STRINGS.targetShort[String(idx)]} وإرسال حدث للقناة`
        set((s) => ({ audit: [mkAudit(actorLabel(actor), action, `signal #${sig.no}`, 'target'), ...s.audit] }))
        publishChange()
        return post
      },

      /* ---------- إعادة ضبط الوضع التجريبي ---------- */
      resetChannel() {
        set({ ...initial() })
        publishChange()
      },
    }),
    {
      name: 'ayzr-channel',
      version: 1,
      storage: createJSONStorage(() => ayzrStorage),
      partialize: (s) => ({
        signals: s.signals,
        posts: s.posts,
        interactions: s.interactions,
        subscribersBoost: s.subscribersBoost,
        hidden: s.hidden,
        audit: s.audit,
        muted: s.muted,
        lastSeenAt: s.lastSeenAt,
      }),
    },
  ),
)

/* ---------- محددات (Selectors) ---------- */
/** عدادات القاعدة من الـ Seed (صفرية للمنشورات الجديدة) — مرجع ثابت خارج الحالة */
export const baseOf = (postId: string): BaseCounts => seedBase[postId] ?? ZERO

export const interOf = (s: Pick<ChannelStore, 'interactions'>, postId: string): PostInteractions =>
  s.interactions[postId] ?? blankInter()

export const channelOf = (): ChannelInfo => ({
  ...seedChannel,
  subscribers: seedChannel.subscribers + useChannel.getState().subscribersBoost,
})

export const signalOfState = (s: Pick<ChannelStore, 'signals'>, id?: string): Signal | undefined =>
  seedSignalOf(s.signals, id)
