'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { AdminUser } from '@/lib/types';
import {
  Button,
  Card,
  CardHeader,
  Dialog,
  ErrorNote,
  Field,
  Input,
  Select,
  Spinner,
} from '@/components/ui';
import { ROLE_LABELS, fmtDateTime } from '@/lib/format';

export default function SettingsPage() {
  const [staff, setStaff] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'ANALYST' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [me, setMe] = useState<AdminUser | null>(null);

  async function load() {
    setLoading(true);
    try {
      const [staffRes, meRes] = await Promise.all([
        api.get<{ staff: AdminUser[] }>('/admin/staff'),
        api.get<{ user: AdminUser }>('/auth/me'),
      ]);
      setStaff(staffRes.staff);
      setMe(meRes.user);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createStaff(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      await api.post('/admin/staff', form);
      setOpen(false);
      setForm({ fullName: '', email: '', password: '', role: 'ANALYST' });
      setNotice('✅ أُنشئ حساب الفريق الجديد.');
      await load();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removeStaff(u: AdminUser) {
    try {
      await api.delete(`/admin/staff/${u.id}`);
      setNotice(`🗑️ حُذف حساب ${u.fullName}.`);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (loading) return <Spinner />;

  const isAdmin = me?.role === 'SUPER_ADMIN';

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">الإعدادات وفريق العمل</h1>
          <p className="mt-1 text-sm text-slate-400">حسابات المحللين والدعم — متاحة للمدير العام فقط للتعديل</p>
        </div>
        {isAdmin ? <Button onClick={() => setOpen(true)}>+ عضو فريق جديد</Button> : null}
      </header>

      {notice ? <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400">{notice}</div> : null}
      {error ? <ErrorNote message={error} /> : null}

      <Card>
        <CardHeader title="فريق الإدارة والمحللين" subtitle="SUPER_ADMIN / ANALYST / SUPPORT_AGENT" />
        <div className="overflow-x-auto p-2">
          <table className="ayzr-table w-full min-w-[560px]">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>البريد</th>
                <th>الدور</th>
                <th>منذ</th>
                {isAdmin ? <th>إجراء</th> : null}
              </tr>
            </thead>
            <tbody>
              {staff.map((u) => (
                <tr key={u.id}>
                  <td className="font-bold text-white">{u.fullName}</td>
                  <td dir="ltr" className="text-left text-slate-400">{u.email}</td>
                  <td>{ROLE_LABELS[u.role] ?? u.role}</td>
                  <td className="text-slate-400">{fmtDateTime(u.createdAt ?? '')}</td>
                  {isAdmin ? (
                    <td>
                      {u.role !== 'SUPER_ADMIN' ? (
                        <Button variant="danger" className="!px-3 !py-1 text-xs" onClick={() => void removeStaff(u)}>
                          حذف
                        </Button>
                      ) : (
                        <span className="text-[11px] text-slate-500">—</span>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} title="إضافة عضو فريق">
        <form onSubmit={createStaff} className="space-y-4">
          <Field label="الاسم الكامل">
            <Input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </Field>
          <Field label="البريد الإلكتروني">
            <Input type="email" dir="ltr" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="كلمة المرور" hint="8 أحرف على الأقل — سيغيّرها العضو لاحقًا من مساره.">
            <Input type="password" dir="ltr" minLength={8} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <Field label="الدور">
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="ANALYST">محلل معتمد</option>
              <option value="SUPPORT_AGENT">دعم فني</option>
            </Select>
          </Field>
          {formError ? <ErrorNote message={formError} /> : null}
          <Button type="submit" className="w-full py-3" disabled={busy}>
            {busy ? 'جارٍ الإنشاء...' : 'إنشاء الحساب'}
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
