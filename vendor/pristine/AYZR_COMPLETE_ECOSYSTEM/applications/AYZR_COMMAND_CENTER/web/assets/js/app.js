'use strict';
/** الهيكل الرئيسي: دخول بخطوتين، Sidebar (المجموعات A–O)، التوجيه، البحث الشامل، الإجراءات السريعة، الوضع الليلي/النهاري. */
import { get, post, setCsrf, state } from './api.js';
import { el, toast, openModal, badge, fmtDate } from './ui.js';
import * as overview from './views/overview.js';
import * as people from './views/people.js';
import * as commerce from './views/commerce.js';
import * as ops from './views/ops.js';
import * as platform from './views/platform.js';
import * as translation from './views/translation.js';
import * as growth from './views/growth.js';

const VIEWS = { ...overview.routes, ...people.routes, ...commerce.routes, ...ops.routes, ...platform.routes, ...translation.routes, ...growth.routes };

const NAV = [
  { g: 'A', title: 'القيادة العامة', items: [
    { id: 'dashboard', ico: '◈', label: 'لوحة القيادة', perm: 'overview.view' },
    { id: 'services', ico: '◉', label: 'الحالة الحية للخدمات', perm: 'overview.view' },
    { id: 'analytics', ico: '◭', label: 'التحليلات التنفيذية', perm: 'overview.view' },
    { id: 'activity', ico: '≡', label: 'آخر النشاطات', perm: 'overview.view' },
  ] },
  { g: 'B', title: 'المستخدمون والحسابات', items: [
    { id: 'users', ico: '◉', label: 'إدارة المستخدمين', perm: 'users.read' },
  ] },
  { g: 'C', title: 'الاشتراكات', items: [
    { id: 'plans', ico: '▤', label: 'إدارة الخطط', perm: 'subscriptions.view' },
    { id: 'subscriptions', ico: '↻', label: 'الاشتراكات النشطة والسجل', perm: 'subscriptions.view' },
    { id: 'renewals', ico: '⏱', label: 'التجديدات والانتهاء', perm: 'subscriptions.view' },
    { id: 'activate', ico: '✚', label: 'التفعيل اليدوي', perm: 'subscriptions.view' },
  ] },
  { g: 'D', title: 'المالية', items: [
    { id: 'finance', ico: '◼', label: 'اللوحة المالية', perm: 'financial.view' },
    { id: 'transactions', ico: '≡', label: 'مستكشف المعاملات', perm: 'financial.view' },
    { id: 'verify', ico: '✓', label: 'قائمة التحقق من الدفع', perm: 'financial.view' },
    { id: 'providers', ico: '⇄', label: 'مزودو الدفع', perm: 'financial.view' },
    { id: 'reports', ico: '▲', label: 'التقارير المالية', perm: 'reports.view' },
    { id: 'ledger', ico: '⛓', label: 'السجل المالي الثابت', perm: 'ledger.view' },
  ] },
  { g: 'E', title: 'الدعم', items: [
    { id: 'support', ico: '◈', label: 'لوحة الدعم', perm: 'tickets.view' },
    { id: 'tickets', ico: '✉', label: 'التذاكر والمحادثات', perm: 'tickets.view' },
    { id: 'templates', ico: '▤', label: 'قوالب الردود', perm: 'tickets.view' },
    { id: 'performance', ico: '▲', label: 'أداء الدعم', perm: 'tickets.view' },
  ] },
  { g: 'F', title: 'المحللون', items: [
    { id: 'analysts', ico: '◉', label: 'حسابات المحللين', perm: 'analysts.read' },
  ] },
  { g: 'G', title: 'التوصيات', items: [
    { id: 'recommendations', ico: '◆', label: 'جميع التوصيات', perm: 'recommendations.read' },
  ] },
  { g: 'H', title: 'MCP و الذكاء', items: [
    { id: 'mcp', ico: '⌘', label: 'نظرة MCP العامة', perm: 'mcp.read' },
    { id: 'mcp-clients', ico: '⇉', label: 'العملاء المتصلون', perm: 'mcp.read' },
    { id: 'mcp-tokens', ico: '🔑', label: 'إدارة التوكنات', perm: 'mcp.read' },
    { id: 'mcp-logs', ico: '≡', label: 'سجلات الاتصال', perm: 'mcp.read' },
  ] },
  { g: 'I', title: 'بيانات السوق', items: [
    { id: 'market', ico: '◉', label: 'حالة بيانات الذهب', perm: 'market.read' },
  ] },
  { g: 'J', title: 'الإشعارات', items: [
    { id: 'notify', ico: '➤', label: 'إرسال الإشعارات', perm: 'notifications.send' },
    { id: 'ntemplates', ico: '▤', label: 'قوالب الإشعارات', perm: 'notifications.send' },
    { id: 'campaigns', ico: '≡', label: 'الحملات وسجل التسليم', perm: 'notifications.send' },
  ] },
  { g: 'J2', title: 'التوطين والترجمة', items: [
    { id: 'translation', ico: '🌐', label: 'مركز الترجمة والتوطين', perm: 'settings.read' },
    { id: 'growth', ico: '📈', label: 'الضيوف والمحتوى وAI', perm: 'settings.read' },
  ] },
  { g: 'K', title: 'الموقع والمحتوى', items: [
    { id: 'content', ico: '✎', label: 'إدارة المحتوى (CMS)', perm: 'content.read' },
  ] },
  { g: 'L', title: 'التطبيقات', items: [
    { id: 'apps', ico: '▣', label: 'المنتجات والإصدارات', perm: 'apps.read' },
    { id: 'flags', ico: '⚑', label: 'Feature Flags', perm: 'apps.read' },
  ] },
  { g: 'M', title: 'الفريق والصلاحيات', items: [
    { id: 'staff', ico: '◉', label: 'حسابات الموظفين', perm: 'staff.read' },
    { id: 'roles', ico: '⛨', label: 'الأدوار والصلاحيات', perm: 'staff.read' },
  ] },
  { g: 'N', title: 'الأمان والتدقيق', items: [
    { id: 'security', ico: '⛨', label: 'مركز الأمان', perm: 'security.read' },
    { id: 'logins', ico: '≡', label: 'سجل الدخول', perm: 'security.read' },
    { id: 'audit', ico: '⛓', label: 'سجل التدقيق', perm: 'audit.view' },
  ] },
  { g: 'O', title: 'إعدادات المنظومة', items: [
    { id: 'settings', ico: '⚙', label: 'الإعدادات العامة', perm: 'settings.read' },
    { id: 'operations', ico: '⏻', label: 'التشغيل والنسخ والصيانة', perm: 'ops.read' },
  ] },
];

// ---------- الدخول ----------
const $ = (id) => document.getElementById(id);
let pendingMfaTicket = null;

async function tryLogin() {
  const err = $('login-error'); err.classList.add('hidden');
  try {
    const r = await post('/api/auth/login', { email: $('login-email').value.trim(), password: $('login-password').value });
    pendingMfaTicket = r.mfaTicket;
    $('login-step1').classList.add('hidden');
    $('login-step2').classList.remove('hidden');
    $('login-mfa').focus();
    // مساعد التطوير فقط (يُعرض عند DEV_TOTP_HELPER=true على الخادم)
    try {
      const dev = await fetch(`/api/auth/dev-totp?email=${encodeURIComponent($('login-email').value.trim())}`).then(x => x.json());
      if (dev && dev.code) { $('dev-totp').classList.remove('hidden'); $('dev-totp').innerHTML = `مطور فقط — رمز TOTP الحالي: <b>${dev.code}</b> (${dev.warning})`; }
    } catch { }
  } catch (e) {
    err.textContent = { invalid_credentials: 'بيانات الدخول غير صحيحة', login_locked: 'تم إيقاف المحاولات مؤقتاً بسبب محاولات فاشلة متكررة', rate_limited: 'محاولات كثيرة — انتظر قليلاً' }[e.message] || 'تعذر الدخول: ' + e.message;
    err.classList.remove('hidden');
  }
}

async function verifyMfa() {
  const err = $('login-error'); err.classList.add('hidden');
  try {
    const r = await post('/api/auth/mfa', { mfaTicket: pendingMfaTicket, code: $('login-mfa').value.trim() });
    setCsrf(r.csrf); state.me = r.account; state.serverInfo = r.serverInfo;
    localStorage.setItem('ayzr_theme', localStorage.getItem('ayzr_theme') || 'dark');
    enterShell();
  } catch (e) {
    err.textContent = { invalid_mfa_code: 'رمز التحقق غير صحيح', invalid_mfa_ticket: 'انتهت صلاحية الجلسة المؤقتة — أعد الخطوة الأولى' }[e.message] || 'فشل التحقق: ' + e.message;
    err.classList.remove('hidden');
  }
}

function showLogin() {
  $('shell').classList.add('hidden');
  $('login-screen').classList.remove('hidden');
  $('login-step1').classList.remove('hidden');
  $('login-step2').classList.add('hidden');
  $('login-email').value = ''; $('login-password').value = ''; $('login-mfa').value = '';
}

// ---------- الهيكل ----------
function buildSidebar() {
  const can = (perm) => !perm || state.me.permissions.includes('*') || state.me.permissions.includes(perm);
  const root = $('nav-groups');
  root.innerHTML = '';
  root.appendChild(el('div', { class: 'nav-brand' },
    el('div', { class: 'brand-mark' }, 'A'),
    el('div', { class: 'brand-text' }, el('div', { class: 't1' }, 'AYZR CC'), el('div', { class: 't2' }, state.serverInfo?.adminDomain || 'admin.ayzr.com'))));
  for (const g of NAV) {
    const items = g.items.filter(i => can(i.perm));
    if (!items.length) continue;
    const grp = el('div', {}, el('div', { class: 'nav-group-title' }, el('span', { class: 'dot' }), el('span', {}, `${g.g} — ${g.title}`)));
    for (const it of items) {
      grp.appendChild(el('div', { class: `nav-item ${location.hash === `#/${it.id}` ? 'active' : ''}`, 'data-route': it.id, onclick: () => { location.hash = `#/${it.id}`; if (window.innerWidth < 820) document.querySelector('.shell').classList.remove('nav-open'); } },
        el('span', { class: 'ico' }, it.ico), el('span', {}, it.label)));
    }
    root.appendChild(grp);
  }
}

function highlightNav() {
  const route = (location.hash || '#/dashboard').slice(2);
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.route === route));
}

async function render() {
  const route = (location.hash || '#/dashboard').slice(2).split('?')[0];
  const content = $('content');
  highlightNav();
  const view = VIEWS[route];
  content.innerHTML = '';
  if (!view) {
    content.appendChild(el('div', { class: 'card', style: 'text-align:center;padding:40px' }, el('h2', {}, 'الصفحة غير موجودة'), el('p', { class: 'page-sub' }, `المسار «${route}» غير معروف — استخدم القائمة الجانبية`)));
    return;
  }
  try { await view(content, route); }
  catch (e) {
    content.appendChild(el('div', { class: 'card' }, el('h3', { style: 'color:var(--red)' }, 'تعذر عرض الشاشة'), el('div', { class: 'page-sub' }, String(e.message))));
  }
}

async function enterShell() {
  $('login-screen').classList.add('hidden');
  $('shell').classList.remove('hidden');
  const isOwner = state.me.isOwner;
  $('user-chip').innerHTML = '';
  $('user-chip').append(
    el('div', { class: 'avatar' }, state.me.name.trim()[0] || 'A'),
    el('div', {}, el('div', { class: 'un' }, state.me.name), el('div', { class: 'urole' }, isOwner ? 'OWNER — صلاحيات كاملة' : (state.me.roles.join('، ') || 'موظف'))));
  buildSidebar();
  if (!location.hash || location.hash === '#/') location.hash = '#/dashboard';
  await render();
  refreshInboxBadge();
}

// ---------- البحث الشامل ----------
let searchTimer = null;
async function runSearch(term) {
  const box = $('search-results');
  if (term.trim().length < 2) { box.innerHTML = '<div class="sr-empty">اكتب حرفين على الأقل — المستخدمون، التذاكر، المعاملات، التوصيات، التوكنات، سجل التدقيق</div>'; return; }
  const r = await get(`/api/search?q=${encodeURIComponent(term.trim())}`);
  box.innerHTML = '';
  if (!r.groups.length) { box.appendChild(el('div', { class: 'sr-empty' }, 'لا نتائج (النتائج محكومة بصلاحياتك)')); return; }
  const routeFor = { users: 'users', staff: 'staff', analysts: 'analysts', tickets: 'tickets', subscriptions: 'subscriptions', transactions: 'transactions', recommendations: 'recommendations', tokens: 'mcp-tokens', audit: 'audit' };
  for (const g of r.groups) {
    box.appendChild(el('div', { class: 'sr-group' }, `${g.type} (${g.count})`));
    for (const it of g.items) {
      box.appendChild(el('div', { class: 'sr-item', onclick: () => {
        window.__ccOpenTarget = { type: g.type, id: it.id };
        closeSearch();
        location.hash = `#/${routeFor[g.type] || 'dashboard'}`;
        if ((location.hash || '').slice(2) === routeFor[g.type]) render();
      } },
        el('div', {}, el('div', { class: 't' }, it.title || it.id), el('div', { class: 's' }, it.sub || '')),
        badge(g.type === 'users' ? it.tier : g.type === 'transactions' ? it.id.split(' ')[0] : null)));
    }
  }
}
function openSearch() { $('search-overlay').classList.remove('hidden'); $('search-input').value = ''; $('search-input').focus(); runSearch(''); }
function closeSearch() { $('search-overlay').classList.add('hidden'); }

// ---------- الإجراءات السريعة ----------
async function openQuickActions() {
  const r = await get('/api/overview/quick-actions');
  const body = el('div', { class: 'modal' }, el('h2', {}, '⚡ الإجراءات السريعة للمالك'), el('div', { class: 'm-sub' }, 'وصول سريع دون اختصار خطوات التأكيد — العمليات الحساسة تطلب إعادة التحقق والسبب دائماً'));
  const grid = el('div', { class: 'perm-grid' });
  for (const a of r.actions) {
    grid.appendChild(el('div', { class: 'perm-cell', style: 'cursor:pointer', onclick: () => { win.close(); location.hash = `#/${a.target.split('/')[0] === 'subscriptions' && a.id === 'activate_sub' ? 'activate' : a.target.split('/')[0] === 'finance' && a.id === 'verify_pending' ? 'verify' : a.target.split('/')[0]}`; if ((location.hash || '').slice(2) === a.target.split('/')[0]) render(); } },
      el('span', { style: 'font-size:16px' }, { user: '◉', sub: '↻', money: '◼', ticket: '✉', shield: '⛨', plug: '⌘', pulse: '◉', chart: '▲' }[a.icon] || '•'),
      el('span', {}, a.titleAr), a.sensitive ? el('span', { class: 'bdg b-gold' }, 'حساسة') : null));
  }
  body.appendChild(grid);
  const win = openModal(body);
}

// ---------- صندوق إشعارات المالك ----------
async function refreshInboxBadge() {
  try {
    const r = await get('/api/notifications/inbox');
    $('inbox-badge').classList.toggle('hidden', !r.unread);
  } catch { }
}
async function openInbox() {
  const r = await get('/api/notifications/inbox');
  const body = el('div', { class: 'modal' }, el('h2', {}, '🔔 صندوق إشعارات المالك'), el('div', { class: 'm-sub' }, `${r.unread} غير مقروءة من ${r.items.length}`));
  for (const i of r.items) {
    body.appendChild(el('div', { class: 'list-row' },
      el('div', {}, el('div', { style: 'font-weight:700;font-size:13.5px' }, i.titleAr), el('div', { style: 'font-size:12px;color:var(--text3)' }, i.bodyAr)),
      el('div', { style: 'text-align:end' }, el('div', { style: 'font-size:11px;color:var(--text3)' }, fmtDate(i.at)), i.read ? null : el('span', { class: 'bdg b-blue' }, 'جديد'))));
  }
  body.appendChild(el('div', { class: 'm-actions' }, el('button', { class: 'btn sm', onclick: async () => { await post('/api/notifications/inbox/read'); await refreshInboxBadge(); win.close(); toast('تم تعليم الإشعارات كمقروءة'); } }, 'تعليم الكل كمقروء')));
  const win = openModal(body);
}

// ---------- الأحداث العامة ----------
function wire() {
  $('login-next').addEventListener('click', tryLogin);
  $('login-verify').addEventListener('click', verifyMfa);
  $('login-back').addEventListener('click', () => { $('login-step2').classList.add('hidden'); $('login-step1').classList.remove('hidden'); });
  $('login-password').addEventListener('keydown', (e) => e.key === 'Enter' && tryLogin());
  $('login-mfa').addEventListener('keydown', (e) => e.key === 'Enter' && verifyMfa());
  $('theme-toggle').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('ayzr_theme', next);
    render();
  });
  $('nav-toggle').addEventListener('click', () => document.querySelector('.shell').classList.toggle('collapsed'));
  $('quick-search').addEventListener('click', openSearch);
  $('search-input').addEventListener('input', (e) => { clearTimeout(searchTimer); searchTimer = setTimeout(() => runSearch(e.target.value), 280); });
  $('search-overlay').addEventListener('mousedown', (e) => { if (e.target === $('search-overlay')) closeSearch(); });
  $('quick-actions').addEventListener('click', openQuickActions);
  $('inbox-btn').addEventListener('click', openInbox);
  $('logout-btn').addEventListener('click', async () => { try { await post('/api/auth/logout'); } catch { } state.me = null; showLogin(); });
  window.addEventListener('cc:logout', (e) => { state.me = null; showLogin(); toast(e.detail || 'انتهت الجلسة', 'warn'); });
  window.addEventListener('hashchange', render);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
    if (e.key === 'Escape') { closeSearch(); }
  });
  document.documentElement.setAttribute('data-theme', localStorage.getItem('ayzr_theme') || 'dark');
}

async function boot() {
  wire();
  try {
    const me = await get('/api/auth/me');
    setCsrf(me.csrf); state.me = me.account; state.serverInfo = me.serverInfo;
    enterShell();
  } catch { showLogin(); }
}
boot();
