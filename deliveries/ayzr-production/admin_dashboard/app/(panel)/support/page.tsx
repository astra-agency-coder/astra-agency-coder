'use client';

import { FormEvent, useEffect, useState } from 'react';
import { api, getToken } from '@/lib/api';
import { connectSocket } from '@/lib/socket';
import type { Ticket, TicketMessage } from '@/lib/types';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorNote,
  Input,
  Spinner,
  Textarea,
} from '@/components/ui';
import { fmtRelative } from '@/lib/format';

const STATUS_BADGE: Record<string, string> = {
  OPEN: 'border-gold-soft bg-gold/15 text-gold-bright',
  ANSWERED: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400',
  CLOSED: 'border-white/10 bg-white/5 text-slate-400',
};

const PRIORITY_LABEL: Record<number, string> = { 3: 'VIP Gold', 2: 'Pro', 1: 'Free' };

export default function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get<{ tickets: Ticket[] }>('/support/tickets');
      setTickets(res.tickets);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function openTicket(t: Ticket) {
    setSelected(t);
    try {
      const res = await api.get<{ messages: TicketMessage[] }>(`/support/tickets/${t.id}`);
      setMessages(res.messages);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    void load();
    const token = getToken();
    if (!token) return;
    const socket = connectSocket(token);
    // Live counter socket keeps the connection warm; ticket queue refreshes on demand.
    return () => { socket.disconnect(); };
  }, []);

  async function sendReply(e: FormEvent) {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    setBusy(true);
    setError('');
    try {
      await api.post(`/support/tickets/${selected.id}/messages`, { message: reply.trim() });
      setReply('');
      setNotice('✅ أُرسل الرد — حالة التذكرة أصبحت (تم الرد).');
      await load();
      const fresh = await api.get<{ tickets: Ticket[] }>('/support/tickets');
      const updated = fresh.tickets.find((t) => t.id === selected.id);
      if (updated) {
        setSelected(updated);
        await openTicket(updated);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function closeTicket(t: Ticket) {
    try {
      await api.patch(`/support/tickets/${t.id}/status`, { status: 'CLOSED' });
      setNotice('🔒 أُغلقت التذكرة.');
      await load();
      if (selected?.id === t.id) setSelected(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-white">الدعم الفني بأولوية الأشتراكات</h1>
        <p className="mt-1 text-sm text-slate-400">طابور مرتب تلقائيًا: VIP Gold ثم Pro ثم Free — الردود مقتصرة على أسئلة السوق والتداول</p>
      </header>

      {notice ? <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400">{notice}</div> : null}
      {error ? <ErrorNote message={error} /> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="طابور التذاكر" subtitle="مرتب بالأولوية ثم الأحدث" />
          {tickets.length === 0 ? (
            <EmptyState text="لا تذاكر مفتوحة — الصف هادئ 🎉" />
          ) : (
            <ul className="divide-y divide-white/5">
              {tickets.map((t) => (
                <li
                  key={t.id}
                  className={`cursor-pointer px-5 py-3.5 transition hover:bg-white/3 ${selected?.id === t.id ? 'bg-white/5' : ''}`}
                  onClick={() => void openTicket(t)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-white">{t.subject}</p>
                    <Badge className={STATUS_BADGE[t.status] ?? ''}>{t.status === 'OPEN' ? 'مفتوحة' : t.status === 'ANSWERED' ? 'تم الرد' : 'مغلقة'}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {t.user.fullName} • {PRIORITY_LABEL[t.priorityWeight] ?? 'Free'} • {fmtRelative(t.lastMessageAt)} • {t.messageCount} رسالة
                  </p>
                  {t.lastMessage ? (
                    <p className="mt-1.5 line-clamp-1 text-[11px] text-slate-500">{t.lastMessage.messageText}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title={selected ? `محادثة: ${selected.subject}` : 'محادثة'}
            subtitle={selected ? `${selected.user.fullName} — ${PRIORITY_LABEL[selected.priorityWeight]}` : 'اختر تذكرة من الطابور'}
            actions={
              selected && selected.status !== 'CLOSED' ? (
                <Button variant="danger" className="!px-3 !py-1 text-xs" onClick={() => void closeTicket(selected)}>
                  إغلاق التذكرة
                </Button>
              ) : null
            }
          />
          {!selected ? (
            <EmptyState text="اختر تذكرة لعرض المحادثة والرد." />
          ) : (
            <div className="flex max-h-[480px] flex-col">
              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                {messages.map((m) => {
                  const mine = m.sender.role !== 'USER';
                  return (
                    <div key={m.id} className={mine ? 'text-left' : 'text-right'} dir={mine ? 'ltr' : 'rtl'}>
                      <div
                        className={`inline-block max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                          mine ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-100' : 'border border-white/10 bg-obsidian-soft text-slate-100'
                        }`}
                      >
                        {m.messageText}
                      </div>
                      <p className="mt-1 text-[10px] text-slate-500">
                        {m.sender.fullName} {mine ? '(الفريق)' : ''} • {fmtRelative(m.createdAt)}
                      </p>
                    </div>
                  );
                })}
              </div>
              {selected.status !== 'CLOSED' ? (
                <form onSubmit={sendReply} className="border-t border-white/8 p-4">
                  <Textarea
                    rows={2}
                    placeholder="اكتب ردك (أسئلة السوق والتداول فقط — بدون نصائح استثمارية مؤكدة)..."
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                  />
                  <Button type="submit" className="mt-2 w-full" disabled={busy || !reply.trim()}>
                    {busy ? 'جارٍ الإرسال...' : 'إرسال الرد'}
                  </Button>
                </form>
              ) : (
                <p className="border-t border-white/8 px-5 py-4 text-center text-xs text-slate-500">هذه التذكرة مغلقة.</p>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
