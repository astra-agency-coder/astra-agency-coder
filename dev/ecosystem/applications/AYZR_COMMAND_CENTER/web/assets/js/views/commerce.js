'use strict';
/** المجموعات C/D — الخطط، الاشتراكات والتفعيل اليدوي، اللوحة المالية، المعاملات، التحقق، المزودون، التقارير، السجل الثابت. */
import { get, post, patch, sensitive, downloadCsv, getCsrf } from '../api.js';
import { el, badge, fmtDate, fmtDateOnly, fmtNum, money, dataTable, confirmSensitive, openModal, kvGrid, toast } from '../ui.js';
import { lineChart, barChart } from '../charts.js';

function pageHead(title, sub) { return el('div', { class: 'page-head' }, el('div', {}, el('h1', { class: 'page-title' }, title), sub ? el('div', { class: 'page-sub' }, sub) : null)); }
const CSRF = () => getCsrf();

// ================= الخطط =================
async function plans(root) {
  root.appendChild(pageHead('إدارة الخطط', 'ثلاثة مستويات فقط: FREE / PRO / VIP GOLD — تعديل الأسعار عملية حساسة (إعادة تحقق + تدقيق + سجل قيم سابقة)'));
  const { plans: list } = await get('/api/plans');
  const grid = el('div', { class: 'grid k3' });
  for (const p of list) {
    const card = el('div', { class: `plan-card ${p.id === 'vip' ? 'vip' : ''}` },
      el('div', { class: 'pname' }, p.nameAr, ' ', badge(p.visible ? 'published' : 'hidden')),
      el('div', { class: 'price' }, p.price === 0 ? 'مجاني دائم' : `${p.price} <small>${p.currency} / ${p.durationMonths} شهر</small>`),
      el('div', { style: 'font-size:12.5px;color:var(--text2)' }, p.descriptionAr),
      el('div', { class: 'section-title' }, 'المزايا'),
      el('div', { style: 'font-size:12.5px' }, p.featuresAr.map(f => el('div', { class: 'list-row' }, el('span', {}, f)))),
      el('div', { class: 'section-title' }, 'الحدود والدعم'),
      kvGrid([['حد التوصيات اليومي', p.limits?.recommendationsPerDay ?? '—'], ['رسائل VIP', p.limits?.vipMessages ? 'نعم' : 'لا'], ['أولوية الدعم', p.supportPriority], ['اشتراكات نشطة', fmtNum(p.activeSubs)]]),
      el('div', { class: 'm-actions' }, p.id !== 'free' ? el('button', { class: 'btn sm primary', onclick: () => editPlan(p) }, 'تعديل السعر والمدة والمزايا') : el('span', { class: 'bdg b-gray' }, 'خطة مجانية ثابتة')));
    grid.appendChild(card);
  }
  root.appendChild(grid);
}

function editPlan(p) {
  const priceI = el('input', { type: 'number', step: '0.5', value: p.price });
  const durI = el('input', { type: 'number', min: 1, max: 36, value: p.durationMonths || 1 });
  const visS = el('div', { class: `switch ${p.visible ? 'on' : ''}` });
  const descI = el('input', { value: p.descriptionAr });
  const featI = el('textarea', { rows: 4 }, p.featuresAr.join('\n'));
  const err = el('div', { class: 'login-error hidden' });
  const w = openModal(el('div', { class: 'modal' },
    el('h2', {}, `تعديل خطة ${p.nameAr}`),
    el('div', { class: 'm-sub' }, 'التغيير مركزي وينعكس على التطبيقات والموقع عند اعتماد التكامل — لا يمس الاشتراكات النشطة ولا المعاملات الأصلية'),
    el('label', { class: 'field' }, el('span', {}, `السعر (${p.currency})`), priceI),
    el('label', { class: 'field' }, el('span', {}, 'المدة (شهر)'), durI),
    el('div', { class: 'list-row' }, el('span', {}, 'ظهور الخطة (إخفاء العرض)'), visS),
    el('label', { class: 'field' }, el('span', {}, 'الوصف'), descI),
    el('label', { class: 'field' }, el('span', {}, 'المزايا (كل ميزة في سطر)'), featI), err,
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: () => confirmSensitive({
        title: `تأكيد تعديل خطة ${p.nameAr}`, subtitle: 'عملية حساسة: أسعار ومدة — تُسجل قبل/بعد في سجل التدقيق مع السبب', reauth: true,
        onConfirm: async (reason) => {
          try {
            await fetch(`/api/plans/${p.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin',
              body: JSON.stringify({ price: +priceI.value, durationMonths: +durI.value, visible: visS.classList.contains('on'), descriptionAr: descI.value, featuresAr: featI.value.split('\n').map(x => x.trim()).filter(Boolean), reason }) })
              .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
            toast('حُدثت الخطة وسُجلت العملية'); w.close(); win.close(); location.reload();
          } catch (e) { err.textContent = { free_plan_must_stay_free: 'خطة FREE تبقى مجانية', price_invalid: 'سعر غير صالح' }[e.message] || e.message; err.classList.remove('hidden'); }
        } }) }, 'متابعة بالتأكيد الأمني'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}

// ================= الاشتراكات =================
async function subscriptions(root) {
  root.appendChild(pageHead('الاشتراكات — النشطة والسجل', 'تفعيل/تعليق/إلغاء تجديد/تصحيح حالة — المعاملة المالية الأصلية لا تُعدل أبداً'));
  const planS = el('select', {}, [['all', 'كل الخطط'], ['pro', 'PRO'], ['vip', 'VIP']].map(([v, l]) => el('option', { value: v }, l)));
  const stateS = el('select', {}, [['all', 'كل الحالات'], ['active', 'نشط'], ['suspended', 'موقوف'], ['expired', 'منتهي'], ['cancelled', 'ملغى']].map(([v, l]) => el('option', { value: v }, l)));
  const q = el('input', { placeholder: 'بحث: اشتراك/مستخدم/Public ID' });
  for (const s of [planS, stateS]) s.addEventListener('change', () => table.refresh());
  q.addEventListener('input', () => { clearTimeout(q._t); q._t = setTimeout(() => table.refresh(), 350); });
  root.appendChild(el('div', { class: 'filters' },
    el('label', { class: 'field' }, el('span', {}, 'الخطة'), planS),
    el('label', { class: 'field' }, el('span', {}, 'الحالة'), stateS),
    el('label', { class: 'field' }, el('span', {}, 'بحث'), q)));
  const table = dataTable({
    columns: [
      { label: 'الاشتراك', key: 'id', cls: 'num' },
      { label: 'المستخدم', render: (s) => el('div', {}, el('div', { style: 'font-weight:600' }, s.userName), el('div', { class: 'muted' }, s.userPublicId)) },
      { label: 'الخطة', render: (s) => badge(s.plan) },
      { label: 'الحالة', render: (s) => badge(s.state) },
      { label: 'النوع', render: (s) => badge(s.activationType) },
      { label: 'الانتهاء', render: (s) => el('span', { class: 'muted' }, fmtDateOnly(s.expiry)) },
      { label: 'تجديد تلقائي', render: (s) => s.autoRenew ? el('span', { class: 'bdg b-green' }, 'نعم') : el('span', { class: 'bdg b-gray' }, 'لا') },
      { label: 'بواسطة', key: 'activatedBy', render: (s) => el('span', { class: 'muted' }, s.activatedBy || '—') },
    ],
    fetcher: (p) => get(`/api/subscriptions?page=${p.page}&pageSize=${p.pageSize}&plan=${planS.value}&state=${stateS.value}&q=${encodeURIComponent(q.value)}`),
    onRowClick: (s) => subActions(s),
  });
  root.appendChild(table);
}

function subActions(s) {
  const body = el('div', { class: 'modal' },
    el('h2', {}, `الاشتراك ${s.id}`), el('div', { class: 'm-sub' }, `${s.userName} • ${s.plan} • ${s.state}`),
    kvGrid([['البداية', fmtDateOnly(s.start)], ['الانتهاء', fmtDateOnly(s.expiry)], ['التفعيل', s.activationType], ['بواسطة', s.activatedBy], ['معاملة الدفع', s.paymentTxId || '—'], ['سبب آخر تغيير', s.stateChangeReason || '—']]),
    s.state === 'active' ? el('div', { class: 'm-actions' },
      el('button', { class: 'btn danger sm', onclick: () => confirmSensitive({
        title: 'تعليق الاشتراك', subtitle: `توقف مزايا ${s.plan} للمستخدم ${s.userName}`, impact: 'الخطة تتوقف دون إلغاء السجل — يمكن الاستئناف', reauth: true,
        onConfirm: async (reason) => { await doState(s.id, 'suspend', reason); win.close(); } }) }, 'تعليق'),
      el('button', { class: 'btn sm', onclick: () => confirmSensitive({
        title: 'إلغاء التجديد التلقائي', subtitle: 'يستمر الاشتراك حتى نهاية المدة ثم ينتهي دون تجديد', reauth: true, danger: false,
        onConfirm: async (reason) => { await doState(s.id, 'cancel_renewal', reason); win.close(); } }) }, 'إلغاء التجديد')) : null,
    ['suspended', 'cancelled'].includes(s.state) ? el('div', { class: 'm-actions' },
      el('button', { class: 'btn success sm', onclick: () => confirmSensitive({
        title: 'استئناف/تفعيل الاشتراك', subtitle: 'تصحيح حالة الاشتراك إلى نشط', reauth: true, danger: false,
        onConfirm: async (reason) => { await doState(s.id, 'resume', reason); win.close(); } }) }, 'استئناف')) : null,
    el('div', { class: 'm-actions' }, el('button', { class: 'btn ghost sm', onclick: () => { win.close(); location.hash = '#/users'; window.__ccOpenTarget = { type: 'users', id: s.userId }; if (location.hash.slice(2) === 'users') window.dispatchEvent(new Event('hashchange')); } }, 'فتح ملف المستخدم')));
  const win = openModal(body);
}
function doState(id, mode, reason) {
  return fetch(`/api/subscriptions/${id}/state`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ mode, reason }) })
    .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); toast('تم التنفيذ وتسجيله في سجل التدقيق'); location.reload(); })
    .catch(e => toast({ reauth_required: 'يلزم إعادة التحقق الأمني', reason_required: 'السبب إلزامي (10 أحرف)' }[e.message] || e.message, 'err'));
}

// ================= التفعيل اليدوي =================
async function activate(root) {
  root.appendChild(pageHead('التفعيل اليدوي للاشتراكات', 'مدفوع: يتطلب معاملة مؤكدة وموثقة — يدوي/تعويض: صلاحية خاصة + إعادة تحقق + سبب إلزامي'));
  const card = el('div', { class: 'card', style: 'max-width:760px' });
  const uidI = el('input', { placeholder: 'u-1001' }), planS = el('select', {}, el('option', { value: 'pro' }, 'PRO — 19 USDT/شهر'), el('option', { value: 'vip' }, 'VIP GOLD — 49 USDT/شهر'));
  const typeS = el('select', {}, [['paid', 'مدفوع (مع معاملة مؤكدة)'], ['manual', 'يدوي'], ['comp', 'تعويض']].map(([v, l]) => el('option', { value: v }, l)));
  const txI = el('input', { placeholder: 'tx-3310', class: 'dir-ltr' }), monthsI = el('input', { type: 'number', value: 1, min: 1, max: 12 });
  const txHint = el('div', { class: 'page-sub' });
  typeS.addEventListener('change', () => { txHint.textContent = typeS.value === 'paid' ? 'أدخل معرف معاملة الدفع المؤكد (التحقق يتم على الخادم — لن يُقبل دفع غير مؤكد)' : 'التفعيل اليدوي/التعويض يتطلب صلاحية subscriptions.manual + إعادة تحقق أمنية'; });
  const err = el('div', { class: 'login-error hidden' });
  card.append(
    el('label', { class: 'field' }, el('span', {}, 'معرف المستخدم'), uidI),
    el('label', { class: 'field' }, el('span', {}, 'الخطة'), planS),
    el('label', { class: 'field' }, el('span', {}, 'نوع التفعيل'), typeS), txHint,
    el('label', { class: 'field' }, el('span', {}, 'معاملة الدفع (للنوع المدفوع)'), txI),
    el('label', { class: 'field' }, el('span', {}, 'عدد الأشهر'), monthsI), err,
    el('div', { class: 'm-actions' }, el('button', { class: 'btn primary', onclick: doActivate }, 'متابعة — ملخص وتأكيد')));
  async function doActivate() {
    err.classList.add('hidden');
    try {
      // ملخص قبل التنفيذ: جلب بيانات المستخدم والتحقق المبدئي من المعاملة
      const uid = uidI.value.trim();
      const u = await get(`/api/users/${encodeURIComponent(uid)}`);
      confirmSensitive({
        title: 'ملخص التفعيل قبل التنفيذ',
        subtitle: `المستخدم: ${u.user.name} (${u.user.publicId}) — الخطة: ${planS.value.toUpperCase()} — النوع: ${typeS.value} — المدة: ${monthsI.value} شهر`,
        impact: typeS.value === 'paid' ? 'يُربط الاشتراك بالمعاملة المؤكدة دون تعديلها' : 'تفعيل بدون معاملة — يتطلب سبباً موثقاً',
        reauth: true, confirmLabel: 'تأكيد التفعيل',
        onConfirm: async (reason) => {
          const res = await fetch('/api/subscriptions/activate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin',
            body: JSON.stringify({ userId: uid, plan: planS.value, activationType: typeS.value, paymentTxId: txI.value.trim(), months: +monthsI.value, reason }) });
          const j = await res.json();
          if (!res.ok) throw new Error({ payment_not_confirmed: 'الدفع غير مؤكد — لن يُقبل تفعيل بمعاملة غير مؤكدة', user_not_found: 'المستخدم غير موجود', transaction_not_found: 'المعاملة غير موجودة', forbidden: 'لا تملك صلاحية التفعيل لهذه الخطة' }[j.message] || j.message);
          toast(`تم التفعيل: ${j.subscription.id}`); win.close(); location.reload();
        },
      });
    } catch (e) { err.textContent = e.message === 'user_not_found' ? 'المستخدم غير موجود — تحقق من المعرف' : e.message; err.classList.remove('hidden'); }
  }
  const win = openModal(card);
}

// ================= التجديدات =================
async function renewals(root) {
  root.appendChild(pageHead('التجديدات والانتهاء القريب', 'الاشتراكات النشطة مرتبة بحسب قرب الانتهاء'));
  const { items } = await get('/api/subscriptions/renewals?days=30');
  const wrap = el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' },
    el('thead', {}, el('tr', {}, ['الاشتراك', 'المستخدم', 'الخطة', 'ينتهي في', 'الأيام المتبقية', 'تجديد تلقائي'].map(h => el('th', {}, h)))),
    el('tbody', {}, items.length ? items.map(s => {
      const days = Math.ceil((new Date(s.expiry) - Date.now()) / 86400000);
      return el('tr', {},
        el('td', { class: 'num' }, s.id), el('td', {}, s.userName), el('td', {}, badge(s.plan)),
        el('td', { class: 'muted' }, fmtDateOnly(s.expiry)),
        el('td', {}, el('span', { class: `bdg ${days < 0 ? 'b-red' : days < 7 ? 'b-gold' : 'b-gray'}` }, days < 0 ? 'منتهي' : `${days} يوم`)),
        el('td', {}, s.autoRenew ? 'نعم' : 'لا'));
    }) : el('tr', {}, el('td', { colspan: 6, class: 'muted', style: 'text-align:center;padding:20px' }, 'لا اشتراكات قريبة الانتهاء خلال 30 يوماً')))));
  root.appendChild(wrap);
}

// ================= اللوحة المالية =================
async function finance(root) {
  root.appendChild(pageHead('اللوحة المالية', 'كل الأرقام من المعاملات الفعلية — العرض لكل عملة على حدة دون أي تحويل أو خلط'));
  const o = await get('/api/finance/overview');
  const grid = el('div', { class: 'grid k4', style: 'margin-bottom:14px' });
  grid.appendChild(el('div', { class: 'kpi ' + (o.pendingVerification ? 'gold' : '') }, el('div', { class: 'v' }, fmtNum(o.pendingVerification)), el('div', { class: 'l' }, 'معاملات بانتظار التحقق'), el('div', { class: 'extra' }, o.ledgerHealth.valid ? 'سلسلة القيود سليمة ✓' : 'سلسلة القيود تالفة!')));
  for (const c of o.perCurrency) {
    grid.appendChild(el('div', { class: 'kpi' },
      el('div', { class: 'v' }, money(c.payments.completed.total, c.currency)),
      el('div', { class: 'l' }, `مدفوعات مكتملة — ${c.currency}`),
      el('div', { class: 'extra' }, `تعبئات: ${money(c.recharges.completed.total, c.currency)} • معلقة: ${money(c.recharges.pending.total, c.currency)} • فاشلة: ${c.payments.failed.count + c.recharges.failed.count}`)));
  }
  root.appendChild(grid);

  const g1 = el('div', { class: 'grid k2' });
  g1.appendChild(el('div', { class: 'card' }, el('h3', {}, 'المعاملات حسب الشبكة'), barChart(o.byNetwork.map(n => ({ label: n.network, value: n.count, color: 'var(--neon)' })), { height: 180 })));
  g1.appendChild(el('div', { class: 'card' }, el('h3', {}, 'المعاملات حسب المزود'), barChart(o.byProvider.map(n => ({ label: n.provider, value: n.count, color: 'var(--purple)' })), { height: 180 })));
  root.appendChild(g1);

  const ranges = el('div', { class: 'card', style: 'margin-top:14px' }, el('h3', {}, 'تقارير الفترات (لكل عملة)', el('span', { class: 'cap' }, 'يومي / أسبوعي / شهري — من المعاملات المكتملة')));
  const rGrid = el('div', { class: 'grid k3' });
  for (const [label, key] of [['يومي', 'daily'], ['أسبوعي', 'weekly'], ['شهري', 'monthly']]) {
    const box = el('div', { class: 'card', style: 'background:var(--bg2)' }, el('h3', { style: 'font-size:13px' }, label));
    for (const c of o.ranges[key]) box.appendChild(el('div', { class: 'list-row' }, el('span', {}, c.currency), el('span', { class: 'num', style: 'font-weight:700' }, money(c.total, c.currency) + ` (${c.count})`)));
    if (!o.ranges[key].length) box.appendChild(el('div', { class: 'muted', style: 'padding:10px;text-align:center' }, 'لا عمليات مكتملة'));
    rGrid.appendChild(box);
  }
  ranges.appendChild(rGrid);
  root.appendChild(ranges);
}

// ================= المعاملات =================
async function transactions(root) {
  root.appendChild(pageHead('مستكشف المعاملات', 'فلاتر متقدمة + ترقيم من الخادم + تصدير CSV بصلاحية مخصصة'));
  const typeS = el('select', {}, [['all', 'الكل'], ['payment', 'دفع'], ['recharge', 'تعبئة']].map(([v, l]) => el('option', { value: v }, l)));
  const curS = el('select', {}, [['all', 'كل العملات'], ['USDT', 'USDT'], ['BTC', 'BTC'], ['ETH', 'ETH']].map(([v, l]) => el('option', { value: v }, l)));
  const stS = el('select', {}, [['all', 'كل الحالات'], ['completed', 'مكتملة'], ['pending', 'معلقة'], ['failed', 'فاشلة']].map(([v, l]) => el('option', { value: v }, l)));
  const netS = el('select', {}, [['all', 'كل الشبكات'], ['TRC20', 'TRC20'], ['BEP20', 'BEP20'], ['ERC20', 'ERC20'], ['BTC', 'BTC']].map(([v, l]) => el('option', { value: v }, l)));
  const q = el('input', { placeholder: 'TXID / معرف / مستخدم' });
  const openTarget = window.__ccOpenTarget; window.__ccOpenTarget = null;
  for (const s of [typeS, curS, stS, netS]) s.addEventListener('change', () => table.refresh());
  q.addEventListener('input', () => { clearTimeout(q._t); q._t = setTimeout(() => table.refresh(), 350); });
  root.appendChild(el('div', { class: 'filters' },
    el('label', { class: 'field' }, el('span', {}, 'النوع'), typeS),
    el('label', { class: 'field' }, el('span', {}, 'العملة'), curS),
    el('label', { class: 'field' }, el('span', {}, 'الحالة'), stS),
    el('label', { class: 'field' }, el('span', {}, 'الشبكة'), netS),
    el('label', { class: 'field' }, el('span', {}, 'بحث'), q),
    el('button', { class: 'btn sm gold', onclick: () => confirmSensitive({
      title: 'تصدير تقرير معاملات CSV', subtitle: `المرشحات الحالية ستُصدَّر. التصدير يُسجل في سجل التدقيق.`, requireReason: true, reauth: false, danger: false, confirmLabel: 'تصدير',
      onConfirm: async (reason) => { await downloadCsv(`/api/finance/transactions?format=csv&type=${typeS.value}&currency=${curS.value}&status=${stS.value}`); toast('بدأ تنزيل الملف'); } }) }, '⬇ تصدير CSV')));
  const table = dataTable({
    columns: [
      { label: 'المعاملة', key: 'id', cls: 'num' },
      { label: 'المستخدم', render: (t) => el('div', {}, el('div', { style: 'font-weight:600' }, t.userName), el('div', { class: 'muted' }, t.userPublicId)) },
      { label: 'النوع', render: (t) => badge(t.type) },
      { label: 'المبلغ', render: (t) => el('span', { class: 'num', style: 'font-weight:700' }, money(t.amount, t.currency)) },
      { label: 'الشبكة', key: 'network', cls: 'muted' },
      { label: 'TXID', render: (t) => el('span', { class: 'muted dir-ltr', style: 'font-family:var(--mono);font-size:11px' }, t.txid.slice(0, 14) + '…') },
      { label: 'الحالة', render: (t) => badge(t.status) },
      { label: 'أُنشئت', render: (t) => el('span', { class: 'muted' }, fmtDate(t.createdAt)) },
    ],
    fetcher: (p) => get(`/api/finance/transactions?page=${p.page}&pageSize=${p.pageSize}&type=${typeS.value}&currency=${curS.value}&status=${stS.value}&network=${netS.value}&q=${encodeURIComponent(q.value)}`),
    onRowClick: (t) => openTx(t.id),
  });
  root.appendChild(table);
  if (openTarget?.type === 'transactions') openTx(openTarget.id);
}

async function openTx(id) {
  const d = await get(`/api/finance/transactions/${id}`);
  const t = d.transaction;
  openModal(el('div', { class: 'modal' },
    el('h2', {}, `المعاملة ${t.id}`, el('span', { style: 'margin-inline-start:10px' }, badge(t.status))),
    el('div', { class: 'm-sub' }, `${t.userName} • ${money(t.amount, t.currency)} • ${t.network}`),
    kvGrid([['TXID', el('span', { class: 'dir-ltr', style: 'font-family:var(--mono);font-size:11.5px;word-break:break-all' }, t.txid)],
      ['المحفظة', el('span', { class: 'dir-ltr', style: 'font-family:var(--mono);font-size:11px;word-break:break-all' }, t.walletAddress)],
      ['أُنشئت', fmtDate(t.createdAt)], ['أُكدت', fmtDate(t.confirmedAt)],
      ['التحقق', t.verification === 'verified' ? 'موثقة' : 'غير موثقة'],
      ['الاشتراك المرتبط', t.subscriptionId || '—']]),
    el('div', { class: 'section-title' }, 'المسار الزمني'),
    el('div', { class: 'timeline' }, t.timeline.map(ev => el('div', { class: 'tl-item' }, el('div', { class: 'tt' }, ev.text + (ev.by ? ` — ${ev.by}` : '')), el('div', { class: 'td' }, fmtDate(ev.at))))),
    el('div', { class: 'section-title' }, `قيود السجل المالي المرتبطة (${d.ledgerEntries.length})`),
    d.ledgerEntries.length ? d.ledgerEntries.map(e => el('div', { class: 'list-row' }, el('span', {}, `قيد #${e.seq} — ${e.type}`), el('span', { class: 'num' }, `${e.direction === 'in' ? '+' : '−'}${e.amount} ${e.currency}`))) : el('div', { class: 'muted', style: 'padding:8px' }, 'لا قيود (لم تُؤكد عبر التحقق بعد أو فشلت)')));
}

// ================= قائمة التحقق =================
async function verify(root) {
  root.appendChild(pageHead('قائمة التحقق من الدفع والتعبئة', 'المعاملات المعلقة فقط — التأكيد ينشئ قيداً في السجل الثابت، الرفض يوثق سببه'));
  const table = dataTable({
    columns: [
      { label: 'المعاملة', key: 'id', cls: 'num' },
      { label: 'المستخدم', key: 'userName' },
      { label: 'النوع', render: (t) => badge(t.type) },
      { label: 'المبلغ', render: (t) => el('span', { class: 'num', style: 'font-weight:700' }, money(t.amount, t.currency)) },
      { label: 'الشبكة', key: 'network' },
      { label: 'TXID', render: (t) => el('span', { class: 'muted dir-ltr', style: 'font-family:var(--mono);font-size:11px' }, t.txid.slice(0, 16) + '…') },
      { label: 'أُنشئت', render: (t) => el('span', { class: 'muted' }, fmtDate(t.createdAt)) },
      { label: 'إجراء', render: (t) => el('div', { style: 'display:flex;gap:6px' },
        el('button', { class: 'btn xs success', onclick: (e) => { e.stopPropagation(); decide(t, 'confirm'); } }, 'تأكيد'),
        el('button', { class: 'btn xs danger', onclick: (e) => { e.stopPropagation(); decide(t, 'reject'); } }, 'رفض')) },
    ],
    fetcher: (p) => get(`/api/finance/transactions?status=pending&page=${p.page}&pageSize=${p.pageSize}`),
    emptyText: 'لا معاملات معلقة — قائمة التحقق فارغة ✓',
  });
  root.appendChild(table);
}

function decide(t, decision) {
  confirmSensitive({
    title: decision === 'confirm' ? `تأكيد المعاملة ${t.id}` : `رفض المعاملة ${t.id}`,
    subtitle: `${t.userName} • ${money(t.amount, t.currency)} • شبكة ${t.network}`,
    impact: decision === 'confirm' ? 'تتحول إلى مكتملة وتُنشأ قيداً ثابتاً في السجل المالي (سلسلة hash)' : 'تتحول إلى فاشلة — يُوثق الرفض في التدقيق والمسار الزمني',
    reauth: true, danger: decision !== 'confirm', confirmLabel: decision === 'confirm' ? 'تأكيد وإنشاء القيد' : 'رفض وتوثيق',
    onConfirm: async (reason) => {
      await fetch(`/api/finance/transactions/${t.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ decision, reason }) })
        .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); toast(decision === 'confirm' ? `تم التأكيد — قيد #${j.ledgerEntry?.seq} أُنشئ في السجل الثابت` : 'تم الرفض وتوثيقه'); });
      document.querySelectorAll('.overlay').forEach(o => o.remove());
      location.reload();
    },
  });
}

// ================= مزودو الدفع =================
async function providers(root) {
  root.appendChild(pageHead('مزودو الدفع — معمارية Modular', 'قرار الإطلاق: العملات الرقمية فقط. المعمارية جاهزة لإضافة البطاقات والمحافظ دون إعادة كتابة النظام'));
  const { providers: list, architecture } = await get('/api/finance/providers');
  root.appendChild(el('div', { class: 'card', style: 'margin-bottom:14px' }, el('h3', {}, 'قرار المعمارية'),
    kvGrid([['الإطلاق الحالي', architecture.launchDecision], ['المعمارية', 'Modular — مزودون قابلون للإضافة'], ['جاهز مستقبلاً', architecture.futureReady.join(' • ')], ['سياسة الأسرار', architecture.secretPolicy]])));
  const grid = el('div', { class: 'grid k3' });
  for (const p of list) {
    const card = el('div', { class: 'card' },
      el('h3', {}, p.nameAr, el('span', { class: 'cap' }, p.kind)),
      el('div', { class: 'stat-row', style: 'margin-bottom:10px' },
        badge(p.enabled ? 'enabled' : 'disabled'), p.configured ? el('span', { class: 'bdg b-green' }, 'الإعداد مكتمل') : el('span', { class: 'bdg b-orange' }, 'غير مكتمل الإعداد'), p.defaultProvider ? el('span', { class: 'bdg b-gold' }, 'الافتراضي') : null),
      el('div', { style: 'font-size:12px;color:var(--text2)' }, `العملات: ${p.currencies.join('، ') || '—'} • الشبكات: ${p.networks.join('، ') || '—'}`),
      p.connectionTest ? el('div', { class: 'extra', style: 'font-size:11px;color:var(--text3);margin-top:6px' }, `آخر فحص: ${fmtDate(p.connectionTest.at)} — ${p.connectionTest.result}`) : null,
      el('div', { class: 'm-actions' },
        el('button', { class: `btn xs ${p.enabled ? 'danger' : 'success'}`, onclick: () => toggleProvider(p) }, p.enabled ? 'تعطيل' : 'تفعيل'),
        p.enabled && !p.defaultProvider ? el('button', { class: 'btn xs', onclick: () => toggleProvider(p, true) }, 'تعيين افتراضي') : null,
        el('button', { class: 'btn xs', onclick: () => testProvider(p) }, 'اختبار اتصال')));
    grid.appendChild(card);
  }
  root.appendChild(grid);
}

function toggleProvider(p, makeDefault) {
  confirmSensitive({
    title: `${makeDefault ? 'تعيين مزود افتراضي' : p.enabled ? 'تعطيل مزود دفع' : 'تفعيل مزود دفع'} — ${p.nameAr}`,
    subtitle: p.enabled || makeDefault ? 'تغيير يؤثر على وسائل الدفع المتاحة في التطبيقات عند اعتماد التكامل' : 'لا يُفعّل مزود غير مكتمل الإعداد — القاعدة مفروضة على الخادم',
    impact: makeDefault ? 'يصبح المزود الافتراضي للدفع الجديد' : p.enabled ? 'يتوقف قبول الدفع عبر هذا المزود' : 'يُقبل الدفع عبر هذا المزود',
    reauth: true, onConfirm: async (reason) => {
      const body = makeDefault ? { defaultProvider: true, reason } : { enabled: !p.enabled, reason };
      await fetch(`/api/finance/providers/${p.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify(body) })
        .then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); toast('تم التحديث وتسجيله'); });
      document.querySelectorAll('.overlay').forEach(o => o.remove()); location.reload();
    },
  });
}

function testProvider(p) {
  confirmSensitive({
    title: `اختبار اتصال — ${p.nameAr}`, subtitle: 'في البيئة المرجعية يُفحص اكتمال الإعداد فقط؛ اختبار الشبكة الفعلي يتطلب مفاتيح المزود في بيئة الإنتاج (Secret Manager)',
    requireReason: false, reauth: false, danger: false, confirmLabel: 'تنفيذ الفحص',
    onConfirm: async (reason) => {
      const j = await fetch(`/api/finance/providers/${p.id}/test`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ reason: reason || 'فحص دوري' }) }).then(r => r.json());
      openModal(el('div', { class: 'modal' }, el('h2', {}, 'نتيجة الفحص'), el('div', { class: 'm-sub' }, j.test.detail), el('div', { class: 'm-actions' }, el('button', { class: 'btn', onclick: () => location.reload() }, 'تحديث'))));
    },
  });
}

// ================= التقارير =================
async function reports(root) {
  root.appendChild(pageHead('التقارير المالية', 'تجميعات فعلية لكل عملة — تصدير بصلاحية financial.export'));
  const rangeS = el('select', {}, [['daily', 'يومي'], ['weekly', 'أسبوعي'], ['monthly', 'شهري']].map(([v, l]) => el('option', { value: v }, l)));
  rangeS.addEventListener('change', () => render());
  root.appendChild(el('div', { class: 'filters' }, el('label', { class: 'field' }, el('span', {}, 'الفترة'), rangeS),
    el('button', { class: 'btn sm gold', onclick: () => confirmSensitive({
      title: 'تصدير تقرير مالي CSV', subtitle: 'التصدير يُسجل في سجل التدقيق مع السبب', requireReason: true, reauth: false, danger: false, confirmLabel: 'تصدير',
      onConfirm: async (reason) => { await downloadCsv(`/api/finance/transactions?format=csv&status=completed`); toast('بدأ التنزيل'); } }) }, '⬇ تصدير CSV')));
  const r = await get(`/api/finance/reports?range=${rangeS.value}`);
  root.appendChild(el('div', { class: 'page-sub', style: 'margin-bottom:12px' }, `الفترة: ${fmtDateOnly(r.from)} → ${fmtDateOnly(r.to)} • اشتراكات جديدة: ${r.activationCount}`));
  const wrap = el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' },
    el('thead', {}, el('tr', {}, ['العملة', 'مدفوعات (عدد)', 'إجمالي المدفوعات', 'تعبئات (عدد)', 'إجمالي التعبئات', 'معلقة', 'فاشلة'].map(h => el('th', {}, h)))),
    el('tbody', {}, r.perCurrency.length ? r.perCurrency.map(c => el('tr', {},
      el('td', {}, el('span', { class: 'bdg b-blue' }, c.currency)),
      el('td', { class: 'num' }, c.paymentsCount), el('td', { class: 'num', style: 'font-weight:700' }, money(c.paymentsTotal, c.currency)),
      el('td', { class: 'num' }, c.rechargesCount), el('td', { class: 'num' }, money(c.rechargesTotal, c.currency)),
      el('td', { class: 'num' }, c.pendingCount), el('td', { class: 'num' }, c.failedCount))) : el('tr', {}, el('td', { colspan: 7, class: 'muted', style: 'text-align:center;padding:18px' }, 'لا بيانات في هذه الفترة')))));
  root.appendChild(wrap);
}

// ================= السجل الثابت =================
async function ledger(root) {
  root.appendChild(pageHead('السجل المالي الثابت (Immutable Ledger)', 'Append-Only بسلسلة SHA-256 — التصحيح بقيد منفصل فقط، لا تعديل ولا حذف من الواجهة إطلاقاً'));
  const v = await get('/api/finance/ledger/verify');
  root.appendChild(el('div', { class: 'grid k3', style: 'margin-bottom:14px' },
    el('div', { class: `kpi ${v.chain.valid ? 'g' : 'r'}` }, el('div', { class: 'v' }, v.chain.valid ? 'سلسلة سليمة ✓' : 'سلسلة تالفة!'), el('div', { class: 'l' }, `${v.chain.entries} قيداً بترتيب متسلسل`)),
    ...v.summary.currencies.map(c => el('div', { class: 'kpi gold' }, el('div', { class: 'v' }, money(c.net, c.currency)), el('div', { class: 'l' }, `صافي ${c.currency} — ${c.entries} قيداً`), el('div', { class: 'extra' }, `دخل ${c.inflow} • خروج ${c.outflow}`)))));
  root.appendChild(el('div', { class: 'card', style: 'margin-bottom:14px' }, el('h3', {}, 'قاعدة التصحيح'),
    el('div', { style: 'font-size:13px;color:var(--text2)' }, v.rule), el('div', { class: 'm-actions' },
      el('button', { class: 'btn sm primary', onclick: () => newAdjustment() }, 'إنشاء قيد تصحيح منفصل'))));
  const curS = el('select', {}, [['', 'كل العملات'], ['USDT', 'USDT'], ['BTC', 'BTC'], ['ETH', 'ETH']].map(([v2, l]) => el('option', { value: v2 }, l)));
  curS.addEventListener('change', () => table.refresh());
  root.appendChild(el('div', { class: 'filters' }, el('label', { class: 'field' }, el('span', {}, 'العملة'), curS)));
  const table = dataTable({
    columns: [
      { label: '#', render: (e) => el('span', { class: 'num' }, e.seq) },
      { label: 'الوقت', render: (e) => el('span', { class: 'muted' }, fmtDate(e.at)) },
      { label: 'النوع', render: (e) => badge(e.type === 'payment_confirmed' ? 'payment' : e.type === 'recharge_confirmed' ? 'recharge' : 'manual', e.type === 'adjustment' ? ['b-orange', 'تصحيح'] : null) },
      { label: 'العملة', key: 'currency', render: (e) => el('span', { class: 'bdg b-blue' }, e.currency) },
      { label: 'المبلغ', render: (e) => el('span', { class: 'num', style: `font-weight:700;color:var(--${e.direction === 'in' ? 'green' : 'red'})` }, `${e.direction === 'in' ? '+' : '−'}${e.amount}`) },
      { label: 'المعاملة المرجعية', key: 'refTransactionId', render: (e) => el('span', { class: 'num muted' }, e.refTransactionId || '—') },
      { label: 'بواسطة', key: 'actorName' },
      { label: 'hash', render: (e) => el('span', { class: 'muted dir-ltr', style: 'font-family:var(--mono);font-size:10px' }, e.hash.slice(0, 12) + '…') },
    ],
    fetcher: (p) => get(`/api/finance/ledger?page=${p.page}&pageSize=${p.pageSize}&currency=${curS.value}`),
    pageSize: 20,
  });
  root.appendChild(table);
}

function newAdjustment() {
  const curS = el('select', {}, ['USDT', 'BTC', 'ETH'].map(c => el('option', { value: c }, c)));
  const dirS = el('select', {}, el('option', { value: 'in' }, 'دخل إضافي (+)'), el('option', { value: 'out' }, 'خروج تصحيحي (−)'));
  const amtI = el('input', { type: 'number', step: '0.00000001', min: 0, value: 0 });
  const refI = el('input', { placeholder: 'tx-xxxx (اختياري)', class: 'dir-ltr' });
  const err = el('div', { class: 'login-error hidden' });
  const w = openModal(el('div', { class: 'modal' },
    el('h2', {}, 'قيد تصحيح منفصل'), el('div', { class: 'm-sub' }, 'لا تعديل على القيود القائمة — هذا قيد جديد موثق يشار إلى المعاملة الأصلية إن وُجدت'),
    el('label', { class: 'field' }, el('span', {}, 'العملة'), curS),
    el('label', { class: 'field' }, el('span', {}, 'الاتجاه'), dirS),
    el('label', { class: 'field' }, el('span', {}, 'المبلغ'), amtI),
    el('label', { class: 'field' }, el('span', {}, 'المعاملة المرجعية'), refI), err,
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: () => confirmSensitive({
        title: 'تأكيد قيد التصحيح', subtitle: 'عملية حساسة عالية الخطورة — إعادة تحقق + سبب إلزامي + تدقيق', reauth: true,
        onConfirm: async (reason) => {
          try {
            const j = await fetch('/api/finance/ledger/adjustment', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin',
              body: JSON.stringify({ currency: curS.value, direction: dirS.value, amount: +amtI.value, refTransactionId: refI.value.trim() || null, reason }) }).then(r => r.json());
            if (j.message) throw new Error(j.message);
            toast(`أُنشئ القيد #${j.ledgerEntry.seq} — السلسلة ${j.chain.valid ? 'سليمة' : 'تالفة!'}`);
            w.close(); win.close(); location.reload();
          } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
        } }) }, 'متابعة بالتأكيد الأمني'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}

export const routes = { plans, subscriptions, renewals, activate, finance, transactions, verify, providers, reports, ledger };
