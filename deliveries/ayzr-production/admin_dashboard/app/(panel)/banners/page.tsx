'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Banner } from '@/lib/types';
import {
  Button,
  Card,
  CardHeader,
  Dialog,
  EmptyState,
  ErrorNote,
  Field,
  Input,
  Spinner,
  Textarea,
} from '@/components/ui';
import { fmtRelative } from '@/lib/format';

const emptyForm = {
  titleAr: '',
  titleEn: '',
  subtitleAr: '',
  subtitleEn: '',
  ctaTextAr: 'انضم الآن',
  ctaTextEn: 'Join Now',
  actionUrl: 'ayzr://subscribe/vip',
  sortOrder: 1,
};

export default function BannersPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await api.get<{ banners: Banner[] }>('/banners/all');
      setBanners(res.banners);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setOpen(true);
  }

  function openEdit(b: Banner) {
    setEditing(b);
    setForm({
      titleAr: b.titleAr,
      titleEn: b.titleEn,
      subtitleAr: b.subtitleAr ?? '',
      subtitleEn: b.subtitleEn ?? '',
      ctaTextAr: b.ctaTextAr ?? '',
      ctaTextEn: b.ctaTextEn ?? '',
      actionUrl: b.actionUrl ?? '',
      sortOrder: b.sortOrder,
    });
    setFormError('');
    setOpen(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      const body = {
        titleAr: form.titleAr,
        titleEn: form.titleEn,
        ...(form.subtitleAr ? { subtitleAr: form.subtitleAr } : {}),
        ...(form.subtitleEn ? { subtitleEn: form.subtitleEn } : {}),
        ...(form.ctaTextAr ? { ctaTextAr: form.ctaTextAr } : {}),
        ...(form.ctaTextEn ? { ctaTextEn: form.ctaTextEn } : {}),
        ...(form.actionUrl ? { actionUrl: form.actionUrl } : {}),
        sortOrder: Number(form.sortOrder) || 0,
      };
      if (editing) {
        await api.patch(`/banners/${editing.id}`, body);
        setNotice('✅ تم تحديث البانر.');
      } else {
        await api.post('/banners', body);
        setNotice('✅ تمت إضافة البانر إلى الكاروسيل فورًا.');
      }
      setOpen(false);
      await load();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(b: Banner) {
    try {
      await api.patch(`/banners/${b.id}`, { isActive: !b.isActive });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(b: Banner) {
    try {
      await api.delete(`/banners/${b.id}`);
      setNotice('🗑️ حُذف البانر.');
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">البانرات الترويجية</h1>
          <p className="mt-1 text-sm text-slate-400">كاروسيل الصفحة الرئيسية — عروض VIP وخصومات العملات الرقمية وعروض 24/7</p>
        </div>
        <Button onClick={openCreate}>+ بانر جديد</Button>
      </header>

      {notice ? <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400">{notice}</div> : null}
      {error ? <ErrorNote message={error} /> : null}

      {banners.length === 0 ? (
        <EmptyState text="لا توجد بانرات." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {banners.map((b) => (
            <Card key={b.id} className={b.isActive ? 'border-gold-soft' : 'opacity-60'}>
              <CardHeader
                title={b.titleAr}
                subtitle={`${b.titleEn} • ترتيب ${b.sortOrder}`}
                actions={
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      b.isActive ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400' : 'border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    {b.isActive ? 'مفعّل' : 'معطل'}
                  </span>
                }
              />
              <div className="px-5 py-3 text-sm text-slate-200">
                {b.subtitleAr ? <p className="mb-1">{b.subtitleAr}</p> : null}
                {b.subtitleEn ? <p dir="ltr" className="text-left text-xs text-slate-500">{b.subtitleEn}</p> : null}
                {b.ctaTextAr ? (
                  <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-gold-soft bg-gold/15 px-3 py-1.5 text-xs font-bold text-gold-bright">
                    {b.ctaTextAr}
                    {b.ctaTextEn ? <span dir="ltr">/ {b.ctaTextEn}</span> : null}
                  </div>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2 border-t border-white/8 px-5 py-3">
                <Button variant="ghost" onClick={() => openEdit(b)}>تعديل</Button>
                <Button variant={b.isActive ? 'plain' : 'emerald'} onClick={() => toggleActive(b)}>
                  {b.isActive ? 'تعطيل' : 'تفعيل'}
                </Button>
                <Button variant="danger" onClick={() => remove(b)}>حذف</Button>
                <span className="ms-auto self-center text-[11px] text-slate-500">{fmtRelative(b.createdAt ?? new Date())}</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title={editing ? 'تعديل البانر' : 'بانر جديد'} wide>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="العنوان (عربي)">
              <Input required value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} />
            </Field>
            <Field label="Title (English)">
              <Input required dir="ltr" value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} />
            </Field>
            <Field label="الوصف (عربي)">
              <Textarea rows={2} value={form.subtitleAr} onChange={(e) => setForm({ ...form, subtitleAr: e.target.value })} />
            </Field>
            <Field label="Subtitle (English)">
              <Textarea rows={2} dir="ltr" value={form.subtitleEn} onChange={(e) => setForm({ ...form, subtitleEn: e.target.value })} />
            </Field>
            <Field label="نص الزر (عربي)">
              <Input value={form.ctaTextAr} onChange={(e) => setForm({ ...form, ctaTextAr: e.target.value })} />
            </Field>
            <Field label="Button text (English)">
              <Input dir="ltr" value={form.ctaTextEn} onChange={(e) => setForm({ ...form, ctaTextEn: e.target.value })} />
            </Field>
            <Field label="رابط الهدف (deep link)">
              <Input dir="ltr" value={form.actionUrl} onChange={(e) => setForm({ ...form, actionUrl: e.target.value })} />
            </Field>
            <Field label="الترتيب">
              <Input type="number" dir="ltr" value={String(form.sortOrder)} onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} />
            </Field>
          </div>
          {formError ? <ErrorNote message={formError} /> : null}
          <Button type="submit" className="w-full py-3" disabled={busy}>
            {busy ? 'جارٍ الحفظ...' : editing ? 'حفظ التعديلات' : 'إضافة البانر'}
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
