/* اختبارات متجر القناة: التفاعلات، Boost (إضافة/تعيين)، النشر، الحذف، أحداث الأهداف */
import { beforeEach, describe, expect, it } from 'vitest'
import { baseOf, blankInter, useChannel } from '@/store/channelStore'
import { displayCounts } from '@/utils/display'
import { seedPosts } from '@/data/seed'

const st = () => useChannel.getState()

beforeEach(() => {
  st().resetChannel()
})

describe('تفاعلات المستخدم', () => {
  it('toggleLike يبدّل الإعجاب ويحفظ الحالة', () => {
    const id = 'p-1'
    st().toggleLike(id)
    expect(st().interactions[id].user.liked).toBe(true)
    expect(displayCounts(baseOf(id), st().interactions[id]).likes).toBe(128 + 1)
    st().toggleLike(id)
    expect(st().interactions[id].user.liked).toBe(false)
    expect(displayCounts(baseOf(id), st().interactions[id]).likes).toBe(128)
  })

  it('toggleSave وtoggleTook يعملان', () => {
    st().toggleSave('p-1')
    st().toggleTook('p-1')
    expect(st().interactions['p-1'].user.saved).toBe(true)
    expect(st().interactions['p-1'].user.took).toBe(true)
    expect(displayCounts(baseOf('p-1'), st().interactions['p-1']).took).toBe(347)
  })

  it('addShare يتراكم وaddComment يضيف نصاً', () => {
    st().addShare('p-2')
    st().addShare('p-2')
    expect(st().interactions['p-2'].user.shares).toBe(2)
    st().addComment('p-2', 'تعليق تجريبي')
    expect(st().interactions['p-2'].userComments).toContain('تعليق تجريبي')
    expect(displayCounts(baseOf('p-2'), st().interactions['p-2']).comments).toBe(6 + 1)
  })
})

describe('Boost', () => {
  it('وضع الإضافة (+) يتراكم', () => {
    st().boost('p-1', { likes: 50 }, 'add')
    st().boost('p-1', { likes: 25 }, 'add')
    expect(st().interactions['p-1'].boost.likes).toBe(75)
    expect(displayCounts(baseOf('p-1'), st().interactions['p-1']).likes).toBe(128 + 75)
  })

  it('وضع التعيين (=) يستبدل القيمة', () => {
    st().boost('p-1', { likes: 500 }, 'add')
    st().boost('p-1', { likes: 99 }, 'set')
    expect(st().interactions['p-1'].boost.likes).toBe(99)
  })

  it('Boost المتابعين يعمل بوضعيه ويظهر في الإجمالي', () => {
    st().boost('p-1', { subscribers: 600 }, 'add')
    expect(st().subscribersBoost).toBe(600)
    st().boost('p-1', { subscribers: 900 }, 'set')
    expect(st().subscribersBoost).toBe(900)
  })

  it('سجل التدقيق يوثق الـ Boost', () => {
    const before = st().audit.length
    st().boost('p-1', { likes: 100 }, 'add', 'admin')
    expect(st().audit.length).toBeGreaterThan(before)
    expect(st().audit[0].type).toBe('boost')
    expect(st().audit[0].actor).toBe('Super Admin')
  })
})

describe('النشر والتعديل والحذف', () => {
  it('إضافة رسالة نصية تظهر في التدفق', () => {
    const before = st().posts.length
    const p = st().addTextPost({ text: 'مرحباً من الاختبار', template: 'gold' })
    expect(st().posts.length).toBe(before + 1)
    expect(st().posts.find((x) => x.id === p.id)?.text).toBe('مرحباً من الاختبار')
  })

  it('تعديل المنشور يضع editedAt (تم التعديل)', () => {
    const p = st().addTextPost({ text: 'أول نص', template: 'classic' })
    expect(p.editedAt ?? null).toBeNull()
    st().editPost(p.id, { text: 'نص معدل', template: 'alert' })
    const edited = st().posts.find((x) => x.id === p.id)!
    expect(edited.text).toBe('نص معدل')
    expect(edited.template).toBe('alert')
    expect(edited.editedAt).not.toBeNull()
  })

  it('تثبيت/إلغاء تثبيت', () => {
    const p = st().addTextPost({ text: 'للتثبيت', template: 'gold' })
    st().togglePin(p.id)
    expect(st().posts.find((x) => x.id === p.id)?.pinned).toBe(true)
    st().togglePin(p.id)
    expect(st().posts.find((x) => x.id === p.id)?.pinned).toBe(false)
  })

  it('حذف المنشور يزيله ويوثق في التدقيق', () => {
    const p = st().addTextPost({ text: 'للحذف', template: 'classic' })
    st().deletePost(p.id, 'admin')
    expect(st().posts.find((x) => x.id === p.id)).toBeUndefined()
    expect(st().audit[0].type).toBe('delete')
  })
})

describe('أحداث الأهداف', () => {
  it('تحقق TP1 يضيف منشور target وحدّث الحالة إلى partially', () => {
    const post = st().fireTarget('s-2418', 1, 'analyst')
    expect(post).not.toBeNull()
    expect(post!.type).toBe('target')
    expect(post!.targetIndex).toBe(1)
    const meta = post!.meta as { price: number; pct: number; points: number }
    expect(meta.price).toBe(4270)
    /* rr = 20 ، الهدف الأول +20 → +100% من المخاطرة */
    expect(meta.pct).toBe(100)
    const sig = st().signals.find((s) => s.id === 's-2418')!
    expect(sig.status).toBe('partially')
    expect(sig.updates[0].text).toContain('الهدف الأول')
  })

  it('SL يلغي التوصية وmeta سالب', () => {
    const post = st().fireTarget('s-2418', 'sl', 'analyst')
    expect(post!.template).toBe('alert')
    const meta = post!.meta as { pct: number }
    expect(meta.pct).toBe(-100)
    expect(st().signals.find((s) => s.id === 's-2418')!.status).toBe('cancelled')
  })

  it('تفعيل الدخول يحول الأمر المعلق إلى مباشر', () => {
    const post = st().fireTarget('s-2416', 'entry', 'analyst')
    expect(post!.targetIndex).toBe('entry')
    const sig = st().signals.find((s) => s.id === 's-2416')!
    expect(sig.entryType).toBe('market')
    expect(sig.status).toBe('active')
  })

  it('لا تضاعف أحداث الأهداف عند إعادة الضبط (الـ Seed ثابت)', () => {
    st().fireTarget('s-2418', 2, 'analyst')
    const count = st().posts.filter((p) => p.type === 'target' && p.signalId === 's-2418').length
    st().resetChannel()
    expect(st().posts.filter((p) => p.type === 'target' && p.signalId === 's-2418').length).toBe(0)
    expect(st().posts.length).toBe(seedPosts.length)
  })
})

describe('Migration والـ Seed', () => {
  it('منشورات الـ Seed تتضمن توصيات ورسائل وحدث TP1 ورسالة مثبتة', () => {
    const types = st().posts.map((p) => p.type)
    expect(types.filter((t) => t === 'signal').length).toBeGreaterThanOrEqual(3)
    expect(types.filter((t) => t === 'text').length).toBeGreaterThanOrEqual(2)
    expect(types).toContain('target')
    expect(types).toContain('system')
    expect(st().posts.some((p) => p.pinned)).toBe(true)
  })

  it('blankInter يعيد بنية صفرية سليمة', () => {
    const b = blankInter()
    expect(b.user).toEqual({ liked: false, saved: false, took: false, shares: 0 })
    expect(b.boost).toEqual({ likes: 0, took: 0, views: 0, comments: 0, shares: 0 })
  })
})
