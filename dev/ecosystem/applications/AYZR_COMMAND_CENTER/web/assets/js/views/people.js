'use strict';
/** المجموعات B/F/G/M — المستخدمون (ملف تفصيلي بـ11 تبويباً)، المحللون، التوصيات، الفريق والأدوار. */
import { get, post, patch, sensitive, downloadCsv } from '../api.js';
import { el, badge, fmtDate, fmtDateOnly, fmtNum, money, dataTable, confirmSensitive, openModal, tabs, kvGrid, toast } from '../ui.js';

function pageHead(title, sub) { return el('div', { class: 'page-head' }, el('div', {}, el('h1', { class: 'page-title' }, title), sub ? el('div', { class: 'page-sub' }, sub) : null)); }

// ================= المستخدمون =================
async function users(root) {
  root.appendChild(pageHead('إدارة المستخدمين', 'بحث بـ ID / الاسم / البريد / Public ID / معاملة — الترقيم والفلترة من الخادم'));
  const openTarget = window.__ccOpenTarget; window.__ccOpenTarget = null;

  const q = el('input', { placeholder: 'بحث…', style: 'min-width:220px' });
  const tier = el('select', {}, [['all', 'كل المستويات'], ['free', 'FREE'], ['pro', 'PRO'], ['vip', 'VIP GOLD']].map(([v, l]) => el('option', { value: v }, l)));
  const stateS = el('select', {}, [['all', 'كل الحالات'], ['active', 'نشط'], ['suspended', 'موقوف'], ['banned', 'محظور'], ['expiring7d', 'ينتهي قريباً'], ['expired', 'منتهي']].map(([v, l]) => el('option', { value: v }, l)));
  const filters = el('div', { class: 'filters' },
    el('label', { class: 'field' }, el('span', {}, 'بحث'), q),
    el('label', { class: 'field' }, el('span', {}, 'المستوى'), tier),
    el('label', { class: 'field' }, el('span', {}, 'الحالة'), stateS),
    el('button', { class: 'btn sm', onclick: () => table.refresh() }, 'تحديث'));
  const table = dataTable({
    columns: [
      { label: 'المستخدم', render: (u) => el('div', {}, el('div', { style: 'font-weight:700' }, u.name), el('div', { class: 'muted dir-ltr' }, u.email)) },
      { label: 'Public ID', key: 'publicId', cls: 'num' },
      { label: 'المستوى', render: (u) => badge(u.tier) },
      { label: 'الحالة', render: (u) => badge(u.state) },
      { label: 'الانتهاء', render: (u) => el('span', { class: u.expiry && new Date(u.expiry) < Date.now() && u.tier !== 'free' ? 'bdg b-red' : '' }, fmtDateOnly(u.expiry)) },
      { label: 'تذاكر مفتوحة', key: 'openTickets', cls: 'num' },
      { label: 'آخر نشاط', render: (u) => el('span', { class: 'muted' }, fmtDate(u.lastActivity)) },
    ],
    fetcher: (p) => get(`/api/users?page=${p.page}&pageSize=${p.pageSize}&q=${encodeURIComponent(p.q || '')}&tier=${tier.value}&state=${stateS.value}`),
    filters: () => ({ q: q.value }),
    onRowClick: (u) => openUserDetail(u.id),
  });
  q.addEventListener('input', () => { clearTimeout(q._t); q._t = setTimeout(() => table.refresh(), 350); });
  tier.addEventListener('change', () => table.refresh());
  stateS.addEventListener('change', () => table.refresh());
  root.append(filters, table);
  if (openTarget?.type === 'users') openUserDetail(openTarget.id);
}

async function openUserDetail(id) {
  const d = await get(`/api/users/${id}`);
  const u = d.user;
  const isOwner = (await get('/api/auth/me')).account;
  const canWrite = isOwner.permissions.includes('*') || isOwner.permissions.includes('users.write');
  const canSuspend = isOwner.permissions.includes('*') || isOwner.permissions.includes('users.suspend');

  const tabDefs = ['نظرة عامة', 'الملف الشخصي', 'الاشتراكات', 'المدفوعات', 'التعبئات', 'النشاط والتدقيق', 'التوصيات', 'التذاكر', 'الإشعارات', 'الأمان'];
  let activeTab = 'نظرة عامة';
  const body = el('div', { class: 'modal wide' },
    el('h2', {}, `${u.name}`, el('span', { class: 'bdg b-blue', style: 'margin-inline-start:10px' }, u.publicId)),
    el('div', { class: 'm-sub dir-ltr' }, `${u.email} • ${u.id} • مسجل ${fmtDate(u.registeredAt)}`));
  const tabBar = tabs(tabDefs.map(t => ({ id: t, label: t })), () => renderTab());
  const tabBody = el('div', {});
  body.append(tabBar, tabBody);

  const summary = () => {
    tabBody.innerHTML = '';
    const totals = d.financialTotals;
    tabBody.appendChild(el('div', { class: 'grid k4', style: 'margin-bottom:14px' },
      el('div', { class: 'kpi' }, el('div', { class: 'v' }, badge(u.tier)), el('div', { class: 'l' }, 'المستوى الحالي'), el('div', { class: 'extra' }, 'الحالة: ' + (u.state === 'active' ? 'نشط' : u.state === 'suspended' ? 'موقوف' : u.state))),
      el('div', { class: 'kpi g' }, el('div', { class: 'v' }, fmtNum(d.subscriptions.filter(s => s.state === 'active').length)), el('div', { class: 'l' }, 'اشتراكات نشطة'), el('div', { class: 'extra' }, `من إجمالي ${d.subscriptions.length}`)),
      el('div', { class: 'kpi' }, el('div', { class: 'v' }, fmtNum(d.payments.length)), el('div', { class: 'l' }, 'معاملات دفع'), el('div', { class: 'extra' }, `${d.payments.filter(p => p.status === 'completed').length} مكتملة`)),
      el('div', { class: 'kpi p' }, el('div', { class: 'v' }, fmtNum(d.recharges.length)), el('div', { class: 'l' }, 'سجلات تعبئة'), el('div', { class: 'extra' }, totals.filter(t => t.type === 'recharge').map(t => `${t.total} ${t.currency}`).join(' • ') || '—'))));
    tabBody.appendChild(el('div', { class: 'grid k2' },
      el('div', { class: 'card' }, el('h3', {}, 'آخر معاملات'), txTable([...d.payments, ...d.recharges].slice(0, 8))),
      el('div', { class: 'card' }, el('h3', {}, 'التذاكر الحديثة'), d.tickets.length ? d.tickets.map(t => el('div', { class: 'list-row' }, el('div', {}, el('div', { style: 'font-weight:600' }, t.subject), el('div', { class: 'muted' }, t.id)), badge(t.status))) : el('div', { class: 'sr-empty' }, 'لا تذاكر'))));
  };
  const txTable = (list) => el('div', {}, el('table', { class: 'tbl' },
    el('thead', {}, el('tr', {}, ['المعاملة', 'النوع', 'المبلغ', 'الشبكة', 'الحالة', 'التاريخ'].map(h => el('th', {}, h)))),
    el('tbody', {}, list.length ? list.map(t => el('tr', {},
      el('td', { class: 'num' }, t.id), el('td', {}, badge(t.type)),
      el('td', { class: 'num' }, money(t.amount, t.currency)), el('td', { class: 'muted' }, t.network || '—'),
      el('td', {}, badge(t.status)), el('td', { class: 'muted' }, fmtDate(t.createdAt)))) : el('tr', {}, el('td', { colspan: 6, class: 'muted', style: 'text-align:center;padding:16px' }, 'لا معاملات')))));

  function renderTab() {
    tabBody.innerHTML = '';
    if (activeTab === 'نظرة عامة') return summary();
    if (activeTab === 'الملف الشخصي') {
      tabBody.appendChild(kvGrid([
        ['الاسم', u.name], ['البريد', u.email], ['Public ID', u.publicId], ['المعرف', u.id],
        ['اللغة', u.language === 'ar' ? 'العربية' : u.language], ['الدولة', u.country || '—'],
        ['الإشعارات', u.notificationsEnabled ? 'مفعّلة' : 'معطلة'], ['طريقة التفعيل الأخير', u.method || '—'],
        ['آخر نشاط', fmtDate(u.lastActivity)], ['تاريخ التسجيل', fmtDate(u.registeredAt)],
      ]));
      if (canWrite) {
        tabBody.appendChild(el('div', { class: 'm-actions' },
          el('button', { class: 'btn sm', onclick: () => editUserFields(u) }, 'تعديل البيانات المسموحة')));
      }
      return;
    }
    if (activeTab === 'الاشتراكات') {
      tabBody.appendChild(el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' },
        el('thead', {}, el('tr', {}, ['الاشتراك', 'الخطة', 'الحالة', 'البداية', 'الانتهاء', 'النوع', 'بواسطة'].map(h => el('th', {}, h)))),
        el('tbody', {}, d.subscriptions.length ? d.subscriptions.map(s => el('tr', {},
          el('td', { class: 'num' }, s.id), el('td', {}, badge(s.plan)), el('td', {}, badge(s.state)),
          el('td', { class: 'muted' }, fmtDateOnly(s.start)), el('td', { class: 'muted' }, fmtDateOnly(s.expiry)),
          el('td', {}, badge(s.activationType)), el('td', { class: 'muted' }, s.activatedBy || '—'))) : el('tr', {}, el('td', { colspan: 7, class: 'muted', style: 'text-align:center;padding:16px' }, 'حساب FREE — لا اشتراكات مدفوعة'))))));
      return;
    }
    if (activeTab === 'المدفوعات') return tabBody.appendChild(el('div', { class: 'card' }, el('h3', {}, 'سجل المدفوعات (قراءة فقط — لا تعديل على السجلات المالية)'), txTable(d.payments)));
    if (activeTab === 'التعبئات') return tabBody.appendChild(el('div', { class: 'card' }, el('h3', {}, 'سجلات التعبئة الكاملة'), txTable(d.recharges)));
    if (activeTab === 'النشاط والتدقيق') {
      tabBody.appendChild(el('div', { class: 'timeline' }, d.audit.length ? d.audit.map(a => el('div', { class: 'tl-item' },
        el('div', { class: 'tt' }, `${a.action} — بواسطة ${a.actorName || 'النظام'}`),
        el('div', { style: 'font-size:12px;color:var(--text2)' }, a.reason || ''),
        el('div', { class: 'td' }, fmtDate(a.at)))) : el('div', { class: 'sr-empty' }, 'لا عمليات إدارية مسجلة على هذا المستخدم')));
      return;
    }
    if (activeTab === 'التوصيات') {
      tabBody.appendChild(el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' },
        el('thead', {}, el('tr', {}, ['التوصية', 'الاتجاه', 'الدخول', 'الأهداف', 'وقف', 'الحالة'].map(h => el('th', {}, h)))),
        el('tbody', {}, d.recommendations.map(r => el('tr', {},
          el('td', { class: 'num' }, r.id), el('td', {}, badge(r.direction)),
          el('td', { class: 'num' }, r.entry),
          el('td', { class: 'muted dir-ltr' }, `${r.tp1} / ${r.tp2} / ${r.tp3}`), el('td', { class: 'num' }, r.sl),
          el('td', {}, badge(r.status))))))));
      return;
    }
    if (activeTab === 'التذاكر') return tabBody.appendChild(el('div', { class: 'card' }, d.tickets.length ? d.tickets.map(t => el('div', { class: 'list-row' }, el('div', {}, el('div', { style: 'font-weight:600' }, t.subject), el('div', { class: 'muted' }, `${t.id} • أولوية ${t.priority}`)), el('div', { style: 'text-align:end' }, badge(t.status), el('div', { class: 'muted' }, fmtDate(t.updatedAt))))) : el('div', { class: 'sr-empty' }, 'لا تذاكر')));
    if (activeTab === 'الإشعارات') return tabBody.appendChild(el('div', { class: 'card' }, el('h3', {}, 'سجل تسليم الإشعارات'), d.notifications.length ? d.notifications.map(n => el('div', { class: 'list-row' }, el('div', {}, el('div', { style: 'font-weight:600' }, n.campaignTitle || n.campaignId), el('div', { class: 'muted' }, n.channel)), el('div', { style: 'text-align:end' }, badge(n.status), el('div', { class: 'muted' }, fmtDate(n.at))))) : el('div', { class: 'sr-empty' }, 'لا إشعارات مسجلة')));
    if (activeTab === 'الأمان') {
      tabBody.appendChild(el('div', { class: 'grid k3' },
        el('div', { class: 'kpi' }, el('div', { class: 'v' }, fmtNum(d.security.accountAgeDays)), el('div', { class: 'l' }, 'عمر الحساب (يوم)')),
        el('div', { class: 'kpi ' + (d.security.state === 'active' ? 'g' : 'r') }, el('div', { class: 'v' }, badge(d.security.state)), el('div', { class: 'l' }, 'حالة الحساب')),
        el('div', { class: 'kpi' }, el('div', { class: 'v' }, fmtNum(d.security.openIncidents)), el('div', { class: 'l' }, 'تذاكر مفتوحة'))));
      return;
    }
  }

  function editUserFields(u) {
    const nameI = el('input', { value: u.name }), emailI = el('input', { value: u.email, class: 'dir-ltr' }), langS = el('select', {}, el('option', { value: 'ar', selected: u.language === 'ar' }, 'العربية'), el('option', { value: 'en', selected: u.language === 'en' }, 'English'));
    const err = el('div', { class: 'login-error hidden' });
    const w = openModal(el('div', { class: 'modal' },
      el('h2', {}, 'تعديل بيانات المستخدم'), el('div', { class: 'm-sub' }, 'الحقول المسموحة فقط — كل تعديل يُسجل بالقيم قبل/بعد والسبب في سجل التدقيق'),
      el('label', { class: 'field' }, el('span', {}, 'الاسم'), nameI),
      el('label', { class: 'field' }, el('span', {}, 'البريد'), emailI),
      el('label', { class: 'field' }, el('span', {}, 'اللغة'), langS),
      err,
      el('div', { class: 'm-actions' },
        el('button', { class: 'btn primary', onclick: async () => {
          try {
            await patch(`/api/users/${u.id}`, { changes: { name: nameI.value, email: emailI.value, language: langS.value }, reason: 'تعديل بيانات ملف المستخدم من مركز القيادة بطلب من المالك/الإدارة' });
            w.close(); toast('تم التعديل وتسجيله في سجل التدقيق');
            document.querySelectorAll('.overlay').forEach(o => o.remove());
            openUserDetail(u.id);
          } catch (e) { err.textContent = { reason_required: 'السبب إلزامي (10 أحرف على الأقل)' }[e.message] || e.message; err.classList.remove('hidden'); }
        } }, 'حفظ وتوثيق'),
        el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
  }

  const actions = el('div', { class: 'm-actions' },
    canSuspend && u.state === 'active' ? el('button', { class: 'btn danger sm', onclick: () => confirmSensitive({
      title: `تعليق الحساب — ${u.name}`, subtitle: 'سيمنع المستخدم من استخدام الخدمة وفق سياسة المنظومة',
      impact: 'توقف فوري لاستخدام الحساب، مع إمكانية الاستعادة وفق السياسة', reauth: true, danger: true,
      onConfirm: async (reason) => { await sensitive('POST', `/api/users/${u.id}/suspend`, { reason }, { reauthFn: () => {} }); toast('تم تعليق الحساب وتسجيل العملية'); win.close(); },
    }) }, 'تعليق الحساب') : null,
    canSuspend && u.state === 'suspended' ? el('button', { class: 'btn success sm', onclick: () => confirmSensitive({
      title: `استعادة الحساب — ${u.name}`, subtitle: 'إعادة تفعيل الحساب وفق السياسة المعتمدة',
      impact: 'يعود المستخدم لاستخدام الخدمة فوراً', reauth: true, danger: false, confirmLabel: 'تأكيد الاستعادة',
      onConfirm: async (reason) => { await sensitive('POST', `/api/users/${u.id}/restore`, { reason }, { reauthFn: () => {} }); toast('تمت الاستعادة وتسجيل العملية'); win.close(); },
    }) }, 'استعادة الحساب') : null,
    el('button', { class: 'btn sm', onclick: () => confirmSensitive({
      title: `إنهاء جلسات المستخدم — ${u.name}`, subtitle: 'يتطلب نقطة نهاية في Backend المستخدمين (موثقة في API_INTEGRATION_AR.md)',
      impact: 'خروج المستخدم من جميع الأجهزة — يُنفذ عند توفر نقطة Backend', reauth: true, danger: true, confirmLabel: 'محاولة التنفيذ الموثق',
      onConfirm: async (reason) => { try { await sensitive('POST', `/api/users/${u.id}/terminate-sessions`, { reason }, { reauthFn: () => {} }); toast('تم إنهاء الجلسات عبر Backend'); } catch (e) { toast(e.status === 501 ? 'الإجراء موثق بانتظار نقطة Backend: ' + (e.data?.required || '') : e.message, 'warn'); } win.close(); },
    }) }, 'إنهاء جلسات المستخدم'),
    el('button', { class: 'btn ghost sm', onclick: () => downloadCsv(`/api/finance/transactions?userId=${u.id}&format=csv`) }, 'تصدير معاملاته CSV'),
  );

  renderTab();
  const win = openModal(body, { wide: true, onClose: () => { } });
  body.appendChild(actions);
}

// ================= المحللون =================
async function analysts(root) {
  root.appendChild(pageHead('حسابات المحللين', 'تحكم مركزي — التعطيل لا يحذف سجلات التوصيات السابقة أبداً'));
  const table = dataTable({
    columns: [
      { label: 'المحلل', render: (a) => el('div', {}, el('div', { style: 'font-weight:700' }, a.displayNameAr || a.name), el('div', { class: 'muted dir-ltr' }, a.email)) },
      { label: 'الحالة', render: (a) => badge(a.status) },
      { label: 'قناة VIP', render: (a) => a.vipChannel ? el('span', { class: 'bdg b-gold' }, 'مفعّلة') : el('span', { class: 'bdg b-gray' }, '—') },
      { label: 'توصيات', key: 'recommendationsCount', cls: 'num' },
      { label: 'نشطة', key: 'activeCount', cls: 'num' },
      { label: 'تحقق أهداف', key: 'winsCount', cls: 'num' },
      { label: 'انضم', render: (a) => el('span', { class: 'muted' }, fmtDateOnly(a.joinedAt)) },
    ],
    fetcher: (p) => get(`/api/analysts?page=${p.page}&pageSize=${p.pageSize}`),
    onRowClick: (a) => openAnalyst(a.id),
  });
  const addBtn = el('button', { class: 'btn primary sm', onclick: () => newAnalyst() }, '＋ إنشاء حساب محلل');
  root.append(el('div', { class: 'page-head' }, el('div', {}, el('h1', { class: 'page-title' }, 'حسابات المحللين'), el('div', { class: 'page-sub' }, 'تحكم مركزي — التعطيل لا يحذف السجلات')), el('div', {}, addBtn)), table);
}

async function newAnalyst() {
  const nameI = el('input'), dispI = el('input'), emailI = el('input', { class: 'dir-ltr' }), vipS = el('div', { class: 'switch', onclick: function () { this.classList.toggle('on'); } });
  const err = el('div', { class: 'login-error hidden' });
  const w = openModal(el('div', { class: 'modal' }, el('h2', {}, 'إنشاء حساب محلل'), el('div', { class: 'm-sub' }, 'عملية حساسة — تتطلب إعادة تحقق أمنية وتسجّل في التدقيق'),
    el('label', { class: 'field' }, el('span', {}, 'الاسم'), nameI),
    el('label', { class: 'field' }, el('span', {}, 'الاسم المعروض'), dispI),
    el('label', { class: 'field' }, el('span', {}, 'البريد'), emailI),
    el('div', { class: 'list-row' }, el('span', {}, 'قناة VIP مباشرة'), vipS), err,
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: async () => {
        confirmSensitive({ title: 'تأكيد إنشاء المحلل', subtitle: 'سيُنشأ الحساب بالحالة النشطة', reauth: true, danger: false, confirmLabel: 'تأكيد الإنشاء',
          onConfirm: async (reason) => {
            try {
              const r = await fetch('/api/analysts', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': (await import('../api.js')).getCsrf() }, credentials: 'same-origin', body: JSON.stringify({ name: nameI.value, displayNameAr: dispI.value, email: emailI.value, vipChannel: vipS.classList.contains('on') }) }).then(x => x.json());
              if (r.message) throw new Error(r.message);
              w.close(); toast('تم إنشاء المحلل وتسجيل العملية'); location.reload();
            } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
          } });
      } }, 'متابعة بالتأكيد الأمني'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}

async function openAnalyst(id) {
  const d = await get(`/api/analysts/${id}`);
  const a = d.analyst;
  const body = el('div', { class: 'modal wide' },
    el('h2', {}, a.displayNameAr || a.name, el('span', { style: 'margin-inline-start:10px' }, badge(a.status))),
    el('div', { class: 'm-sub dir-ltr' }, a.email),
    el('div', { class: 'grid k4', style: 'margin-bottom:12px' },
      el('div', { class: 'kpi' }, el('div', { class: 'v' }, fmtNum(d.performance.total)), el('div', { class: 'l' }, 'إجمالي التوصيات')),
      el('div', { class: 'kpi g' }, el('div', { class: 'v' }, fmtNum(d.performance.achieved)), el('div', { class: 'l' }, 'تحقق أهداف')),
      el('div', { class: 'kpi r' }, el('div', { class: 'v' }, fmtNum(d.performance.stoppedOut)), el('div', { class: 'l' }, 'وقفات خسارة')),
      el('div', { class: 'kpi gold' }, el('div', { class: 'v' }, `${d.performance.winRate}%`), el('div', { class: 'l' }, 'نسبة النجاح'))),
    el('h3', { style: 'margin:12px 0 8px' }, 'سجل التوصيات (محفوظ كاملاً حتى بعد التعطيل)'),
    el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['التوصية', 'الاتجاه', 'الدخول', 'وقف', 'الحالة', 'النتيجة'].map(h => el('th', {}, h)))),
      el('tbody', {}, d.recommendations.map(r => el('tr', {},
        el('td', { class: 'num' }, r.id), el('td', {}, badge(r.direction)), el('td', { class: 'num' }, r.entry), el('td', { class: 'num' }, r.sl),
        el('td', {}, badge(r.status)), el('td', { class: 'muted' }, r.result || '—')))))),
    el('div', { class: 'm-actions' },
      el('button', { class: a.status === 'active' ? 'btn danger sm' : 'btn success sm', onclick: () => confirmSensitive({
        title: a.status === 'active' ? 'تعطيل المحلل' : 'تفعيل المحلل',
        subtitle: 'تغيير الحالة لا يحذف أي سجل — التوصيات السابقة محفوظة',
        reauth: true, danger: a.status === 'active',
        onConfirm: async (reason) => {
          const r = await fetch(`/api/analysts/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': (await import('../api.js')).getCsrf() }, credentials: 'same-origin', body: JSON.stringify({ status: a.status === 'active' ? 'suspended' : 'active', reason }) });
          const j = await r.json(); if (j.message) throw new Error(j.message);
          toast('تم التحديث وتسجيله في التدقيق'); win.close(); location.reload();
        } }) }, a.status === 'active' ? 'تعطيل الحساب' : 'إعادة تفعيل الحساب')));
  openModal(body, { wide: true });
}

// ================= التوصيات =================
async function recommendations(root) {
  root.appendChild(pageHead('جميع التوصيات', 'مراقبة كاملة: نشطة، مكتملة، مغلقة — مع سجل أحداث كل توصية'));
  const statusS = el('select', {}, [['all', 'الكل'], ['active', 'النشطة'], ['completed', 'المكتملة'], ['closed', 'المغلقة'], ['BUY', 'شراء فقط']].map(([v, l]) => el('option', { value: v }, l)));
  statusS.addEventListener('change', () => table.refresh());
  root.appendChild(el('div', { class: 'filters' }, el('label', { class: 'field' }, el('span', {}, 'الحالة/النوع'), statusS)));
  const openTarget = window.__ccOpenTarget; window.__ccOpenTarget = null;
  const table = dataTable({
    columns: [
      { label: 'التوصية', key: 'id', cls: 'num' },
      { label: 'المحلل', key: 'analystName' },
      { label: 'الاتجاه', render: (r) => badge(r.direction) },
      { label: 'الدخول', key: 'entry', cls: 'num' },
      { label: 'TP1/TP2/TP3', render: (r) => el('span', { class: 'muted dir-ltr' }, `${r.tp1} / ${r.tp2} / ${r.tp3}`) },
      { label: 'SL', key: 'sl', cls: 'num' },
      { label: 'الجمهور', render: (r) => badge(r.audience, r.audience === 'vip' ? ['b-gold', 'VIP'] : r.audience === 'pro' ? ['b-blue', 'PRO'] : ['b-gray', 'الجميع']) },
      { label: 'الحالة', render: (r) => badge(r.status) },
      { label: 'أُنشئت', render: (r) => el('span', { class: 'muted' }, fmtDate(r.createdAt)) },
    ],
    fetcher: (p) => get(`/api/recommendations?page=${p.page}&pageSize=${p.pageSize}&status=${statusS.value === 'BUY' ? 'all' : statusS.value}&direction=${statusS.value === 'BUY' ? 'BUY' : 'all'}`),
    onRowClick: (r) => openRec(r.id),
  });
  root.appendChild(table);
  if (openTarget?.type === 'recommendations') openRec(openTarget.id);
}

async function openRec(id) {
  const d = await get(`/api/recommendations/${id}`);
  const r = d.recommendation;
  const body = el('div', { class: 'modal' },
    el('h2', {}, `${r.direction} ${r.symbol} @ ${r.entry}`, el('span', { style: 'margin-inline-start:10px' }, badge(r.status))),
    el('div', { class: 'm-sub' }, `${r.id} • المحلل: ${d.analystName} • الجمهور: ${r.audience}`),
    el('div', { class: 'grid k4', style: 'margin-bottom:10px' },
      el('div', { class: 'kpi' }, el('div', { class: 'v', style: 'font-size:18px' }, r.entry), el('div', { class: 'l' }, 'سعر الدخول')),
      el('div', { class: 'kpi g' }, el('div', { class: 'v', style: 'font-size:18px' }, r.tp1), el('div', { class: 'l' }, 'TP1')),
      el('div', { class: 'kpi g' }, el('div', { class: 'v', style: 'font-size:18px' }, r.tp2), el('div', { class: 'l' }, 'TP2')),
      el('div', { class: 'kpi r' }, el('div', { class: 'v', style: 'font-size:18px' }, r.sl), el('div', { class: 'l' }, 'SL'))),
    el('div', { class: 'section-title' }, 'سجل أحداث التوصية'),
    el('div', { class: 'timeline' }, r.events.map(ev => el('div', { class: 'tl-item' },
      el('div', { class: 'tt' }, ev.text + (ev.by ? ` — ${ev.by}` : '')),
      ev.reason ? el('div', { style: 'font-size:12px;color:var(--text2)' }, ev.reason) : null,
      ev.note ? el('div', { style: 'font-size:12px;color:var(--text2)' }, ev.note) : null,
      el('div', { class: 'td' }, fmtDate(ev.at))))),
    el('div', { class: 'm-actions' },
      r.status === 'active' ? el('button', { class: 'btn danger sm', onclick: () => confirmSensitive({
        title: 'إغلاق إداري للتوصية', subtitle: 'عملية إدارية موثقة — تُسجل في أحداث التوصية وسجل التدقيق',
        reauth: true, onConfirm: async (reason) => {
          const r2 = await fetch(`/api/recommendations/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': (await import('../api.js')).getCsrf() }, credentials: 'same-origin', body: JSON.stringify({ action: 'admin_close', reason }) });
          const j = await r2.json(); if (j.message) throw new Error(j.message);
          toast('تم الإغلاق الإداري وتسجيله'); win.close(); location.reload();
        } }) }, 'إغلاق إداري') : null,
      el('button', { class: 'btn sm', onclick: () => confirmSensitive({
        title: 'إضافة ملاحظة إدارية على التوصية', subtitle: 'ملاحظة داخلية موثقة لا تغير بيانات التوصية التداولية',
        reauth: false, requireReason: true, danger: false, confirmLabel: 'إضافة الملاحظة',
        onConfirm: async (reason) => {
          const r2 = await fetch(`/api/recommendations/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': (await import('../api.js')).getCsrf() }, credentials: 'same-origin', body: JSON.stringify({ action: 'admin_note', reason }) });
          const j = await r2.json(); if (j.message) throw new Error(j.message);
          toast('أُضيفت الملاحظة'); win.close();
        } }) }, 'ملاحظة إدارية')));
  openModal(body);
}

// ================= الفريق والأدوار =================
async function staff(root) {
  root.appendChild(pageHead('حسابات الموظفين', 'إنشاء، تعديل، تعطيل، إنهاء جلسات — كل موظف الحد الأدنى اللازم لعمله'));
  const openTarget = window.__ccOpenTarget; window.__ccOpenTarget = null;
  const table = dataTable({
    columns: [
      { label: 'الموظف', render: (s) => el('div', {}, el('div', { style: 'font-weight:700' }, s.name), el('div', { class: 'muted dir-ltr' }, s.email)) },
      { label: 'الأدوار', render: (s) => el('div', { class: 'stat-row' }, s.roles.map(r => el('span', { class: 'bdg b-blue' }, r))) },
      { label: 'الحالة', render: (s) => badge(s.status) },
      { label: 'MFA', render: (s) => s.mfaEnabled ? el('span', { class: 'bdg b-green' }, 'مفعّل') : el('span', { class: 'bdg b-red' }, 'غير مفعّل!') },
      { label: 'جلسات نشطة', key: 'activeSessions', cls: 'num' },
      { label: 'آخر دخول', render: (s) => el('span', { class: 'muted' }, fmtDate(s.lastLoginAt)) },
    ],
    fetcher: (p) => get(`/api/staff?page=${p.page}&pageSize=${p.pageSize}`),
    onRowClick: (s) => openStaff(s.id),
  });
  root.appendChild(table);
  if (openTarget?.type === 'staff') openStaff(openTarget.id);
}

async function openStaff(id) {
  const d = await get(`/api/staff/${id}`);
  const s = d.staff;
  const body = el('div', { class: 'modal' },
    el('h2', {}, s.name, el('span', { style: 'margin-inline-start:10px' }, badge(s.status))),
    el('div', { class: 'm-sub dir-ltr' }, s.email),
    kvGrid([['الأدوار', s.roles.join('، ')], ['صلاحيات إضافية', s.extraPermissions.join('، ') || '—'], ['صلاحيات مسحوبة', s.revokedPermissions.join('، ') || '—'], ['MFA', s.mfaEnabled ? 'مفعّل' : 'غير مفعّل'], ['أُنشئ', fmtDate(s.createdAt)], ['آخر دخول', fmtDate(s.lastLoginAt)]]),
    el('div', { class: 'section-title' }, 'الجلسات النشطة'),
    el('div', {}, d.sessions.length ? d.sessions.map(x => el('div', { class: 'list-row' },
      el('div', {}, el('div', { class: 'dir-ltr', style: 'font-weight:600' }, `#${x.sid}`), el('div', { class: 'muted dir-ltr' }, `${x.ip} • ${x.ua?.slice(0, 40)}`)),
      el('div', { style: 'text-align:end' }, fmtDate(x.lastSeen), x.elevated ? el('div', null, el('span', { class: 'bdg b-gold' }, 'مرفوعة الصلاحية')) : null))) : el('div', { class: 'sr-empty' }, 'لا جلسات نشطة')),
    el('div', { class: 'section-title' }, 'آخر عملياته في التدقيق'),
    el('div', { class: 'timeline' }, d.activity.slice(0, 6).map(a => el('div', { class: 'tl-item' }, el('div', { class: 'tt' }, a.action), el('div', { class: 'td' }, fmtDate(a.at))))),
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn sm', onclick: () => editStaff(s) }, 'تعديل الأدوار والصلاحيات'),
      s.status === 'active' ? el('button', { class: 'btn danger sm', onclick: () => confirmSensitive({
        title: `تعطيل حساب الموظف — ${s.name}`, subtitle: 'تُبطل جميع جلسته فوراً ولا يستطيع الدخول',
        reauth: true, onConfirm: async (reason) => {
          const r = await fetch(`/api/staff/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': (await import('../api.js')).getCsrf() }, credentials: 'same-origin', body: JSON.stringify({ status: 'disabled', reason }) });
          const j = await r.json(); if (j.message) throw new Error(j.message);
          toast('تم التعطيل وإبطال الجلسات'); win.close(); location.reload();
        } }) }, 'تعطيل الحساب') : el('button', { class: 'btn success sm', onclick: () => confirmSensitive({
        title: `تفعيل حساب الموظف — ${s.name}`, reauth: true, danger: false, confirmLabel: 'تأكيد التفعيل',
        onConfirm: async (reason) => {
          const r = await fetch(`/api/staff/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': (await import('../api.js')).getCsrf() }, credentials: 'same-origin', body: JSON.stringify({ status: 'active', reason }) });
          const j = await r.json(); if (j.message) throw new Error(j.message);
          toast('تم التفعيل'); win.close(); location.reload();
        } }) }, 'تفعيل الحساب'),
      d.sessions.length ? el('button', { class: 'btn sm', onclick: () => confirmSensitive({
        title: 'إنهاء جميع جلسات الموظف', subtitle: 'إجباره بإعادة الدخول الكامل (MFA)', reauth: true,
        onConfirm: async (reason) => {
          const r = await fetch(`/api/staff/${id}/terminate-sessions`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': (await import('../api.js')).getCsrf() }, credentials: 'same-origin', body: JSON.stringify({ reason }) });
          const j = await r.json(); if (j.message) throw new Error(j.message);
          toast(`أُبطلت ${j.revoked} جلسة`); win.close(); location.reload();
        } }) }, 'إنهاء جلساته الآن') : null));
  const win = openModal(body);
}

async function editStaff(s) {
  const roles = await get('/api/roles');
  const roleS = el('select', { multiple: true, size: 5, style: 'height:auto' }, roles.roles.map(r => el('option', { value: r.id, selected: s.roles.includes(r.id) }, `${r.nameAr} (${r.id})`)));
  const err = el('div', { class: 'login-error hidden' });
  const w = openModal(el('div', { class: 'modal' }, el('h2', {}, `تعديل ${s.name}`), el('div', { class: 'm-sub' }, 'لا يمكن منح صلاحيات لا يمتلكها الفاعل — القاعدة مفروضة على الخادم'),
    el('label', { class: 'field' }, el('span', {}, 'الأدوار (اختيار متعدد)'), roleS), err,
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: () => confirmSensitive({
        title: 'تأكيد تعديل الأدوار', subtitle: 'السحب فوري — أي جلسة مفتوحة تعيد تقييم الصلاحيات عند الطلب القادم',
        reauth: true, onConfirm: async (reason) => {
          const r = await fetch(`/api/staff/${s.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': (await import('../api.js')).getCsrf() }, credentials: 'same-origin', body: JSON.stringify({ roles: [...roleS.selectedOptions].map(o => o.value), reason }) });
          const j = await r.json(); if (j.message) throw new Error(j.message);
          toast('تم التعديل وتسجيله'); w.close(); win.close(); location.reload();
        } }) }, 'متابعة بالتأكيد الأمني'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}

async function roles(root) {
  root.appendChild(pageHead('الأدوار والصلاحيات', 'مصفوفة الصلاحيات على مستوى الوحدة والإجراء — التعديل يتطلب إعادة تحقق ويُوثق'));
  const { permissions, roles: list } = await get('/api/roles');
  for (const r of list) {
    const card = el('div', { class: 'card', style: 'margin-bottom:14px' },
      el('h3', {}, r.nameAr, el('span', { class: 'bdg b-blue', style: 'margin-inline-start:8px' }, r.id), r.builtin ? el('span', { class: 'bdg b-gray', style: 'margin-inline-start:6px' }, 'افتراضي') : null, el('span', { class: 'cap' }, `${r.permissions.length} صلاحية • ${r.membersCount} حامل`)),
      el('div', { class: 'perm-grid' }, r.permissions.map(p => el('div', { class: 'perm-cell' }, el('span', { class: 'dir-ltr', style: 'font-family:var(--mono);font-size:11px' }, p)))));
    card.appendChild(el('div', { class: 'm-actions' },
      el('button', { class: 'btn xs', onclick: () => editRole(r, permissions) }, 'تعديل الصلاحيات')));
    root.appendChild(card);
  }
}

async function editRole(r, permissions) {
  const boxes = permissions.map(p => el('label', { class: 'perm-cell' }, Object.assign(el('input', { type: 'checkbox', value: p, checked: r.permissions.includes(p) }), {}), el('span', { class: 'dir-ltr', style: 'font-family:var(--mono);font-size:10.5px' }, p)));
  const err = el('div', { class: 'login-error hidden' });
  const w = openModal(el('div', { class: 'modal wide' }, el('h2', {}, `تعديل صلاحيات: ${r.nameAr}`),
    el('div', { class: 'perm-grid', style: 'margin:10px 0' }, boxes), err,
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: () => confirmSensitive({
        title: 'تأكيد تعديل الدور', subtitle: 'السحب فوري لحاملات الدور', reauth: true,
        onConfirm: async (reason) => {
          const sel = boxes.filter(b => b.querySelector('input').checked).map(b => b.querySelector('input').value);
          const res = await fetch(`/api/roles/${r.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': (await import('../api.js')).getCsrf() }, credentials: 'same-origin', body: JSON.stringify({ permissions: sel, reason }) });
          const j = await res.json(); if (j.message) throw new Error(j.message);
          toast('حُدث الدور وتسجيله'); w.close(); win.close(); location.reload();
        } }) }, 'متابعة بالتأكيد الأمني'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}

export const routes = { users, analysts, recommendations, staff, roles };
