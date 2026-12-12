/* ============================================================
   بوابة الصلاحيات حسب الخطة — تقرأ الخطة من ayzar_state_v1
   (نفس مفتاح النسخة الثابتة حتى ينتقل المستخدم بخطته بين النسختين)

   ⚠️ الإنتاج: التحقق من صلاحية مشاهدة التوصية يجب أن يتم Server-Side
   (الخادم يعرف خطة الجلسة ويصفّي النتائج قبل الإرسال) — هذه البوابة
   للعرض فقط ولا تمثل حماية حقيقية.
   ============================================================ */

const RANK: Record<string, number> = { free: 0, basic: 1, silver: 2, pro: 3, premium: 4, vip: 5 }
const BADGE: Record<string, string> = { free: 'Free', basic: 'Basic', silver: 'Silver', pro: 'Pro+', premium: 'Premium', vip: 'VIP' }

export function currentPlan(): string {
  try {
    const root = JSON.parse(localStorage.getItem('ayzar_state_v1') || '{}')
    return root.plan || 'pro'
  } catch {
    return 'pro'
  }
}

export const canViewAudience = (audience?: string[]): boolean =>
  !audience || audience.length === 0 || audience.includes(currentPlan())

export const rankOf = (p: string) => RANK[p] ?? 0
export const planBadge = (id: string) => BADGE[id] ?? id
