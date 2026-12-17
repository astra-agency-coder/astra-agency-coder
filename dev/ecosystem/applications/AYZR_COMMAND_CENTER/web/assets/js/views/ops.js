'use strict';
/** المجموعات E/H/I/J/O — الدعم، MCP، بيانات السوق، الإشعارات، التشغيل والنسخ والصيانة. */
import { get, post, patch, downloadCsv, getCsrf } from '../api.js';
import { el, badge, fmtDate, fmtDateOnly, fmtNum, money, dataTable, confirmSensitive, openModal, kvGrid, toast, switchEl } from '../ui.js';
import { lineChart, barChart } from '../charts.js';

function pageHead(title, sub) { return el('div', { class: 'page-head' }, el('div', {}, el('h1', { class: 'page-title' }, title), sub ? el('div', { class: 'page-sub' }, sub) : null)); }
const CSRF = () => getCsrf();

// ================= الدعم =================
async function support(root) {
  root.appendChild(pageHead('لوحة الدعم', 'نظرة المالك على وحدة الدعم — الملاحظات الداخلية منفصلة عن رسائل المستخدم دائماً', true));
  const d = await get('/api/support/dashboard');
  root.appendChild(el('div', { class: 'grid k4' },
    el('div', { class: 'kpi r' }, el('div', { class: 'v' }, fmtNum(d.open)), el('div', { class: 'l' }, 'تذاكر مفتوحة'), el('div', { class: 'extra' }, `${d.slaBreached} تجاوز SLA (8 ساعات)`)),
    el('div', { class: 'kpi' }, el('div', { class: 'v' }, fmtNum(d.new)), el('div', { class: 'l' }, 'محادثات جديدة')),
    el('div', { class: 'kpi g' }, el('div', { class: 'v' }, fmtNum(d.closed)), el('div', { class: 'l' }, 'مغلقة')),
    el('div', { class: 'kpi gold' }, el('div', { class: 'v' }, d.avgFirstResponseMin !== null ? `${d.avgFirstResponseMin} د` : '—'), el('div', { class: 'l' }, 'متوسط أول استجابة'), el('div', { class: 'extra' }, 'المصدر: ' + (d.dataSource === 'upstream_live' ? 'الـBackend الحي' : 'المخزن المرجعي')))));
}

async function tickets(root) {
  root.appendChild(pageHead('التذاكر والمحادثات', 'فتح المحادثة: الرسائل للمستخدم + الملاحظات الداخلية (مميزة ولا تظهر للمستخدم أبداً)'));
  const stS = el('select', {}, [['all', 'الكل'], ['new', 'جديدة'], ['open', 'مفتوحة'], ['waiting_staff', 'بانتظار الفريق'], ['waiting_user', 'بانتظار المستخدم'], ['closed', 'مغلقة']].map(([v, l]) => el('option', { value: v }, l)));
  const q = el('input', { placeholder: 'رقم تذكرة / موضوع / مستخدم' });
  stS.addEventListener('change', () => table.refresh());
  q.addEventListener('input', () => { clearTimeout(q._t); q._t = setTimeout(() => table.refresh(), 350); });
  const openTarget = window.__ccOpenTarget; window.__ccOpenTarget = null;
  root.appendChild(el('div', { class: 'filters' },
    el('label', { class: 'field' }, el('span', {}, 'الحالة'), stS),
    el('label', { class: 'field' }, el('span', {}, 'بحث'), q)));
  const table = dataTable({
    columns: [
      { label: 'التذكرة', key: 'id', cls: 'num' },
      { label: 'الموضوع', render: (t) => el('div', {}, el('div', { style: 'font-weight:600' }, t.subject), el('div', { class: 'muted' }, t.userName)) },
      { label: 'الحالة', render: (t) => badge(t.status) },
      { label: 'الأولوية', render: (t) => badge(t.priority) },
      { label: 'المعيّن', key: 'assigneeName', render: (t) => el('span', { class: 'muted' }, t.assigneeName || 'غير معينة') },
      { label: 'ملاحظات داخلية', key: 'notesCount', cls: 'num' },
      { label: 'آخر تحديث', render: (t) => el('span', { class: 'muted' }, fmtDate(t.updatedAt)) },
    ],
    fetcher: (p) => get(`/api/support/tickets?page=${p.page}&pageSize=${p.pageSize}&status=${stS.value}&q=${encodeURIComponent(q.value)}`),
    onRowClick: (t) => openTicket(t.id),
  });
  root.appendChild(table);
  if (openTarget?.type === 'tickets') openTicket(openTarget.id);
}

async function openTicket(id) {
  const d = await get(`/api/support/tickets/${id}`);
  const t = d.ticket;
  const msgsBox = el('div', { style: 'max-height:320px;overflow-y:auto' });
  for (const m of d.messages) {
    const internal = m.internal;
    msgsBox.appendChild(el('div', { style: `margin-bottom:10px;padding:10px 12px;border-radius:10px;border:1px solid ${internal ? 'rgba(245,185,66,.35)' : 'var(--line)'};background:${internal ? 'rgba(245,185,66,.06)' : 'var(--bg2)'};max-width:88%;margin-inline-start:auto` },
      el('div', { style: 'display:flex;justify-content:space-between;font-size:11px;color:var(--text3);margin-bottom:4px' },
        el('span', { style: internal ? 'color:var(--gold);font-weight:700' : 'font-weight:600' }, internal ? `🔒 ملاحظة داخلية — ${m.authorName}` : `${m.author === 'user' ? t.userName : m.authorName} ${m.author === 'user' ? '(المستخدم)' : ''}`),
        el('span', {}, fmtDate(m.createdAt))),
      el('div', { style: 'font-size:13px;line-height:1.7' }, m.body)));
  }
  const replyI = el('textarea', { rows: 2, placeholder: 'رد سيظهر للمستخدم…' });
  const noteI = el('textarea', { rows: 2, placeholder: 'ملاحظة داخلية للفريق فقط…' });
  const templates = await get('/api/support/templates');
  const tplS = el('select', {}, el('option', { value: '' }, '— إدراج قالب رد —'), templates.items.map(t2 => el('option', { value: t2.id }, t2.title)));
  tplS.addEventListener('change', () => { const tpl = templates.items.find(x => x.id === tplS.value); if (tpl) replyI.value = tpl.body; });

  const staffList = await get('/api/staff?pageSize=50');
  const assignS = el('select', { style: 'width:auto' },
    el('option', { value: 'unassigned' }, 'غير معينة'),
    staffList.items.filter(s => s.status === 'active').map(s => el('option', { value: s.id, selected: s.id === t.assigneeId }, s.name)));

  const body = el('div', { class: 'modal wide' },
    el('h2', {}, t.subject, el('span', { style: 'margin-inline-start:10px' }, badge(t.status), badge(t.priority))),
    el('div', { class: 'm-sub' }, `${t.id} • ${t.userName} (${t.userPublicId}) • أُنشئت ${fmtDate(t.createdAt)}`),
    el('div', { class: 'section-title' }, 'المحادثة (الملاحظات الداخلية مميزة بالذهبي ولا تُرسل للمستخدم)'),
    msgsBox,
    el('div', { class: 'section-title' }, 'الرد على المستخدم'),
    tplS, el('div', { style: 'height:8px' }), replyI,
    el('div', { class: 'm-actions' }, el('button', { class: 'btn primary sm', onclick: async () => {
      try {
        await fetch(`/api/support/tickets/${id}/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ body: replyI.value }) })
          .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
        toast('أُرسل الرد وتسجّل'); win.close(); openTicket(id);
      } catch (e) { toast(e.message, 'err'); }
    } }, 'إرسال الرد')),
    el('div', { class: 'section-title' }, 'ملاحظة داخلية (لا تظهر للمستخدم)'),
    noteI,
    el('div', { class: 'm-actions' }, el('button', { class: 'btn sm gold', onclick: async () => {
      try {
        await fetch(`/api/support/tickets/${id}/notes`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ body: noteI.value }) })
          .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
        toast('أُضيفت الملاحظة الداخلية'); win.close(); openTicket(id);
      } catch (e) { toast(e.message, 'err'); }
    } }, 'إضافة ملاحظة داخلية')),
    el('div', { class: 'section-title' }, 'الإدارة'),
    el('div', { class: 'm-actions' },
      el('label', { class: 'field', style: 'margin:0;min-width:180px' }, el('span', {}, 'التعيين'), assignS),
      el('button', { class: 'btn xs', onclick: async () => {
        await fetch(`/api/support/tickets/${id}/assign`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ assigneeId: assignS.value, reason: 'إعادة تعيين من مركز القيادة' }) }).then(r => r.json());
        toast('تم التعيين وتسجيله'); win.close(); openTicket(id);
      } }, 'تعيين'),
      ['closed'].includes(t.status) ? null : el('button', { class: 'btn xs success', onclick: () => changeStatus(id, 'closed') }, 'إغلاق التذكرة'),
      ['closed', 'open'].includes(t.status) ? null : el('button', { class: 'btn xs', onclick: () => changeStatus(id, 'open') }, 'إعادة فتح')));
  const win = openModal(body, { wide: true });
}
async function changeStatus(id, status) {
  await fetch(`/api/support/tickets/${id}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ status, reason: `تغيير الحالة إلى ${status} من مركز القيادة` }) }).then(r => r.json());
  toast('حُدثت الحالة وتسجّلت'); document.querySelectorAll('.overlay').forEach(o => o.remove()); openTicket(id);
}

async function templates(root) {
  root.appendChild(pageHead('قوالب ردود الدعم', 'قوالب الرسائل الجاهزة — التعديل موثق بسجل التدقيق'));
  const { items } = await get('/api/support/templates');
  for (const t of items) {
    root.appendChild(el('div', { class: 'card', style: 'margin-bottom:10px' },
      el('h3', {}, t.title, el('span', { class: 'cap' }, t.id)),
      el('div', { style: 'font-size:13px;color:var(--text2);line-height:1.8' }, t.body),
      el('div', { class: 'm-actions' }, el('button', { class: 'btn xs', onclick: () => editTemplate(t) }, 'تعديل'))));
  }
  root.appendChild(el('div', { class: 'm-actions', style: 'margin-top:8px' }, el('button', { class: 'btn primary sm', onclick: () => editTemplate(null) }, '＋ قالب جديد')));
}
function editTemplate(t) {
  const titleI = el('input', { value: t?.title || '' }), bodyI = el('textarea', { rows: 4 }, t?.body || '');
  const err = el('div', { class: 'login-error hidden' });
  const w = openModal(el('div', { class: 'modal' }, el('h2', {}, t ? 'تعديل قالب' : 'قالب جديد'),
    el('label', { class: 'field' }, el('span', {}, 'العنوان'), titleI),
    el('label', { class: 'field' }, el('span', {}, 'النص'), bodyI), err,
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: async () => {
        try {
          const url = t ? `/api/support/templates/${t.id}` : '/api/support/templates';
          await fetch(url, { method: t ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ title: titleI.value, body: bodyI.value, reason: 'تحديث قوالب ردود الدعم من مركز القيادة' }) }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
          toast('حُفظ القالب وتسجّل'); w.close(); location.reload();
        } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
      } }, 'حفظ'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}

async function performance(root) {
  root.appendChild(pageHead('أداء فريق الدعم', 'مشتق من سجلات التذاكر والرسائل الفعلية'));
  const { items } = await get('/api/support/performance');
  root.appendChild(el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' },
    el('thead', {}, el('tr', {}, ['الموظف', 'الحالة', 'معيّنة إليه', 'أُغلقت', 'مفتوحة', 'ملاحظات داخلية', 'متوسط أول استجابة'].map(h => el('th', {}, h)))),
    el('tbody', {}, items.map(s => el('tr', {},
      el('td', {}, el('span', { style: 'font-weight:700' }, s.name)),
      el('td', {}, badge(s.status)),
      el('td', { class: 'num' }, s.assigned), el('td', { class: 'num' }, s.closed), el('td', { class: 'num' }, s.open),
      el('td', { class: 'num' }, s.notes),
      el('td', { class: 'num' }, s.avgFirstResponseMin !== null ? `${s.avgFirstResponseMin} د` : '—')))))));
}

// ================= MCP =================
async function mcp(root) {
  root.appendChild(pageHead('نظرة MCP العامة', 'حالة الخادم، الاتصالات، الاستهلاك، الأخطاء، زمن الاستجابة', true));
  const o = await get('/api/mcp/overview');
  root.appendChild(el('div', { class: 'grid k4' },
    el('div', { class: 'kpi g' }, el('div', { class: 'v' }, fmtNum(o.clientsConnected)), el('div', { class: 'l' }, 'عملاء متصلون'), el('div', { class: 'extra' }, `من ${o.clientsTotal} عميل مسجل`)),
    el('div', { class: 'kpi' }, el('div', { class: 'v' }, fmtNum(o.requestsToday)), el('div', { class: 'l' }, 'طلبات اليوم'), el('div', { class: 'extra' }, `الشهر: ${fmtNum(o.requestsMonth)}`)),
    el('div', { class: 'kpi ' + (o.failures24h ? 'r' : 'g') }, el('div', { class: 'v' }, o.successRate24h !== null ? `${o.successRate24h}%` : '—'), el('div', { class: 'l' }, 'نسبة نجاح 24 ساعة'), el('div', { class: 'extra' }, `${o.failures24h} فشل`)),
    el('div', { class: 'kpi gold' }, el('div', { class: 'v' }, o.avgLatencyMs !== null ? `${o.avgLatencyMs} ms` : '—'), el('div', { class: 'l' }, 'زمن الاستجابة المتوسط'), el('div', { class: 'extra' }, `P95: ${o.p95LatencyMs ?? '—'} ms`))));
  const g = el('div', { class: 'grid k2', style: 'margin-top:14px' });
  g.appendChild(el('div', { class: 'card' }, el('h3', {}, 'توزيع استخدام الأدوات'), barChart(o.toolDistribution.map(t => ({ label: t.tool.replace('market.', 'M:').replace('recommendations.', 'R:'), value: t.count })), { height: 200 })));
  g.appendChild(el('div', { class: 'card' }, el('h3', {}, 'حدود الاستخدام الافتراضية'),
    kvGrid([['حد يومي افتراضي', fmtNum(o.limits.defaultDaily)], ['حد شهري افتراضي', fmtNum(o.limits.defaultMonthly)]]),
    el('div', { class: 'm-actions' }, el('button', { class: 'btn xs', onclick: () => confirmSensitive({
      title: 'تعديل الحدود الافتراضية لـMCP', reauth: true, danger: false, confirmLabel: 'حفظ الحدود',
      onConfirm: async (reason) => {
        const j = await fetch('/api/mcp/limits', { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ defaultDaily: +prompt('الحد اليومي:', o.limits.defaultDaily) || o.limits.defaultDaily, defaultMonthly: +prompt('الحد الشهري:', o.limits.defaultMonthly) || o.limits.defaultMonthly, reason }) }).then(r => r.json());
        if (j.message) throw new Error(j.message); toast('حُدثت الحدود'); win.close(); location.reload();
      } }) }, 'تعديل الحدود'))));
  root.appendChild(g);
}

async function mcpClients(root) {
  root.appendChild(pageHead('العملاء المتصلون', 'تعريف كل عميل، مالكه، صلاحياته، وآخر اتصال — الإبطال فوري وموثق'));
  const table = dataTable({
    columns: [
      { label: 'العميل', render: (c) => el('div', {}, el('div', { style: 'font-weight:600' }, c.name), el('div', { class: 'muted' }, c.ownerName)) },
      { label: 'الحالة', render: (c) => badge(c.status) },
      { label: 'النطاق', render: (c) => el('span', { class: `bdg ${c.scope === 'write' ? 'b-gold' : 'b-blue'}` }, c.scope) },
      { label: 'القدرات', render: (c) => el('span', { class: 'muted dir-ltr', style: 'font-size:11px' }, c.capabilities.join(', ')) },
      { label: 'آخر اتصال', render: (c) => el('span', { class: 'muted' }, fmtDate(c.lastSeen)) },
      { label: 'إجراء', render: (c) => c.status === 'connected' ? el('button', { class: 'btn xs danger', onclick: (e) => { e.stopPropagation(); revokeClient(c); } }, 'إبطال الاتصال') : el('span', { class: 'muted' }, '—') },
    ],
    fetcher: (p) => get(`/api/mcp/clients?page=${p.page}&pageSize=${p.pageSize}`),
  });
  root.appendChild(table);
}
function revokeClient(c) {
  confirmSensitive({
    title: `إبطال اتصال العميل — ${c.name}`, subtitle: `المالك: ${c.ownerName} — النطاق: ${c.scope}`,
    impact: 'ينقطع اتصال العميل فوراً حتى إعادة ربط موثقة', reauth: true,
    onConfirm: async (reason) => {
      const j = await fetch(`/api/mcp/clients/${c.id}/revoke`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ reason }) }).then(r => r.json());
      if (j.message) throw new Error(j.message);
      toast('أُبطل الاتصال وتسجّل'); document.querySelectorAll('.overlay').forEach(o => o.remove()); location.reload();
    },
  });
}

async function mcpTokens(root) {
  root.appendChild(pageHead('إدارة توكنات MCP', 'القيمة الكاملة تُعرض مرة واحدة عند الإنشاء/التدوير فقط — الخادم يخزن hash فقط'));
  root.appendChild(el('div', { class: 'm-actions', style: 'margin-bottom:12px' }, el('button', { class: 'btn primary sm', onclick: newToken }, '＋ إنشاء توكن جديد')));
  const table = dataTable({
    columns: [
      { label: 'التوكن', render: (t) => el('div', {}, el('div', { style: 'font-weight:600' }, t.name), el('div', { class: 'muted dir-ltr', style: 'font-family:var(--mono);font-size:11px' }, t.prefix + '•••')) },
      { label: 'الحالة', render: (t) => badge(t.status) },
      { label: 'النطاق', render: (t) => el('span', { class: `bdg ${t.scope === 'write' ? 'b-gold' : 'b-blue'}` }, t.scope) },
      { label: 'الاستهلاك اليوم', render: (t) => el('span', { class: 'num' }, `${fmtNum(t.usageToday)} / ${fmtNum(t.dailyLimit)}`) },
      { label: 'الاستهلاك الشهري', render: (t) => el('span', { class: 'num' }, `${fmtNum(t.usageMonth)} / ${fmtNum(t.monthlyLimit)}`) },
      { label: 'ينتهي', render: (t) => el('span', { class: 'muted' }, fmtDateOnly(t.expiresAt)) },
      { label: 'إجراءات', render: (t) => t.status === 'active' ? el('div', { style: 'display:flex;gap:6px' },
        el('button', { class: 'btn xs', onclick: (e) => { e.stopPropagation(); rotateToken(t); } }, 'تدوير'),
        el('button', { class: 'btn xs danger', onclick: (e) => { e.stopPropagation(); revokeToken(t); } }, 'إبطال')) : el('span', { class: 'muted' }, '—') },
    ],
    fetcher: (p) => get(`/api/mcp/tokens?page=${p.page}&pageSize=${p.pageSize}`),
  });
  root.appendChild(table);
}
function showOneTime(raw, note) {
  openModal(el('div', { class: 'modal' }, el('h2', {}, '🔐 القيمة الكاملة — مرة واحدة فقط'),
    el('div', { class: 'm-sub' }, note),
    el('div', { style: 'background:var(--bg3);border:1px solid var(--line-strong);border-radius:10px;padding:14px;font-family:var(--mono);direction:ltr;word-break:break-all;font-size:12px' }, raw),
    el('div', { class: 'm-actions' }, el('button', { class: 'btn primary sm', onclick: () => { navigator.clipboard?.writeText(raw); toast('نُسخت للحافظة'); } }, 'نسخ'),
      el('button', { class: 'btn ghost sm', onclick: () => location.reload() }, 'أُغلقت — لن تُعرض مجدداً'))));
}
function newToken() {
  const nameI = el('input'), scopeS = el('select', {}, el('option', { value: 'read' }, 'قراءة (read)'), el('option', { value: 'write' }, 'كتابة (write)'));
  const dailyI = el('input', { type: 'number', value: 1000 }), monthlyI = el('input', { type: 'number', value: 20000 });
  const err = el('div', { class: 'login-error hidden' });
  const w = openModal(el('div', { class: 'modal' }, el('h2', {}, 'إنشاء توكن MCP'),
    el('label', { class: 'field' }, el('span', {}, 'اسم التوكن'), nameI),
    el('label', { class: 'field' }, el('span', {}, 'النطاق'), scopeS),
    el('div', { class: 'grid k2' },
      el('label', { class: 'field' }, el('span', {}, 'الحد اليومي'), dailyI),
      el('label', { class: 'field' }, el('span', {}, 'الحد الشهري'), monthlyI)), err,
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: () => confirmSensitive({
        title: 'تأكيد إنشاء التوكن', subtitle: 'القيمة الكاملة تُعرض مرة واحدة — لا استرجاع لاحقاً', reauth: true, danger: false, confirmLabel: 'إنشاء وعرض القيمة',
        onConfirm: async (reason) => {
          const j = await fetch('/api/mcp/tokens', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ name: nameI.value, scope: scopeS.value, dailyLimit: +dailyI.value, monthlyLimit: +monthlyI.value, reason }) }).then(r => r.json());
          if (j.message) throw new Error(j.message);
          w.close(); showOneTime(j.oneTimeValue, j.warning);
        } }) }, 'متابعة بالتأكيد الأمني'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}
function rotateToken(t) {
  confirmSensitive({ title: `تدوير التوكن — ${t.name}`, subtitle: 'قيمة جديدة تُعرض مرة واحدة والقديمة تُبطل فوراً', reauth: true, danger: false, confirmLabel: 'تدوير وعرض القيمة الجديدة',
    onConfirm: async (reason) => {
      const j = await fetch(`/api/mcp/tokens/${t.id}/rotate`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ reason }) }).then(r => r.json());
      if (j.message) throw new Error(j.message);
      document.querySelectorAll('.overlay').forEach(o => o.remove()); showOneTime(j.oneTimeValue, j.warning);
    } });
}
function revokeToken(t) {
  confirmSensitive({ title: `إبطال التوكن — ${t.name}`, subtitle: 'يتوقف استخدامه فوراً', reauth: true,
    onConfirm: async (reason) => {
      const j = await fetch(`/api/mcp/tokens/${t.id}/revoke`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ reason }) }).then(r => r.json());
      if (j.message) throw new Error(j.message);
      toast('أُبطل التوكن وتسجّل'); document.querySelectorAll('.overlay').forEach(o => o.remove()); location.reload();
    } });
}

async function mcpLogs(root) {
  root.appendChild(pageHead('سجلات اتصال MCP', 'آخر استدعاءات الأدوات مع زمن الاستجابة والأخطاء'));
  const table = dataTable({
    columns: [
      { label: 'الوقت', render: (l) => el('span', { class: 'muted' }, fmtDate(l.at)) },
      { label: 'العميل', render: (l) => el('span', { class: 'bdg b-blue' }, l.clientId) },
      { label: 'الأداة', render: (l) => el('span', { class: 'dir-ltr', style: 'font-family:var(--mono);font-size:12px' }, l.tool) },
      { label: 'زمن الاستجابة', render: (l) => el('span', { class: 'num' }, `${l.latencyMs} ms`) },
      { label: 'النتيجة', render: (l) => badge(l.ok ? 'ok' : 'critical', l.ok ? ['b-green', 'نجاح'] : ['b-red', l.error || 'فشل']) },
    ],
    fetcher: (p) => get(`/api/mcp/logs?page=${p.page}&pageSize=${p.pageSize}`),
  });
  root.appendChild(table);
}

// ================= بيانات السوق =================
async function market(root) {
  root.appendChild(pageHead('حالة بيانات الذهب (XAU/USD)', 'مراقبة البنية التحتية — المنتج الحالي XAU/USD فقط، ولا تغيير للمصادر تلقائياً', true));
  const o = await get('/api/market/overview');
  root.appendChild(el('div', { class: `kpi ${o.overall === 'operational' ? 'g' : 'gold'}`, style: 'margin-bottom:14px' },
    el('div', { class: 'v' }, o.overall === 'operational' ? 'تغذية حية ✓' : 'تحتاج متابعة'), el('div', { class: 'l' }, 'حالة التغذية الإجمالية — آخر تحديث: ' + fmtDate(o.lastUpdate))));
  const g1 = el('div', { class: 'grid k3' });
  for (const f of o.feeds) {
    g1.appendChild(el('div', { class: 'svc' }, el('span', { class: `dot ${f.status === 'live' ? 'ok' : 'warn'}` }),
      el('div', { style: 'flex:1' }, el('div', { style: 'font-weight:700;font-size:13px' }, f.name), el('div', { style: 'font-size:11px;color:var(--text3)' }, `حداثة: ${f.freshnessSec} ثانية • استجابة: ${f.latencyMs} ms`)),
      badge(f.status === 'live' ? 'live' : 'warning')));
  }
  root.appendChild(g1);
  const g2 = el('div', { class: 'grid k2', style: 'margin-top:14px' });
  g2.appendChild(el('div', { class: 'card' }, el('h3', {}, 'حالة مزامنة الشموع (الأطر الزمنية)'),
    el('div', {}, o.timeframes.map(t => el('div', { class: 'list-row' }, el('span', { style: 'font-weight:700;font-family:var(--mono)' }, t.tf), el('span', { class: 'muted' }, `آخر شمعة: ${fmtDate(t.lastCandle)}`), badge(t.syncStatus))))));
  g2.appendChild(el('div', { class: 'card' }, el('h3', {}, 'حالة المؤشرات'),
    el('div', {}, o.indicators.map(i => el('div', { class: 'list-row' }, el('span', { style: 'font-weight:600' }, i.name), el('span', { class: 'muted' }, fmtDate(i.lastCalc)), badge(i.status))))));
  root.appendChild(g2);
  const g3 = el('div', { class: 'grid k2', style: 'margin-top:14px' });
  g3.appendChild(el('div', { class: 'card' }, el('h3', {}, 'أخبار البيانات'),
    el('div', {}, o.news.length ? o.news.map(n => el('div', { class: 'list-row' }, el('span', {}, n.title), el('span', { class: 'muted' }, fmtDate(n.at)))) : el('div', { class: 'muted' }, 'لا أخبار'))));
  g3.appendChild(el('div', { class: 'card' }, el('h3', {}, 'التقويم الاقتصادي'),
    el('div', {}, o.calendar.length ? o.calendar.map(ev => el('div', { class: 'list-row' }, el('span', { style: 'font-weight:600' }, ev.title), el('span', { class: `bdg ${ev.impact === 'high' ? 'b-red' : 'b-gold'}` }, ev.impact), el('span', { class: 'muted' }, fmtDateOnly(ev.at)))) : el('div', { class: 'muted' }, 'لا أحداث'))));
  root.appendChild(g3);
  root.appendChild(el('div', { class: 'card', style: 'margin-top:14px' }, el('h3', {}, 'مراقبة الأخطاء وسجل المزامنة'),
    el('div', {}, o.errors.length ? o.errors.map(e => el('div', { class: 'list-row' }, el('span', { style: 'font-weight:600' }, e.message), el('div', { style: 'text-align:end' }, badge(e.severity), el('div', { class: 'muted' }, fmtDate(e.at))))) : el('div', { class: 'muted' }, 'لا أخطاء ✓')),
    el('div', { class: 'm-actions' }, el('button', { class: 'btn sm', onclick: () => syncTrigger() }, 'طلب مزامنة يدوية (موثق — يتطلب Backend السوق)'))));
  root.appendChild(el('div', { class: 'src-badge' }, 'المنتج الحالي: XAU/USD فقط — إضافة أصول تتطلب قراراً مستقلاً'));
}
async function syncTrigger() {
  confirmSensitive({ title: 'طلب مزامنة يدوية', subtitle: 'لا تُغير دورات المزامنة تلقائياً — التنفيذ يتطلب نقطة Backend موثقة (POST /market/sync)', reauth: true,
    onConfirm: async (reason) => {
      try { await post('/api/market/sync/trigger', { reason }); }
      catch (e) { toast(e.status === 501 ? 'الإجراء موثق بانتظار نقطة Backend السوق — لم يُنفذ أي تغيير' : e.message, 'warn'); }
      document.querySelectorAll('.overlay').forEach(o => o.remove());
    } });
}

// ================= الإشعارات =================
async function notify(root) {
  root.appendChild(pageHead('إرسال الإشعارات', 'المسار الإلزامي: معاينة العدد والنص → تأكيد صريح + إعادة تحقق + سبب — لا إرسال واسع دون ذلك'));
  const audienceS = el('select', {}, [['all', 'كل المستخدمين النشطين'], ['active_free', 'FREE النشطون'], ['active_pro', 'PRO النشطون'], ['active_vip', 'VIP النشطون'], ['pro_expiring_7d', 'PRO ينتهي خلال 7 أيام'], ['vip_expiring_7d', 'VIP ينتهي خلال 7 أيام']].map(([v, l]) => el('option', { value: v }, l)));
  const tplS = el('select', {}, el('option', { value: '' }, '— بدون قالب —'), (await get('/api/notifications/templates')).items.map(t => el('option', { value: t.id }, t.key)));
  const titleI = el('input', { placeholder: 'عنوان الإشعار' }), bodyI = el('textarea', { rows: 3, placeholder: 'نص الإشعار…' });
  const previewBox = el('div', { class: 'card', style: 'background:var(--bg2);margin-top:10px' });
  tplS.addEventListener('change', async () => {
    if (!tplS.value) return;
    const t = (await get('/api/notifications/templates')).items.find(x => x.id === tplS.value);
    titleI.value = t.titleAr; bodyI.value = t.bodyAr;
  });
  async function preview() {
    const j = await fetch('/api/notifications/preview', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ audience: audienceS.value, templateId: tplS.value || null, titleAr: titleI.value, bodyAr: bodyI.value }) }).then(r => r.json());
    if (j.message) { toast(j.message, 'err'); return; }
    previewBox.innerHTML = '';
    previewBox.append(
      el('h3', { style: 'font-size:13px' }, 'معاينة قبل الإرسال'),
      kvGrid([['عدد المستلمين التقديري', fmtNum(j.recipientsEstimate)], ['الفئة', j.audience], ['القناة', j.channel], ['يتطلب', 'تأكيداً صريحاً + إعادة تحقق + سبباً']]),
      el('div', { class: 'section-title' }, 'النص النهائي'),
      el('div', { style: 'font-weight:700' }, j.title), el('div', { style: 'font-size:13px;color:var(--text2)' }, j.body),
      el('div', { class: 'm-actions' }, el('button', { class: 'btn danger sm', onclick: () => send(j) }, `إرسال فعلي إلى ${fmtNum(j.recipientsEstimate)} مستلم`)));
  }
  async function send(previewData) {
    confirmSensitive({
      title: 'تأكيد إرسال الإشعار', subtitle: `سيصل إلى ${previewData.recipientsEstimate} مستلم — العملية تُسجل كحملة في السجل`,
      impact: 'إشعار فوري عبر القناة المحددة — لا إرسال لمن عطّل الإشعارات', reauth: true,
      onConfirm: async (reason) => {
        const j = await fetch('/api/notifications/send', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ audience: audienceS.value, templateId: tplS.value || null, titleAr: titleI.value, bodyAr: bodyI.value, confirm: true, reason }) }).then(r => r.json());
        if (j.message) throw new Error(j.message);
        toast(`أُرسلت: ${j.delivered} مُسلّم، ${j.failed} فاشل`);
        document.querySelectorAll('.overlay').forEach(o => o.remove()); location.reload();
      },
    });
  }
  const card = el('div', { class: 'card', style: 'max-width:760px' },
    el('label', { class: 'field' }, el('span', {}, 'الفئة المستهدفة'), audienceS),
    el('label', { class: 'field' }, el('span', {}, 'القالب (اختياري)'), tplS),
    el('label', { class: 'field' }, el('span', {}, 'العنوان'), titleI),
    el('label', { class: 'field' }, el('span', {}, 'النص'), bodyI),
    el('div', { class: 'm-actions' }, el('button', { class: 'btn primary sm', onclick: preview }, 'معاينة وتأكيد')),
    previewBox);
  root.appendChild(card);
}

async function ntemplates(root) {
  root.appendChild(pageHead('قوالب الإشعارات', 'نصوص الإشعارات المعتمدة مع متغيراتها — التعديل موثق'));
  const { items } = await get('/api/notifications/templates');
  for (const t of items) {
    root.appendChild(el('div', { class: 'card', style: 'margin-bottom:10px' },
      el('h3', {}, t.titleAr, el('span', { class: 'bdg b-blue', style: 'margin-inline-start:8px' }, t.key), el('span', { class: 'cap' }, `${t.channel} • محدث: ${fmtDateOnly(t.updatedAt)} بواسطة ${t.updatedBy}`)),
      el('div', { style: 'font-size:13px;color:var(--text2)' }, t.bodyAr),
      el('div', { class: 'm-actions' }, el('button', { class: 'btn xs', onclick: () => editNTemplate(t) }, 'تعديل'))));
  }
}
function editNTemplate(t) {
  const titleI = el('input', { value: t.titleAr }), bodyI = el('textarea', { rows: 3 }, t.bodyAr);
  const err = el('div', { class: 'login-error hidden' });
  const w = openModal(el('div', { class: 'modal' }, el('h2', {}, `تعديل قالب: ${t.key}`),
    el('label', { class: 'field' }, el('span', {}, 'العنوان'), titleI),
    el('label', { class: 'field' }, el('span', {}, 'النص'), bodyI), err,
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: async () => {
        try {
          await fetch(`/api/notifications/templates/${t.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ titleAr: titleI.value, bodyAr: bodyI.value, reason: 'تحديث قالب إشعار من مركز القيادة' }) }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
          toast('حُفظ وتسجّل'); w.close(); location.reload();
        } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
      } }, 'حفظ'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}

async function campaigns(root) {
  root.appendChild(pageHead('حملات الإشعارات وسجل التسليم', 'كل إرسال يُحفظ كحملة مع نتائج التسليم الفعلية'));
  const { items } = await get('/api/notifications/campaigns?pageSize=20');
  root.appendChild(el('div', { class: 'card', style: 'margin-bottom:14px' }, el('h3', {}, 'الحملات'),
    el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['الحملة', 'الفئة', 'المستلمون', 'مُسلّم', 'فاشل', 'أُرسلت'].map(h => el('th', {}, h)))),
      el('tbody', {}, items.map(c => el('tr', {},
        el('td', {}, el('div', { style: 'font-weight:600' }, c.titleAr), el('div', { class: 'muted' }, c.createdBy)),
        el('td', {}, el('span', { class: 'bdg b-gray' }, c.audience)),
        el('td', { class: 'num' }, c.recipientsEstimate), el('td', { class: 'num', style: 'color:var(--green)' }, c.sentCount),
        el('td', { class: 'num', style: 'color:var(--red)' }, c.failedCount), el('td', { class: 'muted' }, fmtDate(c.sentAt)))))))));
  const table = dataTable({
    columns: [
      { label: 'الوقت', render: (d) => el('span', { class: 'muted' }, fmtDate(d.at)) },
      { label: 'المستخدم', key: 'userId', cls: 'num' },
      { label: 'الحملة', key: 'campaignTitle' },
      { label: 'القناة', key: 'channel' },
      { label: 'الحالة', render: (d) => badge(d.status, d.status === 'failed' ? ['b-red', d.error || 'فشل'] : null) },
    ],
    fetcher: (p) => get(`/api/notifications/deliveries?page=${p.page}&pageSize=${p.pageSize}`),
  });
  root.appendChild(table);
}

// ================= التشغيل والنسخ والصيانة =================
async function operations(root) {
  root.appendChild(pageHead('التشغيل والصيانة والنسخ الاحتياطي', 'صحة الخدمات، النسخ الاحتياطي الحقيقي، وضع الصيانة — التأثير يُعرض قبل أي تفعيل'));
  const h = await get('/api/ops/health');
  const svcGrid = el('div', { class: 'grid k2', style: 'margin-bottom:14px' });
  for (const s of h.services) svcGrid.appendChild(el('div', { class: 'svc' },
    el('span', { class: `dot ${s.status === 'operational' ? 'ok' : s.status === 'warning' ? 'warn' : 'crit'}` }),
    el('div', { style: 'flex:1' }, el('div', { style: 'font-weight:700;font-size:13px' }, s.nameAr), el('div', { style: 'font-size:11px;color:var(--text3)' }, s.detail)),
    badge(s.status === 'operational' ? 'operational' : s.status)));
  root.appendChild(svcGrid);

  const backups = el('div', { class: 'card', style: 'margin-bottom:14px' }, el('h3', {}, 'النسخ الاحتياطي', el('span', { class: 'cap' }, `الجدولة: ${h.jobs[0]?.schedule || '—'}`)),
    el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['النسخة', 'الوقت', 'الحالة', 'الحجم', 'الوجهة', 'اختبار استعادة'].map(hh => el('th', {}, hh)))),
      el('tbody', {}, h.backups.slice(0, 8).map(b => el('tr', {},
        el('td', { class: 'num' }, b.id), el('td', { class: 'muted' }, fmtDate(b.at)), badge(b.status),
        el('td', { class: 'num' }, b.sizeBytes ? `${(b.sizeBytes / 1048576).toFixed(1)} MB` : '—'),
        el('td', { class: 'muted', style: 'font-size:11px' }, b.destination),
        el('td', {}, b.restoreTested ? el('span', { class: 'bdg b-green' }, 'تم') : el('span', { class: 'bdg b-gray' }, 'لم يُختبر'))))))),
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary sm', onclick: () => confirmSensitive({
        title: 'تشغيل نسخة احتياطية الآن', subtitle: 'تنفيذ حقيقي: نسخ المخزن وسجلّي السلسلة إلى data/backups/', reauth: true, danger: false, confirmLabel: 'تشغيل النسخ',
        onConfirm: async (reason) => {
          const j = await fetch('/api/ops/backups/run', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ reason }) }).then(r => r.json());
          if (j.message) throw new Error(j.message);
          toast(`نجحت النسخة ${j.backup.id} — ${(j.backup.sizeBytes / 1024).toFixed(0)} KB`); win.close(); location.reload();
        } }) }, 'تشغيل نسخة الآن'),
      el('button', { class: 'btn sm', onclick: () => openModal(el('div', { class: 'modal' }, el('h2', {}, 'سياسة الاستعادة'),
        el('div', { style: 'font-size:13.5px;line-height:2;color:var(--text2)' }, 'الاستعادة خاضعة لمراجعة مسبقة وتأكيد قوي وتنفذ عبر Backend عند النشر — مع المحافظة على إمكانية العودة للحالة السابقة عند دعمها. التفاصيل في DOCUMENTATION/BACKUP_AND_RECOVERY_AR.md.'),
        el('div', { class: 'm-actions' }, el('button', { class: 'btn', onclick: () => document.querySelectorAll('.overlay').forEach(o => o.remove()) }, 'فهمت')))) }, 'سياسة الاستعادة')));
  root.appendChild(backups);

  const maint = h.maintenance;
  root.appendChild(el('div', { class: 'card' }, el('h3', {}, 'وضع الصيانة', el('span', { class: 'cap' }, maint.enabled ? 'مفعّل!' : 'معطل')),
    el('div', { style: 'display:flex;align-items:center;gap:14px;flex-wrap:wrap' },
      switchEl(maint.enabled, () => {}),
      el('span', { style: 'font-size:13px;color:var(--text2)' }, maint.enabled ? `مفعّل على: ${maint.products.join('، ') || 'المنظومة كلها'}` : 'الخدمات تعمل طبيعياً'),
      el('button', { class: 'btn sm ' + (maint.enabled ? 'danger' : 'primary'), onclick: () => maintenanceToggle(!maint.enabled) }, maint.enabled ? 'تعطيل وضع الصيانة' : 'تفعيل وضع الصيانة'))),
    el('div', { class: 'card', style: 'margin-top:14px' }, el('h3', {}, 'المهام الخلفية'),
      el('div', {}, h.jobs.map(j => el('div', { class: 'list-row' }, el('span', { style: 'font-weight:600' }, j.nameAr), el('span', { class: 'muted' }, j.schedule), badge(j.lastStatus === 'operational' ? 'ok' : j.lastStatus))))));
}
function maintenanceToggle(enable) {
  confirmSensitive({
    title: enable ? 'تفعيل وضع الصيانة' : 'تعطيل وضع الصيانة',
    subtitle: 'قبل التفعيل راجع التأثير: تُعرض شاشة صيانة لمستخدمي المنتجات المشمولة (عبر وسيط الإشعارات في Backend عند النشر)',
    impact: enable ? 'توقف عرض الخدمة للمستخدمين النهائيين للمنتجات المشمولة' : 'عودة الخدمة طبيعياً',
    reauth: true, danger: enable, confirmLabel: enable ? 'تأكيد التفعيل' : 'تأكيد التعطيل',
    onConfirm: async (reason) => {
      const products = enable ? (prompt('المنتجات المشمولة (افصل بفواصل، اترك فارغاً للكل):', 'ayzr-user') || '').split(',').map(s => s.trim()).filter(Boolean) : [];
      const j = await fetch('/api/ops/maintenance', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ enabled: enable, products, reason }) }).then(r => r.json());
      if (j.message) throw new Error(j.message);
      toast(j.impact); document.querySelectorAll('.overlay').forEach(o => o.remove()); location.reload();
    },
  });
}

export const routes = { support, tickets, templates, performance, mcp, 'mcp-clients': mcpClients, 'mcp-tokens': mcpTokens, 'mcp-logs': mcpLogs, market, notify, ntemplates, campaigns, operations };
