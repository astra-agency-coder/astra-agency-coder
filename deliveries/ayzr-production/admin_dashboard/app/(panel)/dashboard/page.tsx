'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type { Overview, Signal } from '@/lib/types';
import { Badge, Card, CardHeader, ErrorNote, Spinner, Stat } from '@/components/ui';
import { SIGNAL_STATUS_LABELS, fmtNumber, fmtPrice, fmtRelative } from '@/lib/format';

export default function DashboardPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get<Overview>('/admin/overview'), api.get<{ signals: Signal[] }>('/admin/signals?take=6')])
      .then(([ov, sg]) => {
        setOverview(ov);
        setSignals(sg.signals);
      })
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner />;
  if (error) return <ErrorNote message={error} />;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold text-white">النظرة العامة</h1>
        <p className="mt-1 text-sm text-slate-400">حالة المنصة المباشرة — توصيات الذهب والمشتركون والدعم الفني</p>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="إجمالي المتداولين" value={fmtNumber(overview?.users ?? 0)} />
        <Stat label="مشتركون VIP Gold" value={fmtNumber(overview?.vipGoldUsers ?? 0)} accent="text-gold-bright" />
        <Stat label="التوصيات النشطة" value={fmtNumber(overview?.activeSignals ?? 0)} accent="text-emerald-400" hint={`من ${fmtNumber(overview?.signals ?? 0)} إجمالي`} />
        <Stat label="تذاكر الدعم المفتوحة" value={fmtNumber(overview?.openTickets ?? 0)} accent="text-crimson" />
        <Stat label="رسائل المحلل" value={fmtNumber(overview?.broadcasts ?? 0)} accent="text-sky-300" />
        <Stat label="التقارير اليومية" value={fmtNumber(overview?.reports ?? 0)} accent="text-slate-200" />
      </div>

      <Card>
        <CardHeader
          title="أحدث التوصيات"
          subtitle="آخر 6 توصيات منشورة مع العدادات المباشرة"
          actions={
            <Link href="/signals">
              <button className="rounded-xl border border-gold-soft bg-gold/15 px-3 py-1.5 text-xs font-bold text-gold-bright hover:bg-gold/25">
                إدارة التوصيات ←
              </button>
            </Link>
          }
        />
        <div className="overflow-x-auto p-2">
          <table className="ayzr-table w-full min-w-[640px]">
            <thead>
              <tr>
                <th>الرمز</th>
                <th>الاتجاه</th>
                <th>الدخول</th>
                <th>الحالة</th>
                <th>النقاط</th>
                <th>الإعجابات</th>
                <th>السجلات</th>
                <th>النشر</th>
              </tr>
            </thead>
            <tbody>
              {signals.map((s) => (
                <tr key={s.id}>
                  <td className="font-bold text-white">{s.symbol}</td>
                  <td>
                    <Badge className={s.direction === 'BUY' ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400' : 'border-crimson/40 bg-crimson/15 text-crimson'}>
                      {s.direction === 'BUY' ? 'شراء' : 'بيع'}
                    </Badge>
                  </td>
                  <td dir="ltr" className="text-left font-mono">{fmtPrice(s.entryPrice)}</td>
                  <td>
                    <Badge className={SIGNAL_STATUS_LABELS[s.status]?.color ?? 'border-white/10 bg-white/5 text-slate-300'}>
                      {SIGNAL_STATUS_LABELS[s.status]?.ar ?? s.status}
                    </Badge>
                  </td>
                  <td className={s.pipsResult >= 0 ? 'text-emerald-400' : 'text-crimson'} dir="ltr">
                    {s.pipsResult >= 0 ? '+' : ''}{s.pipsResult}
                  </td>
                  <td>❤️ {fmtNumber(s.likes)}</td>
                  <td>🔖 {fmtNumber(s.registrations)}</td>
                  <td className="text-slate-400">{fmtRelative(s.publishedAt)}</td>
                </tr>
              ))}
              {signals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">لا توجد توصيات بعد — أنشئ أول توصية من صفحة التوصيات.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
