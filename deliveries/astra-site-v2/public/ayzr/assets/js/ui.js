/* ============================================================
   AYZR Design System — مكتبة الواجهة المشتركة
   أيقونات SVG + مكونات قابلة لإعادة الاستخدام + الهيكل العام
   ============================================================ */
window.AYZR = window.AYZR || {};

/* ---------- 1. الأيقونات (SVG) ---------- */
AYZR.icons = (() => {
  const w = (paths, vb = '0 0 24 24') =>
    `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  return {
    home: w('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/>'),
    trend: w('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    analysts: w('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c.6-3.4 2.8-5.2 5.5-5.2s4.9 1.8 5.5 5.2"/><path d="M16.5 5.6a3 3 0 0 1 0 5.2"/><path d="M18.5 15c1.6.8 2.5 2.4 2.8 4.4"/>'),
    news: w('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M7.5 9h6M7.5 12.5h9M7.5 16h5.5"/>'),
    report: w('<path d="M6 3.5h9l3.5 3.5v13.5a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20.5v-15A1.5 1.5 0 0 1 6 3.5Z"/><path d="M14.5 3.5V8H19"/><path d="M8.5 13h7M8.5 16.5h4.5"/>'),
    academy: w('<path d="m12 4 10 4.5L12 13 2 8.5 12 4Z"/><path d="M6.5 10.5v5c0 1.5 2.6 3 5.5 3s5.5-1.5 5.5-3v-5"/>'),
    community: w('<circle cx="8.5" cy="9" r="3"/><path d="M2.8 19.5c.5-3 2.5-4.7 5.7-4.7s5.2 1.7 5.7 4.7"/><circle cx="17" cy="7.5" r="2.4"/><path d="M15.5 12.4c2.9.2 4.9 1.8 5.5 4.6"/>'),
    trophy: w('<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 5H4.5c0 3 1.4 4.8 3.5 5.2M16 5h3.5c0 3-1.4 4.8-3.5 5.2"/><path d="M12 13v3.5M8.5 20h7M10 20c.3-1.7 1-2.6 2-3.5 1 .9 1.7 1.8 2 3.5"/>'),
    support: w('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M15.5 15.5 19 19"/>'),
    settings: w('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5"/>'),
    wallet: w('<path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h12.5A2.5 2.5 0 0 1 21 7.5v9A2.5 2.5 0 0 1 18.5 19H6a2.5 2.5 0 0 1-2.5-2.5v-9Z"/><path d="M15.5 12h5.5M16 12h.01"/><path d="M3.5 8h17"/>'),
    bell: w('<path d="M6 9.5a6 6 0 0 1 12 0c0 4 1.6 5.4 2.3 6.2.4.5.1 1.3-.6 1.3H4.3c-.7 0-1-.8-.6-1.3C4.4 14.9 6 13.5 6 9.5Z"/><path d="M9.8 20a2.4 2.4 0 0 0 4.4 0"/>'),
    search: w('<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4-4"/>'),
    menu: w('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    chevDown: w('<path d="m6 9.5 6 6 6-6"/>'),
    chevEnd: w('<path d="m14.5 6-6 6 6 6"/>'),   /* يسار في RTL */
    chevStart: w('<path d="m9.5 6 6 6-6 6"/>'),
    heart: w('<path d="M12 20.3C7 16.6 3.5 13.4 3.5 9.9 3.5 7.2 5.6 5.2 8.1 5.2c1.6 0 3.1.8 3.9 2.1.8-1.3 2.3-2.1 3.9-2.1 2.5 0 4.6 2 4.6 4.7 0 3.5-3.5 6.7-8.5 10.4Z"/>'),
    users: w('<circle cx="9" cy="8.5" r="3.2"/><path d="M3.2 19.8c.6-3.2 2.7-5 5.8-5s5.2 1.8 5.8 5"/><path d="M16.8 5.8a3 3 0 0 1 0 5.4M18.6 15.1c1.6.9 2.4 2.5 2.7 4.3"/>'),
    bookmark: w('<path d="M6.5 4.5h11A1.5 1.5 0 0 1 19 6v15l-7-4.2L5 21V6a1.5 1.5 0 0 1 1.5-1.5Z"/>'),
    arrowEnd: w('<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>'),
    arrowUp: w('<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>'),
    trendUp: w('<path d="M3 16.5 9.5 10l4 4L21 6.5"/><path d="M15 6.5h6v6"/>'),
    trendDown: w('<path d="M3 7.5 9.5 14l4-4 7.5 7.5"/><path d="M15 17.5h6v-6"/>'),
    crown: w('<path d="m4 18-1.5-9 5 3.5L12 6l4.5 6.5 5-3.5L20 18H4Z"/><path d="M4.5 21h15"/>'),
    headset: w('<path d="M4.5 13a7.5 7.5 0 0 1 15 0"/><rect x="3" y="13" width="4.2" height="6" rx="2"/><rect x="16.8" y="13" width="4.2" height="6" rx="2"/><path d="M19 19v1.2A2.3 2.3 0 0 1 16.7 22.5H13"/><path d="M13 22.5a1.4 1.4 0 1 0-.01-2.8 1.4 1.4 0 0 0 .01 2.8Z"/>'),
    shield: w('<path d="M12 3 5 6v5c0 4.6 3 8.4 7 10 4-1.6 7-5.4 7-10V6l-7-3Z"/><path d="m9.2 12 2 2 3.6-3.8"/>'),
    diamond: w('<path d="M7 4h10l4 5-9 11L3 9l4-5Z"/><path d="M3 9h18M9.5 4 7.5 9l4.5 11M14.5 4l2 5-4.5 11"/>'),
    spark: w('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="M18.5 16.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1Z"/>'),
    zap: w('<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12l1-8Z"/>'),
    vip: w('<path d="M5 17 3 7l5.5 4L12 5l3.5 6L21 7l-2 10H5Z"/><path d="M5 17h14"/>'),
    check: w('<path d="m4.5 12.5 5 5L19.5 7"/>'),
    x: w('<path d="M6 6l12 12M18 6 6 18"/>'),
    clock: w('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.2 2"/>'),
    calendar: w('<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3.5v3.5M15.5 3.5v3.5"/>'),
    target: w('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'),
    mail: w('<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7.5 7.5 5.5 7.5-5.5"/>'),
    lock: w('<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'),
    globe: w('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.3 3.9 5.1 3.9 8.5s-1.3 6.2-3.9 8.5c-2.6-2.3-3.9-5.1-3.9-8.5s1.3-6.2 3.9-8.5Z"/>'),
    sun: w('<circle cx="12" cy="12" r="4.2"/><path d="M12 3v2M12 19v2M21 12h-2M5 12H3M18.4 5.6 17 7M7 17l-1.4 1.4M18.4 18.4 17 17M7 7 5.6 5.6"/>'),
    moon: w('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>'),
    monitor: w('<rect x="3.5" y="4.5" width="17" height="12" rx="2"/><path d="M9.5 20.5h5M12 16.5v4"/>'),
    logout: w('<path d="M9 21H5.5A1.5 1.5 0 0 1 4 19.5v-15A1.5 1.5 0 0 1 5.5 3H9"/><path d="m15 16.5 4.5-4.5L15 7.5"/><path d="M19.5 12H9"/>'),
    edit: w('<path d="M4.5 19.5h4L20 8a2.1 2.1 0 0 0-3-3L5.5 16.5v3Z"/><path d="m14.5 6.5 3 3"/>'),
    trash: w('<path d="M4.5 6.5h15M9.5 6V4.5A1.5 1.5 0 0 1 11 3h2a1.5 1.5 0 0 1 1.5 1.5V6M6.5 6.5 7.5 20a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13.5"/><path d="M10 10.5v6M14 10.5v6"/>'),
    filter: w('<path d="M4 6h16M7 12h10M10 18h4"/>'),
    plus: w('<path d="M12 5v14M5 12h14"/>'),
    send: w('<path d="M21 3 3.8 10.2c-.8.3-.8 1.4 0 1.7L10 14l2.1 6.2c.3.8 1.4.8 1.7 0L21 3Z"/><path d="M10 14 21 3"/>'),
    paperclip: w('<path d="m20 11.5-7.6 7.6a5 5 0 0 1-7-7L13 4.5a3.3 3.3 0 0 1 4.7 4.7l-7.6 7.6a1.7 1.7 0 0 1-2.4-2.4l7-7"/>'),
    gift: w('<rect x="4" y="9" width="16" height="4" rx="1"/><path d="M5.5 13v6.5A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V13"/><path d="M12 9v12M12 9c-2-.2-4.5-1-4.5-3A1.9 1.9 0 0 1 9.4 4C11.3 4 12 6 12 9Zm0 0c2-.2 4.5-1 4.5-3A1.9 1.9 0 0 0 14.6 4C12.7 4 12 6 12 9Z"/>'),
    star: w('<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.8-5.3-2.9-5.3 2.9 1.1-5.8L3.5 9.7l5.9-.8L12 3.5Z"/>'),
    user: w('<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.7-3.6 3.2-5.6 7-5.6s6.3 2 7 5.6"/>'),
    eye: w('<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>'),
    eyeOff: w('<path d="M4 4l16 16M9.9 5.9A9 9 0 0 1 12 5.8c6 0 9.5 6.2 9.5 6.2a17 17 0 0 1-3 3.9M6.3 8.1A16.6 16.6 0 0 0 2.5 12S6 18.2 12 18.2c1.2 0 2.3-.2 3.3-.6"/><path d="M9.9 9.9a2.9 2.9 0 0 0 4.1 4.1"/>'),
    msg: w('<path d="M21 12a8.5 8.5 0 0 1-8.5 8.5c-1.3 0-2.6-.3-3.7-.8L3 21l1.4-4.6A8.5 8.5 0 1 1 21 12Z"/>'),
    ticket: w('<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5v2a2.5 2.5 0 0 0 0 5v2a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5v-2a2.5 2.5 0 0 0 0-5v-2Z"/><path d="M13.5 6v12" stroke-dasharray="2.4 2.4"/>'),
    alert: w('<path d="M12 4 2.8 20h18.4L12 4Z"/><path d="M12 10.5v4M12 17.4h.01"/>'),
    info: w('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
    external: w('<path d="M9 5H5.5A1.5 1.5 0 0 0 4 6.5v12A1.5 1.5 0 0 0 5.5 20h12a1.5 1.5 0 0 0 1.5-1.5V15"/><path d="M13.5 4H20v6.5"/><path d="M20 4 11 13"/>'),
    more: w('<circle cx="12" cy="5.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="18.5" r="1" fill="currentColor"/>'),
    file: w('<path d="M6 3.5h9l3.5 3.5v13.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5Z"/><path d="M14.5 3.5V8H19"/>'),
    layers: w('<path d="m12 3.5 9 4.5-9 4.5-9-4.5 9-4.5Z"/><path d="m3 12.5 9 4.5 9-4.5M3 16.5l9 4.5 9-4.5"/>'),
    chart: w('<path d="M4.5 20V9M10.5 20V4.5M16.5 20v-8M21 20h-18"/>'),
    pie: w('<path d="M12 3.5A8.5 8.5 0 1 1 3.5 12H12V3.5Z"/><path d="M15 3.8A8.5 8.5 0 0 1 20.2 9H15V3.8Z"/>'),
    activity: w('<path d="M3 12h4l2.5-6 4 12 2.5-6h5"/>'),
    play: w('<path d="M8 5.5v13l10.5-6.5L8 5.5Z"/>'),
    devices: w('<rect x="2.5" y="5" width="13" height="9.5" rx="1.5"/><path d="M6 18.5h6"/><path d="M9.5 14.5v4"/><rect x="17" y="8.5" width="4.5" height="10" rx="1.3"/>'),
    key: w('<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M17 5l2 2M14.5 7.5l2 2"/>'),
    flag: w('<path d="M5.5 21V4"/><path d="M5.5 5c4-2 8 2 12.5 0v8c-4.5 2-8.5-2-12.5 0"/>'),
    refresh: w('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>'),
    minus: w('<path d="M6 12h12"/>'),
    scale: w('<rect x="4" y="9" width="16" height="6" rx="1.5"/><path d="M8 9V6M16 9V6M12 9V4.5"/><path d="M8 15v2M16 15v2M12 15v2.5"/>'),
  };
})();
AYZR.ico = (name, cls = '') => `<span class="ico ${cls}" style="display:inline-flex;width:1.15em;height:1.15em;line-height:0">${AYZR.icons[name] || ''}</span>`;
/* تهيئة الأيقونات بعد أي render ديناميكي */
AYZR.hydrateIcons = (root = document) => root.querySelectorAll('[data-ico]').forEach(el => { el.innerHTML = AYZR.icons[el.dataset.ico] || ''; });

/* ---------- 2. أدوات عرض صغيرة ---------- */
AYZR.ui = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const avatar = (src, name, cls = '') => {
    if (src) return `<img class="avatar ${cls}" src="${src}" alt="${esc(name)}" loading="lazy">`;
    const initials = String(name || '؟').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('');
    return `<span class="avatar ${cls}" aria-hidden="true">${esc(initials)}</span>`;
  };

  const verified = () => `<svg class="verified-badge" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.5 14.5 4h3.4l.7 3.4L21 9.9 19.8 13l1.2 3.1-2.4 2.5-.7 3.4h-3.4L12 24.5 9.5 22H6.1l-.7-3.4L3 16.1 4.2 13 3 9.9l2.4-2.5.7-3.4h3.4L12 1.5Z" transform="translate(0 -1.2) scale(1 .98)"/><path d="m8.3 12.3 2.5 2.5 4.9-5" fill="none" stroke="#0A0F1C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  const planPill = (planId) => {
    const p = AYZR.planOf(planId);
    return `<span class="plan-pill ${p.id === 'free' ? 'free' : ''} ${p.id === 'silver' ? 'silver' : ''} ${p.id === 'premium' ? 'premium' : ''} ${p.id === 'vip' ? 'vip' : ''}">${esc(p.badge)}</span>`;
  };

  const dirBadge = (dir, sm = false) => {
    const buy = dir === 'BUY';
    return `<span class="dir-badge ${buy ? 'buy' : 'sell'} ${sm ? 'sm' : ''}">${AYZR.ico(buy ? 'arrowUp' : 'trendDown')} ${buy ? 'BUY' : 'SELL'}</span>`;
  };

  const statusBadge = (status) => {
    const st = AYZR.STATUS[status] || AYZR.STATUS.active;
    return `<span class="badge ${st.badge}">${st.label}</span>`;
  };

  const toast = (title, body = '', type = 'gold') => {
    let zone = document.querySelector('.toast-zone');
    if (!zone) { zone = document.createElement('div'); zone.className = 'toast-zone'; document.body.append(zone); }
    const icon = type === 'success' ? 'check' : type === 'error' ? 'alert' : 'spark';
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.innerHTML = `<span class="t-ico">${AYZR.icons[icon]}</span><div><div class="toast-title">${esc(title)}</div>${body ? `<div class="toast-body">${esc(body)}</div>` : ''}</div>`;
    zone.append(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 3400);
  };

  const modal = {
    open(html, opts = {}) {
      let scrim = document.querySelector('.modal-scrim');
      if (!scrim) {
        scrim = document.createElement('div'); scrim.className = 'modal-scrim';
        scrim.innerHTML = '<div class="modal" role="dialog" aria-modal="true"></div>';
        document.body.append(scrim);
        scrim.addEventListener('click', (e) => { if (e.target === scrim) modal.close(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.close(); });
      }
      const box = scrim.querySelector('.modal');
      box.className = 'modal' + (opts.lg ? ' modal-lg' : '');
      box.innerHTML = html;
      scrim.classList.add('show');
      box.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => modal.close()));
      return box;
    },
    close() { document.querySelectorAll('.modal-scrim.show').forEach(s => s.classList.remove('show')); },
    head: (title, sub = '') => `<div class="modal-head"><div><div class="modal-title">${title}</div>${sub ? `<div class="text-dim text-sm mt-4">${sub}</div>` : ''}</div><button class="icon-btn" data-close aria-label="إغلاق">${AYZR.icons.x}</button></div>`,
  };

  const confirm = (title, text, onOk, okLabel = 'تأكيد', danger = false) => {
    const box = modal.open(`
      ${modal.head(title)}
      <div class="modal-body text-muted" style="line-height:1.9">${text}</div>
      <div class="modal-foot">
        <button class="btn btn-ghost" data-close>إلغاء</button>
        <button class="btn ${danger ? 'btn-red' : 'btn-gold'}" id="cf-ok">${okLabel}</button>
      </div>`);
    box.querySelector('#cf-ok').addEventListener('click', () => { modal.close(); onOk && onOk(); });
  };

  /* ---------- بطاقة التوصية ---------- */
  const counts = (s) => {
    const liked = AYZR.store.get('likes')[s.id] || false;
    const reg = AYZR.store.get('registered')[s.id] || false;
    const saved = AYZR.store.get('saved')[s.id] || false;
    return {
      likes: s.likes + (liked ? 1 : 0),
      registered: s.registered + (reg ? 1 : 0),
      liked, reg, saved,
    };
  };

  const levelCell = (label, value, cls = '') =>
    `<div class="level-cell ${cls}"><div class="lv-label">${label}</div><div class="lv-value">${AYZR.fmt.price(value)}</div></div>`;

  const signalCard = (s, opts = {}) => {
    const st = AYZR.STATUS[s.status] || AYZR.STATUS.active;
    const a = AYZR.analystOf(s.analystId);
    const c = counts(s);
    const locked = !AYZR.gate.canView(s);
    const featured = opts.featured;

    if (locked) {
      return `<article class="card signal-card" data-sid="${s.id}">
        <div class="sc-head">
          ${avatar(a.avatar, a.name)}
          <div class="sc-analyst"><div class="sc-name">${esc(a.name)} ${a.verified ? verified() : ''}</div><div class="sc-role">${esc(a.title)}</div></div>
          <div class="sc-side">${AYZR.ico('lock')}<span class="sc-time">${AYZR.fmt.ago(s.createdAt)}</span></div>
        </div>
        <div class="sc-pair-row"><span class="sc-pair">${s.pair}</span>${dirBadge(s.dir, true)}</div>
        <div class="empty-state" style="padding:26px 12px">
          <div class="es-ico">${AYZR.icons.lock}</div>
          <h4>محتوى حصري</h4>
          <p>هذه التوصية متاحة لخطط أعلى. قم بترقية اشتراكك لعرض التفاصيل الكاملة والأهداف.</p>
          <a class="btn btn-gold btn-sm" href="subscriptions.html">${AYZR.ico('crown')} ترقية الخطة</a>
        </div>
      </article>`;
    }

    const foot = `
      <div class="sc-foot">
        <button class="sc-stat like ${c.liked ? 'is-liked' : ''}" data-act="like" data-sid="${s.id}" aria-label="إعجاب">${AYZR.icons.heart}<span class="like-count">${AYZR.fmt.num(c.likes)}</span> إعجاب</button>
        <button class="sc-stat reg ${c.reg ? 'is-registered' : ''}" data-act="register" data-sid="${s.id}">${AYZR.icons.users}<span class="reg-count">${AYZR.fmt.num(c.registered)}</span> سجلوا الصفقة</button>
        <button class="sc-stat save ${c.saved ? 'is-saved' : ''}" data-act="save" data-sid="${s.id}" style="margin-inline-start:auto">${AYZR.icons.bookmark}<span class="save-txt">${c.saved ? 'محفوظة' : 'حفظ'}</span></button>
        <a class="sc-detail-link" href="signal-details.html?id=${s.id}">عرض التفاصيل ${AYZR.ico('chevEnd')}</a>
      </div>`;

    if (featured) {
      const cur = s.current ?? s.entry;
      return `<article class="card signal-card card-pad-lg fade-up" data-sid="${s.id}">
        <div class="sc-head">
          ${avatar(a.avatar, a.name, 'avatar-lg')}
          <div class="sc-analyst"><div class="sc-name text-lg">${esc(a.name)} ${a.verified ? verified() : ''}</div><div class="sc-role">${esc(a.title)}</div></div>
          <div class="sc-side">${statusBadge(s.status)}<span class="sc-time">${AYZR.fmt.ago(s.createdAt)}</span></div>
        </div>
        <div class="sc-pair-row">
          <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap"><span class="sc-pair">${s.pair}</span>${dirBadge(s.dir)}</div>
          <span class="ticker-note">${AYZR.ico('activity')} نشطة منذ ${AYZR.fmt.ago(s.createdAt).replace('منذ ', '')}</span>
        </div>
        <div class="split-2 mt-16" style="align-items:stretch">
          <div class="sc-levels" style="margin-top:0">
            ${levelCell('السعر الحالي', cur, 'cur')}
            ${levelCell('وقف الخسارة', s.sl, 'sl')}
            ${s.tps.map((tp, i) => levelCell(`الهدف ${['الأول', 'الثاني', 'الثالث'][i] || i + 1}`, tp, 'tp')).join('')}
            <div class="level-cell"><div class="lv-label">نوع الدخول</div><div class="lv-value" style="font-size:13px">${s.entryType === 'pending' ? esc(s.pendingType || 'معلق') : 'مباشر'}</div></div>
          </div>
          <div class="chart-box sc-chart" data-candles data-seed="${s.seed}" data-entry="${s.entry}" data-sl="${s.sl}" data-tp1="${s.tps[0] || ''}" data-tp2="${s.tps[1] || ''}"></div>
        </div>
        <p class="text-muted mt-16" style="font-size:13.5px;line-height:1.9">${esc(s.analysis.length > 240 ? s.analysis.slice(0, 240) + '…' : s.analysis)}</p>
        ${foot}
      </article>`;
    }

    /* بطاقة مدمجة */
    const profit = s.gain ?? AYZR.pnl.riskPct(s);
    return `<article class="card card-hover signal-mini fade-up" data-sid="${s.id}" data-href="signal-details.html?id=${s.id}">
      <div class="sm-top">
        <div class="sc-analyst" style="display:flex;align-items:center;gap:11px">
          ${avatar(a.avatar, a.name)}
          <div><div class="sm-pair">${s.pair}</div><div class="sc-role">${esc(a.name)}</div></div>
        </div>
        <div class="sc-side">${statusBadge(s.status)}<span class="sc-time">${AYZR.fmt.ago(s.createdAt)}</span></div>
      </div>
      <div class="sm-mid">
        ${dirBadge(s.dir, true)}
        <span class="sm-profit ${profit < 0 ? 'neg' : ''}">${AYZR.fmt.pct(profit)}</span>
      </div>
      <div class="sm-bottom">
        <div class="sm-chart" data-spark data-seed="${s.seed}" data-up="${profit >= 0}"></div>
        <button class="icon-btn btn-icon-sm sc-stat save ${c.saved ? 'is-saved' : ''}" data-act="save" data-sid="${s.id}" aria-label="حفظ">${AYZR.icons.bookmark}</button>
      </div>
    </article>`;
  };

  /* ---------- عنصر خبر ---------- */
  const impactCls = { high: 'impact-high', medium: 'impact-medium', low: 'impact-low' };
  const impactLabel = { high: 'تأثير عالٍ', medium: 'تأثير متوسط', low: 'تأثير منخفض' };
  const newsItem = (n, opts = {}) => {
    const saved = (AYZR.store.get('saved')[n.id] || false);
    const comment = n.comment ? AYZR.analystOf(n.comment.analystId) : null;
    return `<article class="card news-card ${opts.compact ? 'card-hover' : ''}" ${opts.compact ? `data-href="news.html#n-${n.id}"` : `id="n-${n.id}"`}>
      <img class="nc-thumb" src="${n.img}" alt="" loading="lazy" style="${opts.compact ? '' : 'width:88px;height:88px'}">
      <div style="min-width:0;flex:1">
        <div class="flex items-center gap-8" style="flex-wrap:wrap">
          <span class="impact-dot ${impactCls[n.impact]}"><i></i>${impactLabel[n.impact]}</span>
          <span class="text-dim text-xs">${AYZR.fmt.ago(n.at)}</span>
        </div>
        <h3 class="news-title ${opts.compact ? '' : 'text-lg'}" style="margin-top:8px">${esc(n.title)}</h3>
        <p class="text-muted text-sm" style="margin-top:6px;line-height:1.8">${esc(n.excerpt)}</p>
        ${comment ? `<div class="analyst-comment">
          <div class="ac-head">${avatar(comment.avatar, comment.name, 'avatar-sm')} ${esc(comment.name)} <span class="text-dim" style="font-weight:400">· ${AYZR.fmt.ago(n.comment.at)}</span></div>
          <div class="ac-body">${esc(n.comment.text)}</div>
        </div>` : ''}
        <div class="flex items-center gap-12" style="margin-top:12px">
          <button class="sc-stat save ${saved ? 'is-saved' : ''}" data-act="save" data-sid="${n.id}">${AYZR.icons.bookmark}<span class="save-txt">${saved ? 'محفوظ' : 'حفظ'}</span></button>
          <button class="sc-stat" data-act="share">${AYZR.ico('external')} مشاركة</button>
        </div>
      </div>
    </article>`;
  };

  /* صف ترتيب */
  const rankRow = (r, i, href = 'profile.html') => `
    <div class="rank-row" data-href="${href}">
      <span class="rank-num">${i + 1}</span>
      <div class="rank-name">${esc(r.name)}</div>
      <span class="rank-change">${AYZR.fmt.pct(r.gainPct ?? r.profit / 100)}</span>
      <span class="avatar-wrap">${avatar(r.avatar, r.name, 'avatar-sm')}${i === 0 ? `<span class="rank-crown">${AYZR.icons.crown}</span>` : ''}</span>
    </div>`;

  const emptyState = (icon, title, text, btnHtml = '') => `
    <div class="empty-state">
      <div class="es-ico">${AYZR.icons[icon] || ''}</div>
      <h4>${title}</h4><p>${text}</p>${btnHtml}
    </div>`;

  return { esc, avatar, verified, planPill, dirBadge, statusBadge, toast, modal, confirm, signalCard, newsItem, rankRow, emptyState, counts };
})();

/* ---------- 3. بوابة الخطط ---------- */
AYZR.gate = (() => {
  const rank = { free: 0, basic: 1, silver: 2, pro: 3, premium: 4, vip: 5 };
  return {
    plan: () => AYZR.store.get('plan') || AYZR.DATA.currentUser.plan,
    rank: (p) => rank[p] ?? 0,
    myRank: () => rank[AYZR.gate.plan()] ?? 0,
    atLeast: (p) => AYZR.gate.myRank() >= (rank[p] ?? 0),
    canView: (s) => (s.audience || []).includes(AYZR.gate.plan()),
  };
})();

/* كل التوصيات: النظامية + التي أنشأها المحلل في جلسة العرض */
AYZR.allSignals = () => [...AYZR.DATA.signals, ...(AYZR.store.get('createdSignals') || [])];
AYZR.signalOf = (id) => AYZR.allSignals().find(s => s.id === id);

/* ---------- 4. الهيكل العام (الشريط الجانبي والعلوي) ---------- */
AYZR.chrome = (() => {
  const NAV_USER = [
    { id: 'home', label: 'الرئيسية', icon: 'home', href: 'index.html' },
    { id: 'signals', label: 'التوصيات', icon: 'trend', href: 'signals.html' },
    { id: 'analysts', label: 'المحللون', icon: 'analysts', href: 'signals.html?view=analysts' },
    { id: 'news', label: 'الأخبار', icon: 'news', href: 'news.html' },
    { id: 'report', label: 'التقرير اليومي', icon: 'report', href: 'daily-report.html' },
    { group: 'حسابي' },
    { id: 'trading', label: 'حساب التداول', icon: 'wallet', href: 'trading-account.html' },
    { id: 'community', label: 'المجتمع', icon: 'community', href: 'community.html' },
    { id: 'messages', label: 'الرسائل', icon: 'msg', href: 'messages.html', badge: 3 },
    { id: 'support', label: 'الدعم الفني', icon: 'support', href: 'support.html' },
    { group: 'الحساب والخطط' },
    { id: 'subs', label: 'الاشتراكات', icon: 'crown', href: 'subscriptions.html' },
    { id: 'profile', label: 'الملف الشخصي', icon: 'user', href: 'profile.html' },
    { id: 'settings', label: 'الإعدادات', icon: 'settings', href: 'settings.html' },
  ];
  const NAV_ANALYST = [
    { id: 'an-home', label: 'نظرة عامة', icon: 'home', href: 'analyst-dashboard.html' },
    { id: 'an-signals', label: 'توصياتي', icon: 'trend', href: 'analyst-dashboard.html#my-signals' },
    { id: 'an-create', label: 'إنشاء توصية', icon: 'plus', href: 'analyst-dashboard.html#create' },
    { id: 'an-news', label: 'الأخبار والتعليقات', icon: 'news', href: 'analyst-dashboard.html#news' },
    { group: 'الوصول' },
    { id: 'user-app', label: 'تطبيق المستخدم', icon: 'layers', href: 'index.html' },
    { id: 'an-settings', label: 'الإعدادات', icon: 'settings', href: 'settings.html' },
  ];
  const NAV_ADMIN = [
    { id: 'ad-home', label: 'نظرة عامة', icon: 'home', href: 'admin-dashboard.html' },
    { id: 'ad-users', label: 'المستخدمون', icon: 'users', href: 'admin-dashboard.html#users' },
    { id: 'ad-signals', label: 'التوصيات والنتائج', icon: 'trend', href: 'admin-dashboard.html#signals' },
    { id: 'ad-plans', label: 'الخطط والاشتراكات', icon: 'crown', href: 'admin-dashboard.html#plans' },
    { id: 'ad-content', label: 'المحتوى', icon: 'file', href: 'admin-dashboard.html#content' },
    { id: 'ad-audit', label: 'سجل التدقيق', icon: 'shield', href: 'admin-dashboard.html#audit' },
    { group: 'الوصول' },
    { id: 'user-app', label: 'تطبيق المستخدم', icon: 'layers', href: 'index.html' },
    { id: 'ad-settings', label: 'الإعدادات', icon: 'settings', href: 'settings.html' },
  ];

  const logoSVG = `
    <svg class="brand-logo" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs><linearGradient id="ayz-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#F1D488"/><stop offset=".55" stop-color="#D9A93F"/><stop offset="1" stop-color="#B9852B"/>
      </linearGradient></defs>
      <path d="M24 4 44 42H33.5L24 23.5 14.5 42H4L24 4Z" fill="url(#ayz-g)"/>
      <path d="M24 4 44 42h-6.8L24 12.8 10.8 42H4L24 4Z" fill="#fff" opacity=".14"/>
      <path d="M24 30.5 30.5 42h-13L24 30.5Z" fill="url(#ayz-g)" opacity=".85"/>
    </svg>`;

  const notifIcon = { target: ['target', 'green'], signal: ['trend', 'blue'], support: ['support', 'amber'], report: ['report', 'gold'], news: ['news', 'blue'], friend: ['users', 'purple'], sl: ['shield', 'red'], reward: ['gift', 'gold'] };

  function unreadCount() {
    const allReadAt = AYZR.store.get('allReadAt');
    const reads = AYZR.store.get('notifRead');
    return AYZR.DATA.notifications.filter(n => !reads[n.id] && n.at > allReadAt).length;
  }

  function sidebarHTML(role, active) {
    const nav = role === 'analyst' ? NAV_ANALYST : role === 'admin' ? NAV_ADMIN : NAV_USER;
    const unreadMsgs = 3;
    const items = nav.map(n => {
      if (n.group) return `<div class="nav-group-label">${n.group}</div>`;
      const badge = n.id === 'messages' ? `<span class="nav-badge">${unreadMsgs}</span>` : '';
      return `<a class="nav-item ${n.id === active ? 'active' : ''}" href="${n.href}" ${n.id === active ? 'aria-current="page"' : ''}>
        <span class="nav-ico">${AYZR.icons[n.icon]}</span><span>${n.label}</span>${badge}</a>`;
    }).join('');
    return `
      <div class="sidebar-inner">
        <a class="brand" href="index.html">
          ${logoSVG}
          <div><div class="brand-name">AYZR</div><div class="brand-tag">Trade Smarter</div></div>
        </a>
        <nav class="side-nav" aria-label="التنقل الرئيسي">${items}</nav>
        <div class="champions-card" data-href="profile.html#champions" role="link" tabindex="0">
          <span class="ch-ico">${AYZR.icons.trophy}</span>
          <div class="ch-title">AYZR Champions</div>
          <div class="ch-sub">كن من الفائزين هذا الشهر</div>
        </div>
        ${role === 'user' ? `
        <div style="display:flex;gap:8px;margin-top:10px">
          <a class="btn btn-ghost btn-sm" style="flex:1" href="analyst-dashboard.html">${AYZR.ico('trend')} المحلل</a>
          <a class="btn btn-ghost btn-sm" style="flex:1" href="admin-dashboard.html">${AYZR.ico('shield')} الإدارة</a>
        </div>` : ''}
      </div>`;
  }

  function notifHTML() {
    const reads = AYZR.store.get('notifRead');
    const allReadAt = AYZR.store.get('allReadAt');
    const items = AYZR.DATA.notifications.map(n => {
      const unread = !reads[n.id] && n.at > allReadAt;
      const [icon, color] = notifIcon[n.type] || ['bell', 'gray'];
      return `<a class="notif-item ${unread ? 'unread' : ''}" href="${n.link}" data-nid="${n.id}">
        <span class="notif-ico badge-${color}">${AYZR.icons[icon]}</span>
        <div style="min-width:0"><div class="notif-title">${AYZR.ui.esc(n.title)}</div><div class="notif-body">${AYZR.ui.esc(n.body)}</div><div class="notif-time">${AYZR.fmt.ago(n.at)}</div></div>
      </a>`;
    }).join('');
    return `
      <div class="flex-between" style="padding:10px 12px 6px">
        <b class="text-md">الإشعارات</b>
        <button class="link-more" id="notif-readall">تحديد الكل كمقروء</button>
      </div>
      <div class="notif-list">${items}</div>
      <div class="menu-sep"></div>
      <a class="menu-item" href="settings.html#notif">${AYZR.icons.settings} تفضيلات الإشعارات</a>`;
  }

  function topbarHTML(role) {
    const me = AYZR.DATA.currentUser;
    return `
      <div class="dropdown">
        <button class="user-chip" id="user-btn" aria-label="حسابي">
          <span class="uc-text" style="text-align:start">
            <span class="uc-name" style="display:block">${AYZR.ui.esc(AYZR.store.get('userSettings').name || me.name)}</span>
            <span class="uc-meta">${AYZR.ui.planPill(AYZR.gate.plan())}</span>
          </span>
          ${AYZR.ui.avatar(me.avatar, me.name)}
          <span class="uc-chev">${AYZR.icons.chevDown}</span>
        </button>
        <div class="dropdown-panel" id="user-panel">
          <a class="menu-item" href="profile.html">${AYZR.icons.user} الملف الشخصي</a>
          <a class="menu-item" href="subscriptions.html">${AYZR.icons.crown} الاشتراكات والخطط</a>
          <a class="menu-item" href="settings.html">${AYZR.icons.settings} الإعدادات</a>
          <div class="menu-sep"></div>
          <a class="menu-item" href="analyst-dashboard.html">${AYZR.icons.trend} لوحة المحلل</a>
          <a class="menu-item" href="admin-dashboard.html">${AYZR.icons.shield} لوحة الإدارة</a>
          <div class="menu-sep"></div>
          <button class="menu-item danger" id="logout-btn">${AYZR.icons.logout} تسجيل الخروج</button>
        </div>
      </div>
      <div class="dropdown">
        <button class="icon-btn" id="notif-btn" aria-label="الإشعارات">${AYZR.icons.bell}<span class="dot-badge" id="notif-count">${unreadCount() || ''}</span></button>
        <div class="dropdown-panel wide" id="notif-panel">${notifHTML()}</div>
      </div>
      <button class="icon-btn" id="theme-btn" aria-label="تبديل المظهر">${AYZR.icons.moon}</button>
      <div class="search-wrap">
        <div class="search-box">
          <input type="search" id="global-search" placeholder="ابحث عن توصيات، محللين، أو محتوى..." aria-label="بحث">
          <span style="color:var(--text-3)">${AYZR.icons.search}</span>
        </div>
      </div>
      <button class="icon-btn menu-btn" id="menu-btn" aria-label="القائمة">${AYZR.icons.menu}</button>`;
  }

  const bindDropdown = (btnId, panelId) => {
    const btn = document.getElementById(btnId), panel = document.getElementById(panelId);
    if (!btn || !panel) return;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = panel.classList.contains('show');
      document.querySelectorAll('.dropdown-panel.show').forEach(p => p.classList.remove('show'));
      if (!open) panel.classList.add('show');
    });
    panel.addEventListener('click', (e) => e.stopPropagation());
  };

  function mount(opts = {}) {
    const role = opts.role || 'user';
    const active = opts.active || 'home';
    document.documentElement.setAttribute('dir', 'rtl');
    document.documentElement.setAttribute('lang', 'ar');

    const aside = document.querySelector('[data-sidebar]') || document.querySelector('.sidebar');
    if (aside) { aside.innerHTML = sidebarHTML(role, active); aside.classList.add('sidebar'); }

    const bar = document.querySelector('[data-topbar]') || document.querySelector('.topbar');
    if (bar) { bar.innerHTML = topbarHTML(role); bar.classList.add('topbar'); }

    const scrim = document.createElement('div'); scrim.className = 'scrim'; document.body.append(scrim);
    const sbar = document.querySelector('.sidebar');
    const menuBtn = document.getElementById('menu-btn');
    const closeNav = () => { sbar && sbar.classList.remove('open'); scrim.classList.remove('show'); };
    if (menuBtn && sbar) {
      menuBtn.addEventListener('click', () => { sbar.classList.add('open'); scrim.classList.add('show'); });
      scrim.addEventListener('click', closeNav);
      sbar.addEventListener('click', (e) => { if (e.target.closest('a')) closeNav(); });
    }

    bindDropdown('notif-btn', 'notif-panel');
    bindDropdown('user-btn', 'user-panel');
    document.addEventListener('click', () => document.querySelectorAll('.dropdown-panel.show').forEach(p => p.classList.remove('show')));

    /* قراءة الإشعارات */
    const notifPanel = document.getElementById('notif-panel');
    if (notifPanel) {
      notifPanel.querySelectorAll('.notif-item').forEach(it => it.addEventListener('click', () => {
        AYZR.store.set('notifRead', Object.assign({}, AYZR.store.get('notifRead'), { [it.dataset.nid]: true }));
        updateNotifBadge();
      }));
      const readAll = document.getElementById('notif-readall');
      readAll && readAll.addEventListener('click', () => {
        AYZR.store.set('allReadAt', Date.now());
        notifPanel.querySelectorAll('.notif-item.unread').forEach(i => i.classList.remove('unread'));
        updateNotifBadge();
        AYZR.ui.toast('تم تحديد جميع الإشعارات كمقروءة', '', 'success');
      });
    }
    function updateNotifBadge() {
      const elb = document.getElementById('notif-count');
      if (elb) { const u = unreadCount(); elb.textContent = u || ''; elb.style.display = u ? 'flex' : 'none'; }
    }

    /* تسجيل الخروج (عرض تجريبي) */
    const lo = document.getElementById('logout-btn');
    lo && lo.addEventListener('click', () => AYZR.ui.toast('وضع العرض التجريبي', 'تسجيل الخروج متاح في النسخة المتصلة بالخادم.', 'gold'));

    /* تبديل المظهر */
    const tb = document.getElementById('theme-btn');
    const syncThemeBtn = () => {
      const cur = document.documentElement.getAttribute('data-theme');
      tb.innerHTML = cur === 'light' ? AYZR.icons.sun : AYZR.icons.moon;
    };
    if (tb) {
      syncThemeBtn();
      tb.addEventListener('click', () => {
        const cur = document.documentElement.getAttribute('data-theme');
        const next = cur === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        AYZR.store.set('theme', next);
        syncThemeBtn();
        AYZR.chart && document.querySelectorAll('[data-candles],[data-spark],[data-area],[data-donut],[data-bars]').forEach(elr => AYZR.redraw && AYZR.redraw(elr));
      });
    }

    /* البحث العام */
    const gs = document.getElementById('global-search');
    if (gs) gs.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && gs.value.trim()) location.href = `signals.html?q=${encodeURIComponent(gs.value.trim())}`;
    });

    /* السعر الحي */
    AYZR.live && AYZR.live.start();
  }

  return { mount, sidebarHTML, unreadCount };
})();

/* ---------- 5. السعر الحي (محاكاة عرض حي) ---------- */
AYZR.live = (() => {
  let timer = null;
  let price = 4250.75;
  const dayOpen = 4195.5;
  const start = () => {
    render();
    clearInterval(timer);
    timer = setInterval(() => {
      const d = (Math.random() - 0.47) * 1.15;
      price = Math.min(4330, Math.max(4210, price + d));
      render();
    }, 3200);
  };
  const render = () => {
    const pct = ((price - dayOpen) / dayOpen) * 100;
    document.querySelectorAll('[data-live-price]').forEach(elr => {
      elr.textContent = AYZR.fmt.price(price);
      const up = parseFloat(elr.dataset.prev || price) <= price;
      elr.classList.toggle('text-green', up); elr.classList.toggle('text-red', !up);
      elr.dataset.prev = price;
    });
    document.querySelectorAll('[data-live-pct]').forEach(elr => { elr.textContent = '\u2066' + `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%` + '\u2069'; });
    document.querySelectorAll('[data-live-arrow]').forEach(elr => { elr.style.transform = pct >= 0 ? 'rotate(0deg)' : 'rotate(180deg)'; });
  };
  return { start, get price() { return price; } };
})();

/* ---------- 6. تفاعلات عامة مفوضة ---------- */
document.addEventListener('click', (e) => {
  /* إعجاب / حفظ / تسجيل */
  const act = e.target.closest('[data-act]');
  if (act) {
    const sid = act.dataset.sid, kind = act.dataset.act;
    if (kind === 'like' && sid) {
      const on = AYZR.store.toggle('likes', sid);
      act.classList.toggle('is-liked', on);
      const s = AYZR.signalOf(sid); const c = AYZR.ui.counts(s || { id: sid, likes: 0, registered: 0 });
      const cnt = act.querySelector('.like-count'); if (cnt && s) cnt.textContent = AYZR.fmt.num(c.likes);
    } else if (kind === 'save' && sid) {
      const on = AYZR.store.toggle('saved', sid);
      act.classList.toggle('is-saved', on);
      const txt = act.querySelector('.save-txt'); if (txt) txt.textContent = on ? (sid.startsWith('n') || sid.startsWith('r') ? 'محفوظ' : 'محفوظة') : 'حفظ';
      AYZR.ui.toast(on ? 'تمت الإضافة إلى المفضلة' : 'تمت الإزالة من المفضلة', '', on ? 'success' : 'gold');
    } else if (kind === 'register' && sid) {
      const on = AYZR.store.toggle('registered', sid);
      act.classList.toggle('is-registered', on);
      const s = AYZR.signalOf(sid);
      if (s) { const c = AYZR.ui.counts(s); const cnt = act.querySelector('.reg-count'); if (cnt) cnt.textContent = AYZR.fmt.num(c.registered); }
      AYZR.ui.toast(on ? 'تمت إضافة التوصية إلى حسابك الشخصي' : 'تمت إزالة التوصية من حسابك', on ? 'ستجدها في صفحة حساب التداول الشخصي.' : '', 'success');
    } else if (kind === 'share') {
      AYZR.ui.toast('رابط المشاركة', 'تم نسخ رابط العنصر (وضع تجريبي).', 'gold');
    }
    return;
  }
  /* روابط بطاقات */
  const card = e.target.closest('[data-href]');
  if (card && !e.target.closest('a,button')) location.href = card.dataset.href;
});

/* إعادة رسم الرسوم عند تبديل المظهر */
AYZR.redraw = (elr) => {
  const d = elr.dataset;
  if (d.candles !== undefined) AYZR.chart.candles(elr, { seed: +d.seed || 7, markers: { entry: +d.entry, sl: +d.sl, tp1: +d.tp1, tp2: +d.tp2 } });
  else if (d.spark !== undefined) AYZR.chart.sparkline(elr, { seed: +d.seed || 5, up: d.up !== 'false' });
  else if (d.area !== undefined) AYZR.chart.area(elr, { seed: +d.seed || 21, start: +d.start || 0, end: +d.end || 3425 });
  else if (d.donut !== undefined) AYZR.chart.donut(elr, { data: JSON.parse(d.donut) });
  else if (d.ring !== undefined) AYZR.chart.ring(elr, { pct: +d.ring, color: d.color });
};

/* رسم أولي لكل الرسوم المطلوبة في الصفحة */
AYZR.initCharts = () => {
  document.querySelectorAll('[data-candles]').forEach(elr => AYZR.redraw(elr));
  document.querySelectorAll('[data-spark]').forEach(elr => AYZR.redraw(elr));
  document.querySelectorAll('[data-area]').forEach(elr => AYZR.redraw(elr));
  document.querySelectorAll('[data-donut]').forEach(elr => AYZR.redraw(elr));
  document.querySelectorAll('[data-bars]').forEach(elr => {
    const d = JSON.parse(elr.dataset.bars); AYZR.chart.bars(elr, { data: d.data || d, labels: d.labels || [] });
  });
  document.querySelectorAll('[data-ring]').forEach(elr => AYZR.redraw(elr));
};
