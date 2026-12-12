'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { DailyReport } from '@/lib/types';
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
import { fmtDateTime } from '@/lib/format';

const todayIso = (): string => new Date().toISOString().slice(0, 10);

const emptyForm = {
  reportDate: todayIso(),
  summaryAr: '',
  summaryEn: '',
  supportLevels: '',
  resistanceLevels: '',
  outlookAr: '',
  outlookEn: '',
};

export default function ReportsPage() {
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DailyReport | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await api.get<{ reports: DailyReport[] }>('/reports');
      setReports(res.reports);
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
    setForm({ ...emptyForm, reportDate: todayIso() });
    setFormError('');
    setOpen(true);
  }

  function openEdit(r: DailyReport) {
    setEditing(r);
    setForm({
      reportDate: r.reportDate.slice(0, 10),
      summaryAr: r.summaryAr,
      summaryEn: r.summaryEn,
      supportLevels: r.supportLevels ?? '',
      resistanceLevels: r.resistanceLevels ?? '',
      outlookAr: r.outlookAr ?? '',
      outlookEn: r.outlookEn ?? '',
    });
    setFormError('');
    setOpen(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      await api.post('/reports', {
        reportDate: form.reportDate,
        summaryAr: form.summaryAr,
        summaryEn: form.summaryEn,
        ...(form.supportLevels ? { supportLevels: form.supportLevels } : {}),
        ...(form.resistanceLevels ? { resistanceLevels: form.resistanceLevels } : {}),
        ...(form.outlookAr ? { outlookAr: form.outlookAr } : {}),
        ...(form.outlookEn ? { outlookEn: form.outlookEn } : {}),
      });
      setOpen(false);
      setNotice('✅ حُفظ التقرير — ظهر في التطبيق فورًا مع زر تحميل التقرير PDF (م watermark لكل مستخدم).');
      await load();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(r: DailyReport) {
    try {
      await api.delete(`/reports/${r.id}`);
      setNotice('🗑️ حُذف التقرير.');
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
          <h1 className="text-2xl font-extrabold text-white">التقارير اليومية الشاملة</h1>
          <p className="mt-1 text-sm text-slate-400">تحليل الذهب والعملات — المستويات الرئيسية ونبذة المحلل وتحميل PDF مُخصص</p>
        </div>
        <Button onClick={openCreate}>+ تقرير اليوم</Button>
      </header>

      {notice ? <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400">{notice}</div> : null}
      {error ? <ErrorNote message={error} /> : null}

      {reports.length === 0 ? (
        <EmptyState text="لا توجد تقارير بعد." />
      ) : (
        <div className="space-y-4">
          {reports.map((r) => (
            <Card key={r.id}>
              <CardHeader
                title={`التقرير اليومي — ${r.reportDate.slice(0, 10)}`}
                subtitle={`نُشر ${fmtDateTime(r.createdAt ?? r.reportDate)}`}
                actions={
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => openEdit(r)}>تعديل</Button>
                    <Button variant="danger" onClick={() => remove(r)}>حذف</Button>
                  </div>
                }
              />
              <div className="px-5 py-4">
                <p className="text-sm leading-7 text-slate-200">{r.summaryAr}</p>
                <div className="mt-3 grid gap-2 text-xs md:grid-cols-2">
                  {r.supportLevels ? (
                    <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-400" dir="ltr">
                      Support: {r.supportLevels}
                    </p>
                  ) : null}
                  {r.resistanceLevels ? (
                    <p className="rounded-xl border border-crimson/30 bg-crimson/10 px-3 py-2 text-crimson" dir="ltr">
                      Resistance: {r.resistanceLevels}
                    </p>
                  ) : null}
                </div>
                {r.outlookAr ? <p className="mt-3 text-xs leading-6 text-slate-400">📊 {r.outlookAr}</p> : null}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title={editing ? 'تعديل التقرير' : 'تقرير يومي جديد'} wide>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="التاريخ">
              <Input type="date" dir="ltr" required value={form.reportDate} onChange={(e) => setForm({ ...form, reportDate: e.target.value })} />
            </Field>
            <Field label="الدعوم (مفصولة بـ |)">
              <Input dir="ltr" placeholder="2615.00 | 2605.00" value={form.supportLevels} onChange={(e) => setForm({ ...form, supportLevels: e.target.value })} />
            </Field>
            <Field label="المقاومات (مفصولة بـ |)">
              <Input dir="ltr" placeholder="2639.00 | 2650.00" value={form.resistanceLevels} onChange={(e) => setForm({ ...form, resistanceLevels: e.target.value })} />
            </Field>
          </div>
          <Field label="الخلاصة اليومية (عربي)">
            <Textarea rows={3} required value={form.summaryAr} onChange={(e) => setForm({ ...form, summaryAr: e.target.value })} />
          </Field>
          <Field label="Daily summary (English)">
            <Textarea rows={3} required dir="ltr" value={form.summaryEn} onChange={(e) => setForm({ ...form, summaryEn: e.target.value })} />
          </Field>
          <Field label="نبذة المحلل (عربي)">
            <Textarea rows={2} value={form.outlookAr} onChange={(e) => setForm({ ...form, outlookAr: e.target.value })} />
          </Field>
          <Field label="Analyst outlook (English)">
            <Textarea rows={2} dir="ltr" value={form.outlookEn} onChange={(e) => setForm({ ...form, outlookEn: e.target.value })} />
          </Field>
          {formError ? <ErrorNote message={formError} /> : null}
          <Button type="submit" className="w-full py-3" disabled={busy}>
            {busy ? 'جارٍ الحفظ...' : 'حفظ ونشر التقرير'}
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
