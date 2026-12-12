'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, getToken } from '@/lib/api';
import { connectSocket } from '@/lib/socket';
import type { Signal, SignalUpdate } from '@/lib/types';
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
  Textarea,
} from '@/components/ui';
import { SIGNAL_STATUS_LABELS, fmtNumber, fmtPrice, fmtRelative } from '@/lib/format';
import { MacroTriggers } from '@/components/macro-triggers';
import { DripPanel } from '@/components/drip-panel';

const emptyForm = {
  symbol: 'XAUUSD',
  direction: 'BUY',
  entryPrice: '',
  tp1Price: '',
  tp2Price: '',
  tp3Price: '',
  slPrice: '',
  breakEvenPrice: '',
  minTier: 'VIP_GOLD',
  analystNoteAr: '',
  analystNoteEn: '',
};

export default function SignalsPage() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  const [selected, setSelected] = useState<Signal | null>(null);
  const [timeline, setTimeline] = useState<SignalUpdate[]>([]);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get<{ signals: Signal[] }>('/admin/signals?take=100');
      setSignals(res.signals);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // Live counters + status updates pushed by the API (drip booster & triggers).
    const token = getToken();
    if (!token) return;
    const socket = connectSocket(token);
    const onCounters = (payload: { signalId: string; likes: number; registrations: number }) => {
      setSignals((prev) =>
        prev.map((s) => (s.id === payload.signalId ? { ...s, likes: payload.likes, registrations: payload.registrations } : s)),
      );
    };
    const onStatus = (payload: { signalId: string; status: string; pipsResult: number }) => {
      setSignals((prev) =>
        prev.map((s) => (s.id === payload.signalId ? { ...s, status: payload.status, pipsResult: payload.pipsResult } : s)),
      );
    };
    socket.on('signal:counters', onCounters);
    socket.on('signal:status', onStatus);
    return () => {
      socket.off('signal:counters', onCounters);
      socket.off('signal:status', onStatus);
    };
  }, []);

  async function openDetail(signal: Signal) {
    setSelected(signal);
    setTimeline([]);
    try {
      const res = await api.get<{ timeline: SignalUpdate[] }>(`/signals/${signal.id}`);
      setTimeline(res.timeline);
    } catch {
      /* timeline is optional in the admin view */
    }
  }

  async function createSignal(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setFormError('');
    setNotice('');
    try {
      const body = {
        symbol: form.symbol,
        direction: form.direction,
        entryPrice: Number(form.entryPrice),
        tp1Price: Number(form.tp1Price),
        ...(form.tp2Price ? { tp2Price: Number(form.tp2Price) } : {}),
        ...(form.tp3Price ? { tp3Price: Number(form.tp3Price) } : {}),
        slPrice: Number(form.slPrice),
        ...(form.breakEvenPrice ? { breakEvenPrice: Number(form.breakEvenPrice) } : {}),
        minTier: form.minTier,
        ...(form.analystNoteAr ? { analystNoteAr: form.analystNoteAr } : {}),
        ...(form.analystNoteEn ? { analystNoteEn: form.analystNoteEn } : {}),
      };
      await api.post('/signals', body);
      setCreateOpen(false);
      setForm(emptyForm);
      setNotice('✅ تم نشر التوصية — أُرسلت إشعارات الفتح للمشتركين المؤهلين.');
      await load();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setCreating(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">التوصيات</h1>
          <p className="mt-1 text-sm text-slate-400">إدارة توصيات الذهب — أزرار المحلل الذكية ومحرك النمو التدريجي</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>+ توصية جديدة</Button>
      </header>

      {notice ? <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400">{notice}</div> : null}
      {error ? <ErrorNote message={error} /> : null}

      {signals.length === 0 ? (
        <EmptyState text="لا توجد توصيات — ابدأ بنشر أول توصية." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {signals.map((s) => (
            <Card key={s.id} className={`border-r-4 ${s.direction === 'BUY' ? 'border-r-gold' : 'border-r-crimson'}`}>
              <CardHeader
                title={`${s.symbol} — ${s.direction === 'BUY' ? 'توصية شراء' : 'توصية بيع'}`}
                subtitle={`${fmtRelative(s.publishedAt)} • الحد الأدنى: ${s.minTier}`}
                actions={
                  <Badge className={SIGNAL_STATUS_LABELS[s.status]?.color ?? ''}>
                    {SIGNAL_STATUS_LABELS[s.status]?.ar ?? s.status}
                  </Badge>
                }
              />
              <div className="grid grid-cols-3 gap-2 px-5 py-3 text-xs">
                <Level label="Entry" value={fmtPrice(s.entryPrice)} />
                <Level label="TP1" value={fmtPrice(s.tp1Price)} hit={s.status !== 'ACTIVE'} />
                <Level label="TP2" value={s.tp2Price ? fmtPrice(s.tp2Price) : '—'} />
                <Level label="TP3" value={s.tp3Price ? fmtPrice(s.tp3Price) : '—'} />
                <Level label="SL" value={fmtPrice(s.slPrice)} danger />
                <Level label="BE" value={s.breakEvenPrice ? fmtPrice(s.breakEvenPrice) : '—'} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 px-5 py-3 text-sm">
                <div className="flex items-center gap-3 text-slate-300">
                  <span>❤️ {fmtNumber(s.likes)}</span>
                  <span>🔖 {fmtNumber(s.registrations)}</span>
                </div>
                <Button variant="ghost" onClick={() => openDetail(s)}>
                  لوحة المحلل والتحكم ←
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Detail dialog: macro triggers + drip booster */}
      <Dialog open={selected !== null} onClose={() => setSelected(null)} title="لوحة المحلل والتحكم" wide>
        {selected ? (
          <div className="space-y-5">
            <MacroTriggers
              signal={selected}
              onDone={async (message) => {
                setNotice(message);
                await load();
                // Refresh the selected signal's final state from the admin list.
                const fresh = await api.get<{ signals: Signal[] }>('/admin/signals?take=100').catch(() => null);
                const updated = fresh?.signals.find((s) => s.id === selected.id);
                if (updated) setSelected(updated);
              }}
              onError={setFormError}
            />
            <DripPanel signalId={selected.id} />
            <div>
              <h4 className="mb-2 text-sm font-bold text-gold-bright">الشريط الزمني المباشر</h4>
              <TimelineView items={timeline} />
            </div>
          </div>
        ) : null}
      </Dialog>

      {/* Create dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="نشر توصية جديدة" wide>
        <form onSubmit={createSignal} className="grid gap-4 md:grid-cols-2">
          <Field label="الرمز">
            <Select value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })}>
              {['XAUUSD', 'XAGUSD', 'BTCUSD', 'ETHUSD', 'EURUSD', 'GBPUSD', 'USDJPY'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="الاتجاه">
            <Select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })}>
              <option value="BUY">شراء BUY</option>
              <option value="SELL">بيع SELL</option>
            </Select>
          </Field>
          <Field label="سعر الدخول Entry">
            <Input type="number" step="0.01" dir="ltr" required value={form.entryPrice} onChange={(e) => setForm({ ...form, entryPrice: e.target.value })} />
          </Field>
          <Field label="الهدف الأول TP1">
            <Input type="number" step="0.01" dir="ltr" required value={form.tp1Price} onChange={(e) => setForm({ ...form, tp1Price: e.target.value })} />
          </Field>
          <Field label="الهدف الثاني TP2 (اختياري)">
            <Input type="number" step="0.01" dir="ltr" value={form.tp2Price} onChange={(e) => setForm({ ...form, tp2Price: e.target.value })} />
          </Field>
          <Field label="الهدف الثالث TP3 (اختياري)">
            <Input type="number" step="0.01" dir="ltr" value={form.tp3Price} onChange={(e) => setForm({ ...form, tp3Price: e.target.value })} />
          </Field>
          <Field label="وقف الخسارة SL" hint="للشراء: أقل من الدخول — للبيع: أعلى من الدخول">
            <Input type="number" step="0.01" dir="ltr" required value={form.slPrice} onChange={(e) => setForm({ ...form, slPrice: e.target.value })} />
          </Field>
          <Field label="سعر التأمين Break-Even (اختياري)">
            <Input type="number" step="0.01" dir="ltr" value={form.breakEvenPrice} onChange={(e) => setForm({ ...form, breakEvenPrice: e.target.value })} />
          </Field>
          <Field label="الحد الأدنى للاشتراك">
            <Select value={form.minTier} onChange={(e) => setForm({ ...form, minTier: e.target.value })}>
              <option value="VIP_GOLD">VIP Gold</option>
              <option value="PRO">Pro</option>
              <option value="FREE">مجاني</option>
            </Select>
          </Field>
          <div className="md:col-span-2">
            <Field label="ملاحظة المحلل (عربي)">
              <Textarea rows={2} value={form.analystNoteAr} onChange={(e) => setForm({ ...form, analystNoteAr: e.target.value })} />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Analyst note (English)">
              <Textarea rows={2} dir="ltr" value={form.analystNoteEn} onChange={(e) => setForm({ ...form, analystNoteEn: e.target.value })} />
            </Field>
          </div>
          {formError ? <div className="md:col-span-2"><ErrorNote message={formError} /></div> : null}
          <div className="md:col-span-2">
            <Button type="submit" className="w-full py-3 text-base" disabled={creating}>
              {creating ? 'جارٍ النشر...' : 'نشر التوصية وإشعار المشتركين'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function Level({ label, value, hit = false, danger = false }: { label: string; value: string; hit?: boolean; danger?: boolean }) {
  return (
    <div className={`rounded-lg border px-2.5 py-1.5 ${danger ? 'border-crimson/40 bg-crimson/10' : hit ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-white/10 bg-obsidian-soft'}`}>
      <span className="text-[10px] text-slate-400">{label}</span>
      <p dir="ltr" className={`font-mono text-xs font-bold ${danger ? 'text-crimson' : hit ? 'text-emerald-400' : 'text-white'}`}>{value}</p>
    </div>
  );
}

function TimelineView({ items }: { items: SignalUpdate[] }) {
  if (items.length === 0) return <p className="text-xs text-slate-500">لا تحديثات بعد — ستظهر أحداث المحلل هنا فور الضغط على الأزرار.</p>;
  return (
    <ol className="space-y-2">
      {items.map((u) => (
        <li key={u.id} className="rounded-xl border border-white/8 bg-obsidian-soft px-3.5 py-2.5">
          <p className="text-sm text-slate-100">{u.messageAr}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">{fmtRelative(u.createdAt)} • {u.eventType}</p>
        </li>
      ))}
    </ol>
  );
}
