'use strict';
/** مكتبة واجهة: عناصر، جداول بترقيم من الخادم، نوافذ، تأكيد عمليات حساسة (سبب + إعادة تحقق)، تنبيهات، تبويبات، تنسيقات. */

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined) node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.appendChild(typeof c === 'object' && c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

export const fmtDate = (iso) => iso ? new Date(iso).toLocaleString('ar', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
export const fmtDateOnly = (iso) => iso ? new Date(iso).toLocaleDateString('ar', { dateStyle: 'medium' }) : '—';
export const fmtNum = (n) => Number(n ?? 0).toLocaleString('ar', { maximumFractionDigits: 8 });
export const money = (amount, currency) => `${Number(amount).toLocaleString('ar', { maximumFractionDigits: 8 })} ${currency}`;
export const shortHash = (s, n = 10) => s ? `${String(s).slice(0, n)}…` : '—';

export const BADGES = {
  active: ['b-green', 'نشط'], active_users: ['b-green', 'نشط'],
  suspended: ['b-orange', 'موقوف'], banned: ['b-red', 'محظور'], inactive: ['b-gray', 'غير نشط'],
  free: ['b-gray', 'FREE'], pro: ['b-blue', 'PRO'], vip: ['b-gold', 'VIP GOLD'],
  completed: ['b-green', 'مكتملة'], pending: ['b-gold', 'معلقة'], failed: ['b-red', 'فاشلة'], rejected: ['b-red', 'مرفوضة'],
  payment: ['b-blue', 'دفع'], recharge: ['b-purple', 'تعبئة'],
  paid: ['b-blue', 'مدفوع'], manual: ['b-purple', 'يدوي'], comp: ['b-gold', 'تعويض'],
  new: ['b-blue', 'جديدة'], open: ['b-orange', 'مفتوحة'], waiting_staff: ['b-orange', 'بانتظار الفريق'], waiting_user: ['b-purple', 'بانتظار المستخدم'], closed: ['b-green', 'مغلقة'],
  high: ['b-red', 'عالية'], normal: ['b-blue', 'عادية'], low: ['b-gray', 'منخفضة'], highest: ['b-gold', 'قصوى'],
  published: ['b-green', 'منشور'], draft: ['b-gray', 'مسودة'], hidden: ['b-orange', 'مخفي'], unlisted: ['b-orange', 'غير مدرج'],
  connected: ['b-green', 'متصل'], revoked: ['b-red', 'مبطل'], operational: ['b-green', 'يعمل'], degraded: ['b-gold', 'متدهور'], critical: ['b-red', 'حرج'], error: ['b-red', 'خطأ'], warning: ['b-gold', 'تحذير'], info: ['b-gray', 'معلومة'],
  success: ['b-green', 'نجاح'], denied: ['b-red', 'مرفوض'], locked: ['b-orange', 'مقفل'], failed_op: ['b-red', 'فشل'],
  delivered: ['b-green', 'مُسلّم'], sent: ['b-green', 'أُرسلت'], read: ['b-gray', 'مقروء'], expired: ['b-gray', 'منتهي'], cancelled: ['b-orange', 'ملغى'],
  live: ['b-green', 'مباشر'], disabled: ['b-gray', 'معطل'], enabled: ['b-green', 'مفعّل'], ok: ['b-green', 'سليم'], partial: ['b-gold', 'جزئي'],
  archived: ['b-gray', 'مؤرشف'], achieved_tp1: ['b-green', 'TP1'], achieved_tp2: ['b-green', 'TP2'], achieved_tp3: ['b-green', 'TP3'],
  stopped_out: ['b-red', 'وقف خسارة'], manual_close_profit: ['b-green', 'إغلاق بربح'], manual_close_breakeven: ['b-gray', 'تعادل'],
  BUY: ['b-green', 'شراء'], SELL: ['b-red', 'بيع'], vip: ['b-gold', 'VIP'], pro: ['b-blue', 'PRO'], all: ['b-gray', 'الجميع'],
};
export function badge(value, custom) {
  if (!value) return el('span', { class: 'bdg b-gray' }, '—');
  const [cls, label] = BADGES[value] || custom || ['b-gray', value];
  return el('span', { class: `bdg ${cls}` }, label);
}

export function toast(msg, kind = 'ok') {
  const root = document.getElementById('toast-root');
  const t = el('div', { class: `toast ${kind}` }, msg);
  root.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 4200);
}

export function openModal(content, { wide = false, onClose } = {}) {
  const root = document.getElementById('modal-root');
  const ov = el('div', { class: 'overlay' });
  const m = el('div', { class: `modal glass ${wide ? 'wide' : ''}` });
  m.appendChild(content);
  ov.appendChild(m);
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  root.appendChild(ov);
  function close() { ov.remove(); if (onClose) onClose(); }
  return { close, node: m };
}

/** جدول بترقيم من الخادم: fetcher(params) → {items, total, page, totalPages}; العمود action يعالج النقر. */
export function dataTable({ columns, fetcher, pageSize = 15, onRowClick, filters = () => ({}), emptyText = 'لا بيانات', pageSizeOptions = [10, 15, 25, 50] }) {
  let page = 1, size = pageSize, data = { items: [], total: 0, totalPages: 1 };
  const wrap = el('div', { class: 'tbl-wrap' });
  const tbl = el('table', { class: 'tbl' });
  const thead = el('thead', {}, el('tr', {}, columns.map(c => el('th', {}, c.label))));
  const tbody = el('tbody');
  const pager = el('div', { class: 'pager' });
  wrap.append(tbl); tbl.append(thead, tbody); wrap.appendChild(pager);

  async function load() {
    tbody.innerHTML = '<tr><td colspan="100" style="color:var(--text3);padding:18px;text-align:center">جارٍ التحميل…</td></tr>';
    try {
      data = await fetcher({ page, pageSize: size, ...filters() });
    } catch (e) { tbody.innerHTML = `<tr><td colspan="100" style="color:var(--red);padding:18px">خطأ تحميل: ${e.message}</td></tr>`; return; }
    tbody.innerHTML = '';
    if (!data.items?.length) { tbody.innerHTML = `<tr><td colspan="100" style="color:var(--text3);padding:22px;text-align:center">${emptyText}</td></tr>`; }
    for (const row of data.items) {
      const tr = el('tr', {}, columns.map(c => el('td', { class: c.cls || '' }, c.render ? c.render(row) : row[c.key])));
      if (onRowClick) tr.addEventListener('click', () => onRowClick(row));
      tbody.appendChild(tr);
    }
    pager.innerHTML = '';
    pager.append(
      el('span', { class: 'info' }, `الإجمالي ${fmtNum(data.total)} • صفحة ${data.page}/${data.totalPages}`),
      el('button', { class: 'btn xs', onclick: () => { if (page > 1) { page--; load(); } }, disabled: page <= 1 }, '‹ السابق'),
      el('button', { class: 'btn xs', onclick: () => { if (page < data.totalPages) { page++; load(); } }, disabled: page >= data.totalPages }, 'التالي ›'),
      el('select', { style: 'width:auto;padding:5px 10px;font-size:12px', onchange: (e) => { size = +e.target.value; page = 1; load(); } }, pageSizeOptions.map(s => el('option', { value: s, selected: s === size }, `${s} صف`))),
    );
  }
  load();
  wrap.refresh = load;
  return wrap;
}

/** نافذة تأكيد عملية حساسة: سبب إلزامي (+ إعادة تحقق اختيارية عبر reauth). */
export function confirmSensitive({ title, subtitle, impact, requireReason = true, reauth, onConfirm, confirmLabel = 'تأكيد التنفيذ', danger = true }) {
  const reasonInput = el('textarea', { rows: 2, placeholder: 'سبب العملية (إلزامي — يُسجل في سجل التدقيق مع القيم قبل/بعد)' });
  const errBox = el('div', { class: 'login-error hidden' });
  let pwInput, codeInput;
  const body = el('div', {},
    el('h2', {}, title),
    el('div', { class: 'm-sub' }, subtitle || ''),
    impact ? el('div', { class: 'confirm-reason', style: 'border-color:rgba(248,113,113,.4);background:rgba(248,113,113,.06)' }, el('label', { style: 'color:var(--red)' }, 'تأثير العملية'), el('div', { style: 'font-size:13px;color:var(--text2)' }, impact)) : null,
    reauth ? el('div', { class: 'reauth-box' }, el('div', { class: 'rt' }, '🔐 إعادة تحقق أمني مطلوبة لهذه العملية'),
      el('label', { class: 'field' }, el('span', {}, 'كلمة المرور'), pwInput = el('input', { type: 'password', autocomplete: 'current-password' })),
      el('label', { class: 'field' }, el('span', {}, 'رمز التحقق (TOTP)'), codeInput = el('input', { class: 'mfa-input', inputmode: 'numeric', maxlength: 6, style: 'font-size:18px' })),
    ) : null,
    requireReason ? el('div', { class: 'confirm-reason' }, el('label', {}, 'سبب العملية'), reasonInput) : null,
    errBox,
    el('div', { class: 'm-actions' },
      el('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onclick: submit }, confirmLabel),
      el('button', { class: 'btn ghost', onclick: () => win.close() }, 'إلغاء'),
    ),
  );
  const win = openModal(body);

  async function submit() {
    errBox.classList.add('hidden');
    if (requireReason && reasonInput.value.trim().length < 10) {
      errBox.textContent = 'السبب إلزامي — اكتب 10 أحرف على الأقل لتوثيق العملية في سجل التدقيق';
      errBox.classList.remove('hidden'); return;
    }
    try {
      if (reauth) {
        await fetch('/api/auth/elevate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': getCsrf() }, credentials: 'same-origin', body: JSON.stringify({ password: pwInput.value, code: codeInput.value }) })
          .then(async r => { if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.message === 'invalid_mfa_code' ? 'رمز التحقق غير صحيح' : d.message === 'invalid_credentials' ? 'كلمة المرور غير صحيحة' : 'فشل إعادة التحقق'); } });
      }
      await onConfirm(reasonInput.value.trim());
      win.close();
    } catch (e) {
      errBox.textContent = e.message === 'reason_required' ? 'السبب إلزامي (10 أحرف على الأقل)' : e.message === 'csrf_required' ? 'انتهت صلاحية الجلسة — أعد المحاولة' : e.message;
      errBox.classList.remove('hidden');
    }
  }
}

import { getCsrf } from './api.js';

export function tabs(items, onChange, activeFirst = true) {
  const bar = el('div', { class: 'tabs' });
  let active = null;
  items.forEach((it, i) => {
    const t = el('div', { class: `tab ${activeFirst && i === 0 ? 'active' : ''}`, onclick: () => {
      bar.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
      t.classList.add('active'); active = it.id; onChange(it.id);
    } }, it.label);
    bar.appendChild(t);
  });
  bar.getActive = () => active || items[0]?.id;
  return bar;
}

export function kvGrid(pairs) {
  return el('div', { class: 'kv' }, pairs.map(([k, v]) => [el('span', { class: 'k' }, k), el('span', { class: 'v' }, v === null || v === undefined || v === '' ? '—' : v)]).flat());
}

export function switchEl(checked, onChange) {
  const s = el('div', { class: `switch ${checked ? 'on' : ''}`, onclick: () => { s.classList.toggle('on'); onChange(s.classList.contains('on')); } });
  return s;
}

export const STATUS_LABELS = {
  users: { active: 'نشط', suspended: 'موقوف', banned: 'محظور', inactive: 'غير نشط' },
};
