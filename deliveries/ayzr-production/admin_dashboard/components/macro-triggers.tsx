'use client';

import { useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { Button, Card, CardHeader } from '@/components/ui';
import type { Signal } from '@/lib/types';

/** One-Click Analyst Macro Triggers — status + timeline + socket + FCM in one tap. */
export function MacroTriggers({
  signal,
  onDone,
  onError,
}: {
  signal: Signal;
  onDone: (message: string) => void | Promise<void>;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState<string>('');

  async function fire(eventType: string, label: string) {
    setBusy(eventType);
    onError('');
    try {
      await api.post(`/signals/${signal.id}/trigger`, { eventType });
      await onDone(`⚡ ${label} — تم تحديث البطاقة + الشريط الزمني + البث المباشر + الإشعارات في أقل من ثانية.`);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  const actions = useMemo(
    () => [
      { key: 'TP1_HIT', label: '[تحقيق TP1]', variant: 'emerald' as const },
      { key: 'TP2_HIT', label: '[تحقيق TP2]', variant: 'emerald' as const },
      { key: 'TP3_HIT', label: '[تحقيق TP3]', variant: 'emerald' as const },
      { key: 'BREAK_EVEN_SECURED', label: '[تأمين الدخول]', variant: 'gold' as const },
      { key: 'BE_HIT', label: '[ضرب التأمين BE]', variant: 'gold' as const },
      { key: 'SL_HIT', label: '[ضرب وقف الخسارة]', variant: 'danger' as const },
      { key: 'CLOSED_MANUAL', label: '[إغلاق يدوي]', variant: 'plain' as const },
    ],
    [],
  );

  return (
    <Card className="border-gold-soft">
      <CardHeader
        title="أزرار المحلل الذكية 24/7"
        subtitle="ضغطة واحدة: تحديث البطاقة + سطر زمني + بث Socket.IO + إشعارات Push بلغة كل مستخدم"
      />
      <div className="flex flex-wrap gap-2 px-5 py-4">
        {actions.map((a) => (
          <Button key={a.key} variant={a.variant} disabled={busy !== ''} onClick={() => fire(a.key, a.label)}>
            {busy === a.key ? '...' : a.label}
          </Button>
        ))}
      </div>
    </Card>
  );
}
