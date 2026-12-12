'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, getToken } from '@/lib/api';
import { connectSocket } from '@/lib/socket';
import type { Broadcast } from '@/lib/types';
import {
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
  Textarea,
} from '@/components/ui';
import { fmtNumber, fmtRelative } from '@/lib/format';

const emptyForm = {
  titleAr: '',
  titleEn: '',
  bodyAr: '',
  bodyEn: '',
  category: 'announcement',
};

export default function BroadcastsPage() {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await api.get<{ broadcasts: Broadcast[] }>('/broadcasts');
      setBroadcasts(res.broadcasts);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    const token = getToken();
    if (!token) return;
    const socket = connectSocket(token);
    const onNew = (b: Broadcast) => setBroadcasts((prev) => [b, ...prev.filter((x) => x.id !== b.id)]);
    socket.on('broadcast:new', onNew);
    return () => { socket.off('broadcast:new', onNew); }
  }, []);

  async function createBroadcast(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    setNotice('');
    try {
      await api.post('/broadcasts', {
        titleAr: form.titleAr,
        titleEn: form.titleEn,
        bodyAr: form.bodyAr,
        bodyEn: form.bodyEn,
        category: form.category,
      });
      setOpen(false);
      setForm(emptyForm);
      setNotice('📣 تم نشر الرسالة وبثها مباشرةً وإرسال إشعارات Push للمشتركين حسب إعداداتهم.');
      await load();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">رسائل وتحديثات المحلل</h1>
          <p className="mt-1 text-sm text-slate-400">قناة البث المباشر — تنبيهات الذهب والأخبار والإعلانات مع تفاعلات 🔥/👍</p>
        </div>
        <Button onClick={() => setOpen(true)}>+ رسالة جديدة</Button>
      </header>

      {notice ? <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400">{notice}</div> : null}
      {error ? <ErrorNote message={error} /> : null}

      {broadcasts.length === 0 ? (
        <EmptyState text="لا توجد رسائل بعد." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {broadcasts.map((b) => (
            <Card key={b.id}>
              <CardHeader
                title={b.titleAr}
                subtitle={`${b.analystName} • ${fmtRelative(b.createdAt)}`}
                actions={
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-slate-300">
                    {b.category === 'news' ? 'أخبار' : b.category === 'signal' ? 'تنبيه توصية' : 'إعلان'}
                  </span>
                }
              />
              <div className="px-5 py-4">
                <p className="text-sm leading-7 text-slate-200">{b.bodyAr}</p>
                <p dir="ltr" className="mt-2 text-left text-xs leading-5 text-slate-500">{b.bodyEn}</p>
              </div>
              <div className="flex items-center gap-4 border-t border-white/8 px-5 py-3 text-sm text-slate-300">
                <span>🔥 {fmtNumber(b.fires)}</span>
                <span>👍 {fmtNumber(b.likes)}</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="رسالة بث جديدة" wide>
        <form onSubmit={createBroadcast} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="العنوان (عربي)">
              <Input required value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} />
            </Field>
            <Field label="Title (English)">
              <Input required dir="ltr" value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} />
            </Field>
          </div>
          <Field label="النص (عربي)">
            <Textarea rows={3} required value={form.bodyAr} onChange={(e) => setForm({ ...form, bodyAr: e.target.value })} />
          </Field>
          <Field label="Body (English)">
            <Textarea rows={3} required dir="ltr" value={form.bodyEn} onChange={(e) => setForm({ ...form, bodyEn: e.target.value })} />
          </Field>
          <Field label="التصنيف">
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="news">أخبار السوق</option>
              <option value="signal">تنبيه توصية</option>
              <option value="announcement">إعلان</option>
            </Select>
          </Field>
          {formError ? <ErrorNote message={formError} /> : null}
          <Button type="submit" className="w-full py-3" disabled={busy}>
            {busy ? 'جارٍ البث...' : 'نشر + بث مباشر + إشعارات'}
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
