'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { loadSession } from '@/lib/api';
import { Sidebar } from '@/components/sidebar';
import { Spinner } from '@/components/ui';

const STAFF_ROLES = ['SUPER_ADMIN', 'ANALYST', 'SUPPORT_AGENT'];

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const session = loadSession();
    if (!session || !STAFF_ROLES.includes(session.user.role)) {
      router.replace('/login');
      return;
    }
    setReady(true);
  }, [router]);

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <Spinner />
      </main>
    );
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row-reverse">
      {/* RTL layout: sidebar sits on the right. */}
      <div className="md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0">
        <Sidebar />
      </div>
      <main className="flex-1 px-4 py-6 md:px-8">
        <div className="mx-auto max-w-6xl">{children}</div>
        <p className="mt-10 text-center text-[11px] text-slate-600">
          AYZR Admin — {pathname}
        </p>
      </main>
    </div>
  );
}
