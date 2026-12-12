'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearSession, loadSession } from '@/lib/api';
import { ROLE_LABELS } from '@/lib/format';

const NAV = [
  { href: '/dashboard', label: 'النظرة العامة', icon: '📊' },
  { href: '/signals', label: 'التوصيات', icon: '⚡' },
  { href: '/broadcasts', label: 'رسائل المحلل', icon: '📣' },
  { href: '/banners', label: 'البانرات الترويجية', icon: '🖼️' },
  { href: '/reports', label: 'التقارير اليومية', icon: '📄' },
  { href: '/users', label: 'المتداولون', icon: '👥' },
  { href: '/support', label: 'الدعم الفني', icon: '🎧' },
  { href: '/settings', label: 'الإعدادات والفريق', icon: '⚙️' },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const session = typeof window !== 'undefined' ? loadSession() : null;

  function logout() {
    clearSession();
    router.replace('/login');
  }

  return (
    <aside className="flex h-full w-full flex-col justify-between overflow-y-auto border-l border-white/8 bg-glass/60 px-4 py-6 md:w-64">
      <div>
        <div className="mb-8 text-center">
          <p className="text-3xl font-extrabold tracking-wide text-gold-bright">AYZR</p>
          <p className="mt-1 text-[11px] text-slate-500">لوحة الإدارة والمحلل</p>
        </div>
        <nav className="space-y-1">
          {NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'border border-gold-soft bg-gold/15 text-gold-bright shadow-gold-glow'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="mt-8 border-t border-white/8 pt-4">
        {session ? (
          <>
            <p className="text-sm font-bold text-white">{session.user.fullName}</p>
            <p className="text-[11px] text-slate-400">
              {ROLE_LABELS[session.user.role] ?? session.user.role}
            </p>
            <button
              onClick={logout}
              className="mt-3 w-full rounded-xl border border-crimson/40 bg-crimson/10 px-3 py-2 text-xs font-bold text-crimson hover:bg-crimson/20"
            >
              تسجيل الخروج
            </button>
          </>
        ) : null}
      </div>
    </aside>
  );
}
