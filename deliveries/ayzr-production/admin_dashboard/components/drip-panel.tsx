'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { Button, Card, CardHeader, Field, Input } from '@/components/ui';

/** Smart Drip Growth Booster — instant boost or organic drip curve via BullMQ. */
export function DripPanel({ signalId }: { signalId: string }) {
  const [likes, setLikes] = useState('350');
  const [regs, setRegs] = useState('950');
  const [minutes, setMinutes] = useState('30');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function startDrip() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await api.post<{ durationMs: number }>(`/admin/signals/${signalId}/drip`, {
        likesTarget: Number(likes || 0),
        registrationsTarget: Number(regs || 0),
        durationMinutes: Number(minutes || 30),
      });
      setMsg(`🌱 انطلق منحنى النمو الطبيعي — سيتزايد العدادان تدريجيًا خلال ${Math.round(res.durationMs / 60000)} دقيقة (كل 8–25 ثانية).`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function instant(likesN: number, regsN: number) {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await api.post(`/admin/signals/${signalId}/boost`, { likes: likesN, registrations: regsN });
      setMsg(`⚡ تعزيز فوري: +${likesN} إعجاب و+${regsN} تسجيل — تم بث العدادات الجديدة فورًا.`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader title="محرك زيادة التفاعلات التدريجي الذكي" subtitle="تعزيز فوري أو منحنى نمو طبيعي (BullMQ) تتبعه العدادات حيًا على شاشات المستخدمين" />
      <div className="grid gap-3 px-5 py-4 md:grid-cols-3">
        <Field label="هدف الإعجابات">
          <Input type="number" dir="ltr" value={likes} onChange={(e) => setLikes(e.target.value)} />
        </Field>
        <Field label="هدف تسجيل الصفقات">
          <Input type="number" dir="ltr" value={regs} onChange={(e) => setRegs(e.target.value)} />
        </Field>
        <Field label="المدة (دقيقة)">
          <Input type="number" dir="ltr" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-white/8 px-5 py-4">
        <Button onClick={() => instant(Number(likes || 0), Number(regs || 0))} disabled={busy} variant="plain">
          ⚡ تعزيز فوري
        </Button>
        <Button onClick={startDrip} disabled={busy}>
          🌱 منحنى النمو الطبيعي
        </Button>
      </div>
      {msg ? <p className="px-5 pb-4 text-xs text-emerald-400">{msg}</p> : null}
      {err ? <p className="px-5 pb-4 text-xs text-crimson">{err}</p> : null}
    </Card>
  );
}
