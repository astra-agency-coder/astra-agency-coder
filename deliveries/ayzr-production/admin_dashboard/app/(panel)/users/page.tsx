'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { AdminUser } from '@/lib/types';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
  EmptyState,
  ErrorNote,
  Field,
  Input,
  Select,
  Spinner,
} from '@/components/ui';
import { TIER_LABELS, fmtNumber, fmtDateTime } from '@/lib/format';

export default function UsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [tier, setTier] = useState<'FREE' | 'PRO' | 'VIP_GOLD'>('FREE');
  const [expires, setExpires] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(term = '') {
    setLoading(true);
    try {
      const q = term ? `?search=${encodeURIComponent(term)}` : '';
      const res = await api.get<{ users: AdminUser[] }>(`/admin/users${q}`);
      setUsers(res.users);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function openEdit(u: AdminUser) {
    setEditing(u);
    setTier(u.tier);
    setExpires(u.tierExpiresAt ? u.tierExpiresAt.slice(0, 10) : '');
  }

  async function submitTier(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await api.patch(`/admin/users/${editing.id}`, {
        tier,
        ...(expires ? { tierExpiresAt: expires } : {}),
      });
      setNotice(`✅ حُدث اشتراك ${editing.fullName} إلى ${TIER_LABELS[tier]?.ar ?? tier}.`);
      setEditing(null);
      await load(search);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleBan(u: AdminUser) {
    try {
      await api.patch(`/admin/users/${u.id}`, { isBanned: !u.isBanned });
      setNotice(u.isBanned ? `↩️ أُلغي حظر ${u.fullName}.` : `🚫 تم حظر ${u.fullName}.`);
      await load(search);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">المتداولون</h1>
          <p className="mt-1 text-sm text-slate-400">إدارة الاشتراكات (VIP Gold / Pro / Free) وحظر الحسابات المخالفة</p>
        </div>
        <div className="flex gap-2">
          <Input
            placeholder="بحث بالاسم أو البريد..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-56"
            onKeyDown={(e) => {
              if (e.key === 'Enter') void load(search);
            }}
          />
          <Button variant="ghost" onClick={() => void load(search)}>بحث</Button>
        </div>
      </header>

      {notice ? <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400">{notice}</div> : null}
      {error ? <ErrorNote message={error} /> : null}

      <Card>
        <CardHeader title="قائمة الحسابات" subtitle={`${fmtNumber(users.length)} حساب`} />
        {loading ? (
          <Spinner />
        ) : users.length === 0 ? (
          <EmptyState text="لا نتائج." />
        ) : (
          <div className="overflow-x-auto p-2">
            <table className="ayzr-table w-full min-w-[720px]">
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>البريد</th>
                  <th>الاشتراك</th>
                  <th>انتهاء</th>
                  <th>الصفقات المسجلة</th>
                  <th>التسجيل</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="font-bold text-white">
                      {u.fullName}
                      {u.isBanned ? <Badge className="ms-2 border-crimson/40 bg-crimson/15 text-crimson">محظور</Badge> : null}
                    </td>
                    <td dir="ltr" className="text-left text-slate-400">{u.email}</td>
                    <td>
                      <Badge className={TIER_LABELS[u.tier]?.color ?? ''}>{TIER_LABELS[u.tier]?.ar ?? u.tier}</Badge>
                    </td>
                    <td className="text-slate-400" dir="ltr">
                      {u.tierExpiresAt ? u.tierExpiresAt.slice(0, 10) : '—'}
                    </td>
                    <td>{fmtNumber(u.registrationsCount ?? 0)}</td>
                    <td className="text-slate-400">{fmtDateTime(u.createdAt ?? '')}</td>
                    <td>
                      <div className="flex gap-2">
                        <Button variant="gold" className="!px-3 !py-1 text-xs" onClick={() => openEdit(u)}>
                          الاشتراك
                        </Button>
                        <Button variant={u.isBanned ? 'emerald' : 'danger'} className="!px-3 !py-1 text-xs" onClick={() => toggleBan(u)}>
                          {u.isBanned ? 'إلغاء الحظر' : 'حظر'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={`تعديل اشتراك: ${editing?.fullName ?? ''}`}>
        <form onSubmit={submitTier} className="space-y-4">
          <Field label="الخطة">
            <Select value={tier} onChange={(e) => setTier(e.target.value as 'FREE' | 'PRO' | 'VIP_GOLD')}>
              <option value="FREE">Free</option>
              <option value="PRO">Pro</option>
              <option value="VIP_GOLD">VIP Gold</option>
            </Select>
          </Field>
          <Field label="تاريخ الانتهاء (اختياري)">
            <Input type="date" dir="ltr" value={expires} onChange={(e) => setExpires(e.target.value)} />
          </Field>
          <Button type="submit" className="w-full py-3" disabled={busy}>
            {busy ? 'جارٍ الحفظ...' : 'حفظ الاشتراك'}
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
