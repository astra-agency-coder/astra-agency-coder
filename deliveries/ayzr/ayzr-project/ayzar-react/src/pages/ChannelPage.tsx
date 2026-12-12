/* ============================================================
   صفحة القناة — نمط Telegram بهوية AYZR
   - المستخدم يقرأ ويتفاعل فقط؛ المحلل/الإدارة يرون الـ Composer
   - مزامنة فورية مع التبويبات الأخرى (BroadcastChannel + storage)
   - أصوات وأحداث خاصة لكل هدف + aria-live + reduced-motion + FAB bounce
   ============================================================ */
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { ChannelPost, TargetIndex } from '@/types/channel'
import { useChannel } from '@/store/channelStore'
import { useRole } from '@/hooks/useRole'
import { useSound } from '@/hooks/useSound'
import { useChannelSync } from '@/hooks/useChannelSync'
import { compact, pct as fmtPct, price as fmtPrice } from '@/utils/format'
import { STRINGS } from '@/utils/strings'
import { confettiBurst, prefersReducedMotion, vibrate } from '@/utils/fx'
import { soundForTarget } from '@/utils/sound'
import { DEFAULT_FILTERS, FiltersBar, type FeedFilters } from '@/components/channel/FiltersBar'
import { ChannelHeader } from '@/components/channel/ChannelHeader'
import { PinnedBar } from '@/components/channel/PinnedBar'
import { FeedList } from '@/components/channel/FeedList'
import { Composer } from '@/components/channel/Composer'
import { PostToolsCtx, type PostTools } from '@/components/channel/PostToolsCtx'
import { BoostModal } from '@/components/engagement/BoostModal'
import { PostEditorModal } from '@/components/analyst/PostEditor'
import { SignalDetailsModal } from '@/components/channel/SignalDetailsModal'
import { CommentsModal } from '@/components/channel/CommentsModal'
import { ConfirmDialog } from '@/components/ui/Confirm'
import { useToast } from '@/components/ui/Toast'
import { Icon } from '@/utils/icons'

export function ChannelPage() {
  const { role, canPublish, isAdmin, canBoost } = useRole()
  const sfx = useSound()
  const toast = useToast()
  const reduced = prefersReducedMotion()

  const posts = useChannel((s) => s.posts)
  const signals = useChannel((s) => s.signals)
  const lastSeenAt = useChannel((s) => s.lastSeenAt)
  const hidden = useChannel((s) => s.hidden)
  const subscribersBoost = useChannel((s) => s.subscribersBoost)
  const muted = useChannel((s) => s.muted)

  const [filters, setFilters] = useState<FeedFilters>(DEFAULT_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [boostId, setBoostId] = useState<string | null>(null)
  const [editing, setEditing] = useState<ChannelPost | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [commentsId, setCommentsId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [announce, setAnnounce] = useState('')
  const [livePostId, setLivePostId] = useState<string | null>(null)
  const [newCount, setNewCount] = useState(0)
  const [showFab, setShowFab] = useState(false)

  /* المزامنة مع التبويبات الأخرى */
  useChannelSync()

  /* الأحداث الجديدة: صوت + confetti + إعلان aria-live */
  const knownRef = useRef<Set<string> | null>(null)
  if (!knownRef.current) knownRef.current = new Set(posts.map((p) => p.id))
  const nearBottomRef = useRef(true)

  useEffect(() => {
    const st = useChannel.getState()
    if (!st.lastSeenAt) st.markAllSeen()
  }, [])

  useEffect(() => {
    const fresh = posts.filter((p) => !knownRef.current!.has(p.id))
    if (!fresh.length) return
    for (const p of fresh) {
      knownRef.current!.add(p.id)
      const isLive = p.at > Date.now() - 10 * 1000
      if (!isLive) continue
      if (p.type === 'target') {
        const sig = signals.find((s) => s.id === p.signalId)
        const meta = (p.meta ?? {}) as { price?: number; pct?: number }
        sfx.play(soundForTarget(p.targetIndex))
        if (p.targetIndex === 1) confettiBurst('tp1')
        if (p.targetIndex === 2) confettiBurst('tp2')
        if (p.targetIndex === 3) {
          confettiBurst('tp3')
          vibrate([60, 40, 60])
        }
        setLivePostId(p.id)
        window.setTimeout(() => setLivePostId(null), 4000)
        setAnnounce(
          STRINGS.aria.targetLive(
            STRINGS.targets[String(p.targetIndex)] ?? '',
            sig?.no ?? '',
            fmtPrice(meta.price ?? 0),
            fmtPct(meta.pct ?? 0),
          ),
        )
        if (!nearBottomRef.current) setNewCount((c) => c + 1)
      } else if (p.type === 'signal') {
        sfx.play('signal')
        setLivePostId(p.id)
        window.setTimeout(() => setLivePostId(null), 3500)
        setAnnounce('توصية جديدة نُشرت في القناة الآن')
        if (!nearBottomRef.current) setNewCount((c) => c + 1)
      } else {
        if (p.template === 'celebration') confettiBurst('celebration')
        if (!nearBottomRef.current) setNewCount((c) => c + 1)
      }
    }
  }, [posts, signals, sfx])

  /* قرب الأسفل: تعليم الرسائل كمقروءة + إخفاء العداد */
  useEffect(() => {
    const onScroll = () => {
      const nb = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 340
      nearBottomRef.current = nb
      setShowFab(!nb && window.scrollY > 200)
      if (nb) {
        useChannel.getState().markAllSeen()
        setNewCount(0)
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const scrollToBottom = () => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' })
    setNewCount(0)
  }

  const pinned = useMemo(() => posts.filter((p) => p.pinned).sort((a, b) => b.at - a.at)[0], [posts])
  const subs = 12400 + subscribersBoost
  const detailsSignal = detailsId ? signals.find((s) => s.id === detailsId) ?? null : null

  const tools = useMemo<PostTools>(
    () => ({
      canManage: canPublish,
      isAdmin,
      canBoostThis: (id: string, authorId: string) => canBoost(id, authorId),
      onEdit: (id) => setEditing(useChannel.getState().posts.find((p) => p.id === id) ?? null),
      onDelete: (id) => setDeleting(id),
      onTogglePin: (id) => {
        const st = useChannel.getState()
        const p = st.posts.find((x) => x.id === id)
        st.togglePin(id, role === 'admin' ? 'admin' : 'analyst')
        toast(p?.pinned ? STRINGS.toasts.unpinned : STRINGS.toasts.pinned, '', 'success')
      },
      onBoost: (id) => setBoostId(id),
      onHide: (id) => {
        const st = useChannel.getState()
        const isHidden = !!st.hidden[id]
        st.hidePost(id, !isHidden, 'admin')
        toast(isHidden ? STRINGS.toasts.unhidden : STRINGS.toasts.hidden, '', 'success')
      },
      onDetails: (sid) => setDetailsId(sid),
      onOpenComments: (pid) => setCommentsId(pid),
    }),
    [canPublish, isAdmin, canBoost, role, toast],
  )

  return (
    <main className="channel-page">
      <div className="sr-only" aria-live="polite" data-testid="aria-live">
        {announce}
      </div>

      <ChannelHeader
        subs={subs}
        muted={muted}
        onToggleMute={() => {
          const next = sfx.toggleMute()
          toast(next ? STRINGS.toasts.muted : STRINGS.toasts.unmuted, '', next ? 'gold' : 'success')
        }}
        onToggleFilters={() => setFiltersOpen((v) => !v)}
      />

      {pinned && <PinnedBar post={pinned} onShow={() => document.getElementById(`post-${pinned.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />}

      <FiltersBar open={filtersOpen} f={filters} onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))} />

      <PostToolsCtx.Provider value={tools}>
        <FeedList posts={posts} signals={signals} filters={filters} lastSeenAt={lastSeenAt} hidden={hidden} livePostId={livePostId} />
      </PostToolsCtx.Provider>

      <Composer role={role} />

      <AnimatePresence>
        {showFab && (
          <motion.button
            className="ch-fab"
            onClick={scrollToBottom}
            title={STRINGS.scrollBottom}
            aria-label={STRINGS.scrollBottom}
            data-testid="scroll-fab"
            initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.72, y: 16 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: newCount > 0 ? [0, -5, 0] : 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.75, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
          >
            <Icon name="chevDown" size={20} />
            {newCount > 0 && (
              <span className="fab-count num" data-testid="new-count">
                {compact(newCount)}
              </span>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      <BoostModal postId={boostId} onClose={() => setBoostId(null)} />
      {editing && <PostEditorModal post={editing} role={role} onClose={() => setEditing(null)} />}
      <SignalDetailsModal signal={detailsSignal} onClose={() => setDetailsId(null)} />
      <CommentsModal postId={commentsId} onClose={() => setCommentsId(null)} />
      <ConfirmDialog
        open={!!deleting}
        title={STRINGS.confirms.deleteTitle}
        body="سيُحذف المنشور من القناة نهائياً ويُسجل الإجراء في سجل التدقيق."
        danger
        okLabel={STRINGS.confirms.ok}
        onOk={() => {
          if (!deleting) return
          useChannel.getState().deletePost(deleting, role === 'admin' ? 'admin' : 'analyst')
          toast(STRINGS.toasts.deleted, '', 'success')
        }}
        onClose={() => setDeleting(null)}
        testId="confirm-delete"
      />
    </main>
  )
}

/* دعم TypeScript لـ TargetIndex المستخدمة ضمنياً */
export type { TargetIndex }
