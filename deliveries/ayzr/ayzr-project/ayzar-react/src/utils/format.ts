/* تنسيق الأرقام والتواريخ — نفس أسلوب النسخة الثابتة (fmt.*) */

const trimZero = (s: string) => s.replace(/\.0$/, '')

/** رقم مختصر: 12400 → 12.4K ، 4820 → 4.8K ، 1250000 → 1.3M */
export function compact(n: number): string {
  const v = Math.round(Math.abs(n)) * (n < 0 ? -1 : 1)
  if (Math.abs(v) >= 1e6) return trimZero((v / 1e6).toFixed(1)) + 'M'
  if (Math.abs(v) >= 1000) return trimZero((v / 1000).toFixed(1)) + 'K'
  return String(v)
}

export const num = (n: number, d = 0) =>
  Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

export const price = (n: number) =>
  Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const pct = (n: number) =>
  '\u2066' + (n > 0 ? '+' : '') + (Number.isInteger(n) ? n.toFixed(0) : n.toFixed(2)) + '%\u2069'

export function ago(t: number): string {
  const s = Math.max(1, Math.floor((Date.now() - t) / 1000))
  if (s < 60) return 'الآن'
  const m = Math.floor(s / 60)
  if (m < 60) return `منذ ${m} دقيقة`
  const h = Math.floor(m / 60)
  if (h < 24) return `منذ ${h} ساعة`
  const d = Math.floor(h / 24)
  if (d < 30) return `منذ ${d} يوم`
  const mo = Math.floor(d / 30)
  if (mo < 12) return `منذ ${mo} شهر`
  return `منذ ${Math.floor(mo / 12)} سنة`
}

export const clock = (t: number) =>
  new Date(t).toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' })

const dayKey = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function isSameDay(a: number, b: number): boolean {
  return dayKey(a) === dayKey(b)
}

export function isYesterday(t: number): boolean {
  return dayKey(t) === dayKey(Date.now() - 24 * 3600 * 1000)
}

/** فاصل تاريخ: اليوم / أمس / التاريخ الكامل */
export function dayLabel(t: number): string {
  if (isSameDay(t, Date.now())) return 'اليوم'
  if (isYesterday(t)) return 'أمس'
  return new Date(t).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' })
}
