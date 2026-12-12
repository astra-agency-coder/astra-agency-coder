/* قائمة التدفق — فواصل تاريخ + فاصل "رسائل جديدة" + دخول متدرج (40–60ms)
   البطاقات memo: التحديث في عداد تفاعل لا يعيد رسم القناة كاملة */
import { memo, useMemo } from 'react'
import type { ChannelPost, Signal } from '@/types/channel'
import type { FeedFilters } from './FiltersBar'
import { analystOf } from '@/data/seed'
import { DateSeparator } from './DateSeparator'
import { SignalPostCard } from './SignalPostCard'
import { TextPostCard } from './TextPostCard'
import { TargetEventCard } from './TargetEventCard'
import { SystemPostCard } from './SystemPostCard'

type Item =
  | { kind: 'day'; key: string; at: number }
  | { kind: 'newsep'; key: string }
  | { kind: 'post'; key: string; post: ChannelPost; signal?: Signal; isNew: boolean; order: number }

function matchFilters(post: ChannelPost, signal: Signal | undefined, f: FeedFilters, authorName: string): boolean {
  const structuralFilter = f.status !== 'all' || f.dir !== 'all' || f.analyst !== 'all'
  if (structuralFilter) {
    if (!signal) return false
    if (f.status !== 'all' && signal.status !== f.status) return false
    if (f.dir !== 'all' && signal.dir !== f.dir) return false
    if (f.analyst !== 'all' && signal.analystId !== f.analyst) return false
  }
  if (f.q) {
    const q = f.q.toLowerCase()
    const hay = [post.text ?? '', signal ? `${signal.pair} ${signal.dir} ${signal.analysis} ${authorName} ${signal.no}` : '', post.type]
      .join(' ')
      .toLowerCase()
    if (!hay.includes(q)) return false
  }
  return true
}

export const FeedList = memo(function FeedList({
  posts,
  signals,
  filters,
  lastSeenAt,
  hidden,
  livePostId,
}: {
  posts: ChannelPost[]
  signals: Signal[]
  filters: FeedFilters
  lastSeenAt: number
  hidden: Record<string, boolean>
  livePostId: string | null
}) {
  const items = useMemo<Item[]>(() => {
    const out: Item[] = []
    let lastDay = ''
    let newSepPlaced = false
    let order = 0
    for (const post of posts) {
      if (hidden[post.id]) continue
      const signal = post.signalId ? signals.find((s) => s.id === post.signalId) : undefined
      if (post.type === 'signal' && !signal) continue
      const authorName = signal ? analystOf(signal.analystId).name : analystOf(post.authorId).name
      if (!matchFilters(post, signal, filters, authorName)) continue
      const label = dayKeyLabel(post.at)
      if (label !== lastDay) {
        out.push({ kind: 'day', key: `d-${label}`, at: post.at })
        lastDay = label
      }
      const isNew = post.at > lastSeenAt
      if (!newSepPlaced && isNew) {
        out.push({ kind: 'newsep', key: 'newsep' })
        newSepPlaced = true
      }
      out.push({ kind: 'post', key: post.id, post, signal, isNew, order: order++ })
    }
    return out
  }, [posts, signals, filters, lastSeenAt, hidden])

  if (items.length === 0) {
    return (
      <div className="empty-state" data-testid="feed-empty">
        <div className="es-ico">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="11" cy="11" r="7" />
            <path d="m20.5 20.5-4-4" />
          </svg>
        </div>
        <h4>لا توجد منشورات مطابقة</h4>
        <p>جرّب تعديل الفلاتر أو البحث بكلمة أخرى — القناة تُنشر فيها التوصيات والتحديثات فقط.</p>
      </div>
    )
  }

  return (
    <div className="ch-feed" data-testid="channel-feed">
      {items.map((it) => {
        if (it.kind === 'day') return <DateSeparator key={it.key} at={it.at} />
        if (it.kind === 'newsep')
          return (
            <div className="ch-newsep" key={it.key} data-testid="new-separator">
              <span>{STRINGS_NEW}</span>
            </div>
          )
        const p = it.post
        const common = { post: p, isNew: it.isNew, entryAnim: true, staggerIndex: it.order }
        if (p.type === 'signal') return <SignalPostCard key={it.key} {...common} signal={it.signal} live={p.id === livePostId} />
        if (p.type === 'text') return <TextPostCard key={it.key} {...common} />
        if (p.type === 'target') return <TargetEventCard key={it.key} {...common} signal={it.signal} live={p.id === livePostId} />
        return <SystemPostCard key={it.key} {...common} />
      })}
    </div>
  )
})

function dayKeyLabel(t: number): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

const STRINGS_NEW = 'رسائل جديدة'
