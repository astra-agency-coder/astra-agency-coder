/* ============================================================
   دور المستخدم الحالي (Context)

   ⚠️ الإنتاج: التحقق من الدور يجب أن يتم Server-Side (جلسة/توكن
   وصلاحيات يعيدها الخادم لكل طلب). معامل ?as=analyst|admin هنا
   محاكاة للوضع التجريبي (Demo) فقط ولا يمثل حماية حقيقية —
   يظهر بجانبه شارة "وضع المحلل/الإدارة" دائمة أثناء التفعيل.
   ============================================================ */
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { Role } from '@/types/channel'

function parseRole(): Role {
  if (typeof window === 'undefined') return 'user'
  const search = new URLSearchParams(window.location.search)
  const hashQuery = window.location.hash.split('?')[1] || ''
  const hash = new URLSearchParams(hashQuery)
  const as = search.get('as') || hash.get('as')
  if (as === 'analyst') return 'analyst'
  if (as === 'admin') return 'admin'
  return 'user'
}

interface RoleCtx {
  role: Role
  isAnalyst: boolean
  isAdmin: boolean
  canPublish: boolean
  /** المحلل يعزز منشوراته فقط؛ الإدارة تعزز أي منشور */
  canBoost(id: string, authorId: string): boolean
  roleParam: string
}

const Ctx = createContext<RoleCtx>({ role: 'user', isAnalyst: false, isAdmin: false, canPublish: false, canBoost: () => false, roleParam: '' })

export function RoleProvider({ children }: { children: ReactNode }) {
  const value = useMemo<RoleCtx>(() => {
    const role = parseRole()
    return {
      role,
      isAnalyst: role === 'analyst',
      isAdmin: role === 'admin',
      canPublish: role === 'analyst' || role === 'admin',
      canBoost(id: string, authorId: string) {
        if (role === 'admin') return true
        if (role === 'analyst') return authorId === 'a1'
        return false
      },
      roleParam: role === 'user' ? '' : `?as=${role}`,
    }
  }, [])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useRole = () => useContext(Ctx)
