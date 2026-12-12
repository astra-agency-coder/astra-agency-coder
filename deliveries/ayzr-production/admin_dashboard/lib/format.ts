export const SIGNAL_STATUS_LABELS: Record<string, { ar: string; color: string }> = {
  ACTIVE: { ar: 'نشطة', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40' },
  TP1_HIT: { ar: 'تحقق الهدف 1', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40' },
  TP2_HIT: { ar: 'تحقق الهدف 2', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40' },
  TP3_HIT: { ar: 'تحقق الهدف 3', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40' },
  BREAK_EVEN_SECURED: { ar: 'تم تأمين الدخول', color: 'bg-gold/15 text-gold-bright border-gold-soft' },
  BE_HIT: { ar: 'ضرب التأمين (خروج آمن)', color: 'bg-gold/15 text-gold-bright border-gold-soft' },
  SL_HIT: { ar: 'ضرب وقف الخسارة', color: 'bg-crimson/15 text-crimson border-crimson/40' },
  CLOSED_MANUAL: { ar: 'إغلاق يدوي', color: 'bg-slate-500/15 text-slate-300 border-slate-500/40' },
};

export const TIER_LABELS: Record<string, { ar: string; color: string }> = {
  VIP_GOLD: { ar: 'VIP Gold', color: 'bg-gold/15 text-gold-bright border-gold-soft' },
  PRO: { ar: 'Pro', color: 'bg-sky-500/15 text-sky-300 border-sky-500/40' },
  FREE: { ar: 'مجاني', color: 'bg-slate-500/15 text-slate-300 border-slate-500/40' },
};

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'مدير عام',
  ANALYST: 'محلل معتمد',
  SUPPORT_AGENT: 'دعم فني',
  USER: 'متداول',
};

export function fmtNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

export function fmtPrice(n: number): string {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

export function fmtDateTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('ar', {
    dateStyle: 'medium',
    timeStyle: 'short',
    numberingSystem: 'latn',
  }).format(d);
}

export function fmtRelative(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'الآن';
  if (mins < 60) return `قبل ${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `قبل ${hours} ساعة`;
  return fmtDateTime(d);
}
