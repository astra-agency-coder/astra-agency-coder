/* روابط التطبيق الثابت المجاور — تعمل من بنية الـ ZIP (ملفات متجاورة)
   ومن npm run dev (وسيط legacyStatic في vite.config.ts يخدم نفس المسار). */

export function legacyBase(): string {
  const p = typeof window === 'undefined' ? '' : window.location.pathname
  // dist/index.html داخل ayzar-react/dist → الجار يبعد مستوى إضافي
  if (p.includes('/dist/')) return '../../ayzar-design-system/'
  return '../ayzar-design-system/'
}

export function legacyDetailsUrl(signalId: string): string {
  return `${legacyBase()}signal-details.html?id=${encodeURIComponent(signalId)}`
}

export function legacyPage(page: string): string {
  return legacyBase() + page
}
