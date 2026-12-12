/* اختبارات عدادات العرض: display = base + (تفاعل المستخدم) + boost */
import { describe, expect, it } from 'vitest'
import { displayCounts, sumBoost, ZERO } from '@/utils/display'
import type { PostInteractions } from '@/types/channel'

const inter = (partial?: Partial<PostInteractions>): PostInteractions => ({
  user: { liked: false, saved: false, took: false, shares: 0, ...(partial?.user ?? {}) },
  boost: { likes: 0, took: 0, views: 0, comments: 0, shares: 0, ...(partial?.boost ?? {}) },
  userComments: partial?.userComments ?? [],
})

describe('displayCounts', () => {
  it('يعيد الصفر عند غياب base والتفاعلات', () => {
    expect(displayCounts(undefined, undefined)).toEqual({ ...ZERO, total: 0 })
  })

  it('يعرض base فقط بدون تفاعلات', () => {
    const c = displayCounts({ likes: 128, took: 346, views: 4820, comments: 12, shares: 8 })
    expect(c.likes).toBe(128)
    expect(c.took).toBe(346)
    expect(c.total).toBe(128 + 346 + 12 + 8)
  })

  it('يضيف تفاعل المستخدم (+1) على base', () => {
    const c = displayCounts({ likes: 128, took: 346, views: 4820, comments: 12, shares: 8 }, inter({ user: { liked: true, took: true, saved: false, shares: 0 } }))
    expect(c.likes).toBe(129)
    expect(c.took).toBe(347)
  })

  it('يضيف boost بالكامل', () => {
    const c = displayCounts({ likes: 100, took: 0, views: 10, comments: 0, shares: 0 }, inter({ boost: { likes: 50, took: 0, views: 500, comments: 3, shares: 2 } }))
    expect(c.likes).toBe(150)
    expect(c.views).toBe(510)
    expect(c.comments).toBe(3)
  })

  it('يجمع الثلاثة معاً: base + user + boost', () => {
    const c = displayCounts(
      { likes: 100, took: 200, views: 1000, comments: 5, shares: 5 },
      inter({ user: { liked: true, took: false, saved: true, shares: 2 }, boost: { likes: 40, took: 10, views: 0, comments: 0, shares: 0 } }),
    )
    expect(c.likes).toBe(141)
    expect(c.took).toBe(210)
    expect(c.shares).toBe(7)
  })

  it('يحتسب تعليقات المستخدم المضافة', () => {
    const c = displayCounts({ likes: 0, took: 0, views: 0, comments: 2, shares: 0 }, inter({ userComments: ['تست', 'تست2', 'تست3'] }))
    expect(c.comments).toBe(5)
  })

  it('لا يتضاعف العد عند تمرير نفس القيم مرتين (دالة نقية)', () => {
    const base = { likes: 10, took: 10, views: 10, comments: 10, shares: 10 }
    const x = inter({ boost: { likes: 5, took: 5, views: 5, comments: 5, shares: 5 } })
    expect(displayCounts(base, x)).toEqual(displayCounts(base, x))
  })
})

describe('sumBoost', () => {
  it('يجمع قيم boost لكل المنشورات + المتابعين', () => {
    const s = sumBoost(
      {
        'p-1': inter({ boost: { likes: 10, took: 0, views: 100, comments: 0, shares: 0 } }),
        'p-2': inter({ boost: { likes: 5, took: 3, views: 0, comments: 0, shares: 0 } }),
      },
      250,
    )
    expect(s.likes).toBe(15)
    expect(s.took).toBe(3)
    expect(s.views).toBe(100)
    expect(s.subscribers).toBe(250)
  })
})

describe('compact', () => {
  it('يختصر الأعداد الكبيرة', async () => {
    const { compact } = await import('@/utils/format')
    expect(compact(12400)).toBe('12.4K')
    expect(compact(1000)).toBe('1K')
    expect(compact(4820)).toBe('4.8K')
    expect(compact(1250000)).toBe('1.3M')
    expect(compact(999)).toBe('999')
  })
})
