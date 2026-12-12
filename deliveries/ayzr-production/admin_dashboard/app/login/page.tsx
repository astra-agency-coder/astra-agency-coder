'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { login, loadSession } from '@/lib/api';
import { Button, Card, ErrorNote, Field, Input } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loadSession()) router.replace('/dashboard');
  }, [router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const session = await login(email.trim(), password);
      if (session.user.role === 'USER') {
        setError('هذا الحساب ليس حساب إدارة — تواصل مع مدير النظام.');
        return;
      }
      router.replace('/dashboard');
    } catch (err) {
      setError((err as Error).message || 'فشل تسجيل الدخول');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md border-gold-soft shadow-gold-glow-strong">
        <div className="px-8 py-9">
          <div className="mb-8 text-center">
            <h1 className="text-4xl font-extrabold tracking-wide text-gold-bright">AYZR</h1>
            <p className="mt-1 text-sm text-slate-400">لوحة تحكم الإدارة والمحلل — منصة توصيات الذهب</p>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <Field label="البريد الإلكتروني">
              <Input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@ayzr.app"
                required
                autoComplete="username"
              />
            </Field>
            <Field label="كلمة المرور">
              <Input
                type="password"
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                required
                autoComplete="current-password"
              />
            </Field>
            {error ? <ErrorNote message={error} /> : null}
            <Button type="submit" className="w-full py-2.5 text-base" disabled={busy}>
              {busy ? 'جارٍ التحقق...' : 'تسجيل الدخول'}
            </Button>
          </form>
          <p className="mt-6 text-center text-[11px] leading-5 text-slate-500">
            الدخول مخصص للمديرين والمحللين المعتمدين وفريق الدعم فقط.
            <br />
            جميع الإجراءات داخل اللوحة موثقة ومرتبطة بحسابك.
          </p>
        </div>
      </Card>
    </main>
  );
}
