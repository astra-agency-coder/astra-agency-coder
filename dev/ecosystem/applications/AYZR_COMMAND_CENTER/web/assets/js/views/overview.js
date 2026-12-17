'use strict';
/** المجموعة A — القيادة العامة: لوحة القيادة، الحالة الحية للخدمات، التحليلات التنفيذية، آخر النشاطات. */
import { get } from '../api.js';
import { el, badge, fmtDate, fmtNum, money } from '../ui.js';
import { lineChart, donutChart, barChart, legend } from '../charts.js';

function pageHead(title, sub, pulse) {
  return el('div', { class: 'page-head' },
    el('div', {}, el('h1', { class: 'page-title' }, pulse ? el('span', { class: 'pulse' }) : null, title), sub ? el('div', { class: 'page-sub' }, sub) : null));
}

function kpi(value, label, cls, extra) {
  return el('div', { class: `kpi ${cls || ''}` }, el('div', { class: 'v' }, value), el('div', { class: 'l' }, label), extra ? el('div', { class: 'extra' }, extra) : null);
}

// ---------- لوحة القيادة ----------
async function dashboard(root) {
  root.appendChild(pageHead('لوحة القيادة التنفيذية', 'كل الأرقام من بيانات المنظومة الفعلية — المبالغ لكل عملة على حدة دون أي خلط', true));
  const { stats, charts } = await get('/api/overview/dashboard');

  // صف 1: المستخدمون
  root.appendChild(el('div', { class: 'grid k4', style: 'margin-bottom:14px' },
    kpi(fmtNum(stats.users.total), 'إجمالي المستخدمين'),
    kpi(fmtNum(stats.users.active), 'المستخدمون النشطون', 'g', `${fmtNum(stats.users.newLast30d)} جديد آخر 30 يوماً`),
    kpi(fmtNum(stats.users.pro + stats.users.vip), 'مشتركو Pro + VIP Gold', 'gold', `Pro ${stats.users.pro} • VIP ${stats.users.vip}`),
    kpi(fmtNum(stats.users.suspended + stats.users.banned), 'موقوفون / محظورون', 'r')));

  // صف 2: الاشتراكات والدعم والمحللين وMCP
  root.appendChild(el('div', { class: 'grid k4', style: 'margin-bottom:14px' },
    kpi(fmtNum(stats.subscriptions.active), 'الاشتراكات النشطة', '', `${stats.subscriptions.expiring7d} تنتهي خلال 7 أيام`),
    kpi(fmtNum(stats.support.ticketsOpen), 'التذاكر المفتوحة', stats.support.slaBreached ? 'r' : '', `${stats.support.ticketsWaitingStaff} بانتظار الفريق • ${stats.support.slaBreached} تجاوز SLA`),
    kpi(fmtNum(stats.staff.analysts), 'المحللون النشطون', 'p', `من إجمالي ${stats.staff.analystsTotal}`),
    kpi(fmtNum(stats.mcp.activeConnections), 'اتصالات MCP نشطة', '', `${stats.mcp.activeTokens} توكن نشط • ${fmtNum(stats.mcp.requestsToday)} طلب اليوم`)));

  // صف 3: المالية — لكل عملة
  const finCards = el('div', { class: 'grid k4', style: 'margin-bottom:14px' });
  finCards.appendChild(kpi(fmtNum(stats.finance.paymentsCompleted), 'مدفوعات مكتملة', 'g', `${stats.finance.paymentsPending} معلقة • ${stats.finance.paymentsFailed} فاشلة`));
  finCards.appendChild(kpi(fmtNum(stats.finance.rechargesCompleted), 'تعبئات مكتملة', 'p', `${stats.finance.rechargesPending} بانتظار التحقق`));
  for (const c of stats.finance.completedByCurrency) finCards.appendChild(kpi(money(c.total, c.currency), `إجمالي المدفوعات — ${c.currency}`, 'gold', `${c.count} عملية`));
  root.appendChild(finCards);

  // المخططات
  const chartsGrid = el('div', { class: 'grid k2' });
  const card = (title, cap, node, extra) => { const c = el('div', { class: 'card' }, el('h3', {}, title, el('span', { class: 'cap' }, cap)), node); if (extra) c.appendChild(extra); return c; };

  const growthCard = card('نمو المستخدمين (تراكمي شهريًا — آخر 12 شهراً)', 'من سجلات التسجيل الفعلية', lineChart(charts.usersGrowth.map(g => ({ label: g.label, value: g.cumulative }))));
  chartsGrid.appendChild(growthCard);

  const subDist = charts.subscriptionDistribution;
  const palette = ['var(--text3)', 'var(--neon)', 'var(--gold)'];
  const donutNode = donutChart(subDist.map((d, i) => ({ ...d, color: palette[i] })), { centerLabel: 'إجمالي المستخدمين' });
  chartsGrid.appendChild(card('توزيع مستويات الاشتراك', 'FREE / PRO / VIP GOLD', donutNode, legend(subDist.map((d, i) => ({ label: `${d.label}: ${d.value}`, color: palette[i] })))));

  // المدفوعات حسب العملة (أعمدة منفصلة لكل عملة — لا خلط)
  const payCur = el('div', {});
  const currencies = Object.keys(charts.paymentsByCurrency);
  if (currencies.length) {
    for (const cur of currencies) {
      const series = Object.entries(charts.paymentsByCurrency[cur]).sort();
      payCur.appendChild(el('div', { style: 'margin-bottom:6px;font-size:12px;color:var(--text2)' }, `مدفوعات ${cur} شهرياً`));
      payCur.appendChild(lineChart(series.map(([k, v]) => ({ label: k.slice(2), value: v })), { height: 130, color: cur === 'USDT' ? 'var(--neon)' : cur === 'BTC' ? 'var(--gold)' : 'var(--purple)' }));
    }
  } else payCur.appendChild(el('div', { class: 'sr-empty' }, 'لا مدفوعات مكتملة بعد'));
  chartsGrid.appendChild(card('تطور المدفوعات حسب العملة', 'سلسلة منفصلة لكل عملة', payCur));
  root.appendChild(chartsGrid);

  const chartsGrid2 = el('div', { class: 'grid k2', style: 'margin-top:14px' });
  chartsGrid2.appendChild(card('التذاكر حسب الحالة', 'من وحدة الدعم', barChart(charts.ticketsByStatus.map(t => ({ label: t.label, value: t.value, color: t.label === 'closed' ? 'var(--green)' : t.label === 'new' ? 'var(--neon)' : 'var(--orange)' })), { height: 180 })));
  chartsGrid2.appendChild(card('استهلاك MCP بالساعة', 'آخر السجلات', lineChart(charts.mcpUsageByHour, { height: 180, color: 'var(--purple)' })));
  root.appendChild(chartsGrid2);

  // النشاط الحي
  const act = await get('/api/overview/activity');
  const feed = el('div', { class: 'activity-feed' });
  for (const a of act.items.slice(0, 12)) {
    feed.appendChild(el('div', { class: 'af-item' },
      el('div', { class: 'ai' }, { new_user: '◉', recharge_logged: '◼', recommendation_published: '◆', new_message: '✉', subscription_activated: '↻', security_event: '⛨', service_status: '◉', mcp_event: '⌘', audit: '⛓' }[a.kind] || '•'),
      el('div', {}, el('div', { class: 'at' }, a.text), el('div', { class: 'ad' }, fmtDate(a.at) + (a.operatorName ? ` • بواسطة ${a.operatorName}` : ''))),
      a.result ? badge(a.result) : null));
  }
  root.appendChild(el('div', { class: 'grid k2', style: 'margin-top:14px' },
    el('div', { class: 'card' }, el('h3', {}, 'النشاط الحي للمنظومة', el('span', { class: 'cap' }, 'أحداث فعلية + تدقيق')), feed),
    el('div', { class: 'card' }, el('h3', {}, 'التوصيات النشطة الآن'), recsMini())));
}

async function recsMini() {
  const r = await get('/api/recommendations?status=active&pageSize=8');
  const box = el('div', {});
  if (!r.items.length) box.appendChild(el('div', { class: 'sr-empty' }, 'لا توصيات نشطة حالياً'));
  for (const rec of r.items) {
    box.appendChild(el('div', { class: 'list-row' },
      el('div', {}, el('div', { style: 'font-weight:700' }, `${rec.direction} ${rec.symbol}`), el('div', { class: 'muted' }, `${rec.analystName || ''} • دخول ${rec.entry}`)),
      el('div', { style: 'text-align:end' }, badge(rec.direction), el('div', { class: 'muted' }, fmtDate(rec.createdAt)))));
  }
  return box;
}

// ---------- الحالة الحية ----------
async function services(root) {
  root.appendChild(pageHead('الحالة الحية للخدمات', 'مراقبة مكونات المنظومة — كل حالة مشتقة من البيانات الفعلية'));
  const { services: svc, incidents } = await get('/api/overview/services');
  const grid = el('div', { class: 'grid k3', style: 'margin-bottom:16px' });
  for (const s of svc) {
    const cls = s.status === 'operational' ? 'ok' : s.status === 'degraded' ? 'warn' : 'crit';
    grid.appendChild(el('div', { class: 'svc' },
      el('span', { class: `dot ${cls}` }),
      el('div', { style: 'flex:1' }, el('div', { style: 'font-weight:700;font-size:13.5px' }, s.nameAr), el('div', { style: 'font-size:11.5px;color:var(--text3)' }, s.detail)),
      badge(s.status === 'operational' ? 'operational' : s.status)));
  }
  root.appendChild(grid);
  root.appendChild(el('div', { class: 'card' }, el('h3', {}, 'الأعطال والحوادث الأخيرة'),
    incidents.length ? el('div', {}, incidents.map(i => el('div', { class: 'list-row' },
      el('div', {}, el('div', { style: 'font-weight:700' }, i.titleAr), el('div', { class: 'muted' }, i.notesAr)),
      el('div', { style: 'text-align:end' }, badge(i.severity), el('div', { class: 'muted' }, fmtDate(i.at)))))) : el('div', { class: 'sr-empty' }, 'لا حوادث مسجلة')));
  root.appendChild(el('div', { class: 'src-badge' }, 'الحالة مشتقة من المخزن الحي — التشغيل الفعلي للخدمات في Backend المنظومة'));
}

// ---------- التحليلات التنفيذية ----------
async function analytics(root) {
  root.appendChild(pageHead('التحليلات التنفيذية', 'مؤشرات التحويل والإيرادات والأداء — محسوبة من السجلات الحقيقية'));
  const a = await get('/api/overview/analytics');
  root.appendChild(el('div', { class: 'grid k3', style: 'margin-bottom:14px' },
    kpi(`${a.conversion.rate}%`, 'نسبة تحويل التسجيل إلى اشتراك مدفوع', 'gold', `${a.conversion.paidUsers} مدفوع من ${a.conversion.totalUsers}`),
    kpi(`${a.recommendationPerformance.winRate}%`, 'نسبة نجاح التوصيات المغلقة', 'g', `${a.recommendationPerformance.wins} نجاح • ${a.recommendationPerformance.stopped} وقف خسارة`),
    kpi(fmtNum(a.subscriptionsLifecycle.expiring7d), 'اشتراكات تنتهي خلال 7 أيام', 'r', `منتهية آخر 30 يوماً: ${a.subscriptionsLifecycle.expired30d}`)));

  const revGrid = el('div', { class: 'grid k2' });
  const revCard = el('div', { class: 'card' }, el('h3', {}, 'الإيرادات الشهرية حسب العملة', el('span', { class: 'cap' }, 'سلسلة لكل عملة — لا تجميع')));
  for (const [cur, series] of Object.entries(a.revenueMonthlyByCurrency)) {
    const entries = Object.entries(series).sort();
    revCard.appendChild(el('div', { style: 'font-size:12px;color:var(--text2);margin-top:8px' }, cur));
    revCard.appendChild(lineChart(entries.map(([k, v]) => ({ label: k.slice(2), value: v })), { height: 140, color: cur === 'USDT' ? 'var(--neon)' : cur === 'BTC' ? 'var(--gold)' : 'var(--purple)' }));
  }
  revGrid.appendChild(revCard);
  const anCard = el('div', { class: 'card' }, el('h3', {}, 'أداء المحللين'), el('div', {}, a.analysts.map(x => el('div', { class: 'list-row' },
    el('div', {}, el('div', { style: 'font-weight:700' }, x.name), el('div', { class: 'muted' }, `${x.total} توصية • ${x.wins} تحقق هدف • ${x.stopped} وقف`)),
    el('span', { class: x.stopped > x.wins ? 'bdg b-red' : 'bdg b-green' }, x.active ? `${x.active} نشطة الآن` : '—')))));
  revGrid.appendChild(anCard);
  root.appendChild(revGrid);

  root.appendChild(el('div', { class: 'card', style: 'margin-top:14px' }, el('h3', {}, 'أداء فريق الدعم'),
    el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['الموظف', 'المعيّنة إليه', 'أُغلقت', 'مفتوحة', 'ملاحظات داخلية'].map(h => el('th', {}, h)))),
      el('tbody', {}, a.support.map(s => el('tr', {},
        el('td', {}, el('span', { style: 'font-weight:700' }, s.name)),
        el('td', { class: 'num' }, s.assigned), el('td', { class: 'num' }, s.closed), el('td', { class: 'num' }, s.open), el('td', { class: 'num' }, s.notes ?? 0))))))));
}

// ---------- آخر النشاطات ----------
async function activity(root) {
  root.appendChild(pageHead('آخر النشاطات', 'أحداث المنظومة + أحدث قيود التدقيق'));
  const act = await get('/api/overview/activity?limit=40');
  const feed = el('div', { class: 'activity-feed' });
  for (const a of act.items) {
    feed.appendChild(el('div', { class: 'af-item' },
      el('div', { class: 'ai' }, a.kind === 'audit' ? '⛓' : { new_user: '◉', recharge_logged: '◼', recommendation_published: '◆', new_message: '✉', subscription_activated: '↻', security_event: '⛨', service_status: '◉', mcp_event: '⌘' }[a.kind] || '•'),
      el('div', { style: 'flex:1' }, el('div', { class: 'at' }, a.text), el('div', { class: 'ad' }, fmtDate(a.at) + (a.operatorName ? ` • بواسطة ${a.operatorName}` : ''))),
      a.result ? badge(a.result === 'denied' ? 'denied' : a.result) : null));
  }
  root.appendChild(el('div', { class: 'card' }, feed));
}

export const routes = { dashboard, services, analytics, activity };
