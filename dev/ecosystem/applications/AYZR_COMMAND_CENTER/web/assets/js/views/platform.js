'use strict';
/** المجموعات K/L/N/O — المحتوى (CMS)، التطبيقات والإصدارات وFeature Flags، الأمان والتدقيق، الإعدادات. */
import { get, patch, post, downloadCsv, getCsrf } from '../api.js';
import { el, badge, fmtDate, fmtDateOnly, fmtNum, dataTable, confirmSensitive, openModal, kvGrid, toast, switchEl } from '../ui.js';
import { lineChart } from '../charts.js';

function pageHead(title, sub) { return el('div', { class: 'page-head' }, el('div', {}, el('h1', { class: 'page-title' }, title), sub ? el('div', { class: 'page-sub' }, sub) : null)); }
const CSRF = () => getCsrf();

// ================= المحتوى (CMS) =================
async function content(root) {
  root.appendChild(pageHead('إدارة المحتوى (CMS)', 'تحكم كامل بمحتوى الموقع دون تعديل كود — CMS لا يستطيع تغيير الصلاحيات أو البيانات المالية أبداً'));
  const tabsDef = [['pages', 'الصفحات'], ['articles', 'الأكاديمية'], ['news', 'أخبار الذهب'], ['faq', 'الأسئلة الشائعة'], ['changelog', 'التحديثات'], ['downloads', 'روابط التحميل'], ['seo', 'SEO'], ['legal', 'الصفحات القانونية']];
  const bar = el('div', { class: 'tabs' });
  const box = el('div', {});
  let active = 'pages';
  for (const [id, label] of tabsDef) {
    const t = el('div', { class: `tab ${id === 'pages' ? 'active' : ''}`, onclick: () => { bar.querySelectorAll('.tab').forEach(x => x.classList.remove('active')); t.classList.add('active'); active = id; renderSection(); } }, label);
    bar.appendChild(t);
  }
  async function renderSection() {
    box.innerHTML = '';
    const r = await get(`/api/content/${active}`);
    const data = r.data || r.items;
    if (!Array.isArray(data)) {
      // SEO
      box.appendChild(el('div', { class: 'card' }, el('h3', {}, 'إعدادات SEO'),
        kvGrid([['عنوان الموقع', data.titleAr], ['الوصف', data.descriptionAr], ['الكلمات المفتاحية', (data.keywords || []).join(' • ')], ['صورة OG', data.ogImage], ['آخر تحديث', `${fmtDateOnly(data.updatedAt)} بواسطة ${data.updatedBy}`]]),
        el('div', { class: 'm-actions' }, el('button', { class: 'btn sm', onclick: () => editSeo(data) }, 'تعديل SEO (عملية حساسة)'))));
      return;
    }
    const addBtn = ['articles', 'news', 'faq', 'changelog', 'downloads', 'legal'].includes(active) ? el('button', { class: 'btn primary sm', onclick: () => newContentItem(active) }, '＋ إضافة') : null;
    box.appendChild(el('div', { class: 'page-head' }, el('div', { class: 'page-sub' }, `${r.items.length} عنصر • ${r.counts.published} منشور`), el('div', {}, addBtn)));
    for (const it of r.items) {
      const title = it.titleAr || it.qAr || it.version || it.product || it.key || it.id;
      const bodyText = it.summaryAr || it.bodyAr || it.aAr || it.notesAr || it.url || '';
      box.appendChild(el('div', { class: 'card', style: 'margin-bottom:10px' },
        el('h3', {}, title, ' ', badge(it.status || 'published'), el('span', { class: 'cap' }, it.id)),
        bodyText ? el('div', { style: 'font-size:13px;color:var(--text2)' }, bodyText.slice(0, 220)) : null,
        it.publishedAt ? el('div', { class: 'extra', style: 'font-size:11px;color:var(--text3);margin-top:4px' }, `نُشر: ${fmtDateOnly(it.publishedAt)} • مشاهدات: ${fmtNum(it.views)}`) : null,
        el('div', { class: 'm-actions' },
          it.status !== 'published' ? el('button', { class: 'btn xs success', onclick: () => contentAction(active, it.id, 'publish') }, 'نشر') : el('button', { class: 'btn xs', onclick: () => contentAction(active, it.id, 'hide') }, 'إخفاء'),
          el('button', { class: 'btn xs', onclick: () => editContentItem(active, it) }, 'تعديل'))));
    }
  }
  root.append(bar, box);
  await renderSection();
}

async function contentAction(section, id, action) {
  confirmSensitive({
    title: action === 'publish' ? 'نشر المحتوى' : 'إخفاء المحتوى',
    subtitle: `القسم: ${section} • العنصر: ${id}`,
    impact: action === 'publish' ? 'يظهر للمستخدمين على الموقع عند اعتماد التكامل' : 'يختفي من العرض دون حذف السجل',
    requireReason: true, reauth: false, danger: false, confirmLabel: action === 'publish' ? 'نشر' : 'إخفاء',
    onConfirm: async (reason) => {
      await fetch(`/api/content/${section}/${id}/${action}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ reason }) }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
      toast('تم وتسجّل في التدقيق'); document.querySelectorAll('.overlay').forEach(o => o.remove()); location.reload();
    },
  });
}

function editContentItem(section, it) {
  const fields = { titleAr: 'العنوان', summaryAr: 'الملخص', bodyAr: 'النص', qAr: 'السؤال', aAr: 'الجواب', notesAr: 'الملاحظات', url: 'الرابط' };
  const inputs = [];
  const form = el('div', {});
  for (const [k, label] of Object.entries(fields)) {
    if (it[k] === undefined) continue;
    const inp = k === 'bodyAr' || k === 'aAr' ? el('textarea', { rows: 4 }, it[k]) : el('input', { value: it[k] });
    inputs.push([k, inp]);
    form.appendChild(el('label', { class: 'field' }, el('span', {}, label), inp));
  }
  const err = el('div', { class: 'login-error hidden' });
  const w = openModal(el('div', { class: 'modal' }, el('h2', {}, `تعديل: ${it.id}`), form, err,
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: async () => {
        try {
          const changes = {}; for (const [k, inp] of inputs) changes[k] = inp.value;
          await fetch(`/api/content/${section}/${it.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ changes, reason: 'تعديل محتوى من CMS مركز القيادة' }) }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
          toast('حُفظ وتسجّل'); w.close(); location.reload();
        } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
      } }, 'حفظ وتوثيق'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}
function editSeo(data) {
  const tI = el('input', { value: data.titleAr }), dI = el('input', { value: data.descriptionAr }), kI = el('input', { value: (data.keywords || []).join(', ') });
  const w = openModal(el('div', { class: 'modal' }, el('h2', {}, 'تعديل SEO'), el('div', { class: 'm-sub' }, 'عملية حساسة (إعادة تحقق + تدقيق)'),
    el('label', { class: 'field' }, el('span', {}, 'العنوان'), tI),
    el('label', { class: 'field' }, el('span', {}, 'الوصف'), dI),
    el('label', { class: 'field' }, el('span', {}, 'الكلمات المفتاحية (فواصل)'), kI),
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: () => confirmSensitive({
        title: 'تأكيد تعديل SEO', subtitle: 'يؤثر على ظهور الموقع في محركات البحث', reauth: true,
        onConfirm: async (reason) => {
          await fetch('/api/content/seo', { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ titleAr: tI.value, descriptionAr: dI.value, keywords: kI.value.split(',').map(s => s.trim()).filter(Boolean), reason }) }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
          toast('حُدث SEO وتسجّل'); w.close(); location.reload();
        } }) }, 'متابعة بالتأكيد الأمني'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}
function newContentItem(section) {
  const titleI = el('input'), bodyI = el('textarea', { rows: 4 }), qI = el('input'), aI = el('textarea', { rows: 2 }), urlI = el('input', { class: 'dir-ltr' }), verI = el('input');
  const body = el('div', { class: 'modal' }, el('h2', {}, 'إضافة عنصر جديد'));
  if (['articles', 'news'].includes(section)) { body.append(el('label', { class: 'field' }, el('span', {}, 'العنوان'), titleI), el('label', { class: 'field' }, el('span', {}, 'النص/الملخص'), bodyI)); }
  if (section === 'faq') { body.append(el('label', { class: 'field' }, el('span', {}, 'السؤال'), qI), el('label', { class: 'field' }, el('span', {}, 'الجواب'), aI)); }
  if (section === 'changelog') { body.append(el('label', { class: 'field' }, el('span', {}, 'الإصدار'), verI), el('label', { class: 'field' }, el('span', {}, 'الملاحظات'), bodyI)); }
  if (section === 'downloads') { body.append(el('label', { class: 'field' }, el('span', {}, 'المنتج'), titleI), el('label', { class: 'field' }, el('span', {}, 'الرابط'), urlI)); }
  if (section === 'legal') { body.append(el('label', { class: 'field' }, el('span', {}, 'المعرف (privacy/terms/refund)'), verI), el('label', { class: 'field' }, el('span', {}, 'العنوان'), titleI), el('label', { class: 'field' }, el('span', {}, 'النص'), bodyI)); }
  const err = el('div', { class: 'login-error hidden' });
  body.append(err, el('div', { class: 'm-actions' },
    el('button', { class: 'btn primary', onclick: async () => {
      try {
        const payload = { titleAr: titleI.value, bodyAr: bodyI.value, qAr: qI.value, aAr: aI.value, url: urlI.value, version: verI.value, key: verI.value, reason: 'إضافة محتوى من CMS' };
        await fetch(`/api/content/${section}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify(payload) }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
        toast('أُضيف وتسجّل'); win.close(); location.reload();
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    } }, 'إضافة'),
    el('button', { class: 'btn ghost', onclick: () => win.close() }, 'إلغاء')));
  const win = openModal(body);
}

// ================= التطبيقات =================
async function apps(root) {
  root.appendChild(pageHead('المنتجات والإصدارات', 'AYZR User / Analyst / Support / Website — الإصدارات وإدارة النشر'));
  const { products } = await get('/api/apps/products');
  for (const p of products) {
    root.appendChild(el('div', { class: 'card', style: 'margin-bottom:12px' },
      el('h3', {}, p.nameAr, el('span', { class: 'bdg b-blue', style: 'margin-inline-start:8px' }, `v${p.latestVersion}`), ' ', badge(p.serviceStatus), el('span', { class: 'cap' }, p.id)),
      kvGrid([['آخر إصدار', fmtDateOnly(p.releasedAt)], ['حالة النشر', p.publishStatus], ['أدنى إصدار مدعوم', p.minSupportedVersion || '—'], ['المتاجر', Object.entries(p.stores).map(([k, v]) => `${k}: ${v}`).join(' • ') || '—']]),
      el('div', { class: 'm-actions' },
        el('button', { class: 'btn xs', onclick: () => releaseVersion(p) }, '＋ إصدار جديد'),
        el('button', { class: 'btn xs', onclick: () => editProduct(p) }, 'تعديل الحالة'),
        el('button', { class: 'btn xs', onclick: () => openConfigs(p) }, 'إعدادات المنتج'))));
  }
}
function releaseVersion(p) {
  const vI = el('input', { placeholder: '1.5.0', class: 'dir-ltr' }), nI = el('textarea', { rows: 3, placeholder: 'ملاحظات الإصدار…' });
  const err = el('div', { class: 'login-error hidden' });
  const w = openModal(el('div', { class: 'modal' }, el('h2', {}, `إصدار جديد — ${p.nameAr}`), el('div', { class: 'm-sub' }, 'عملية حساسة — تُوثق في سجل التدقيق وسجل التغييرات'),
    el('label', { class: 'field' }, el('span', {}, 'رقم الإصدار'), vI),
    el('label', { class: 'field' }, el('span', {}, 'الملاحظات'), nI), err,
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: () => confirmSensitive({
        title: `تأكيد إصدار ${p.nameAr} ${vI.value}`, subtitle: 'يصبح الإصدار الحي وتُحدّث بيانات المنتج', reauth: true,
        onConfirm: async (reason) => {
          const j = await fetch('/api/apps/versions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ productId: p.id, version: vI.value, notesAr: nI.value, reason }) }).then(r => r.json());
          if (j.message) throw new Error(j.message);
          toast('صدر الإصدار وتسجّل'); w.close(); location.reload();
        } }) }, 'متابعة بالتأكيد الأمني'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}
function editProduct(p) {
  const stS = el('select', {}, ['operational', 'degraded', 'maintenance', 'offline'].map(s => el('option', { value: s, selected: s === p.serviceStatus }, s)));
  const pubS = el('select', {}, ['published', 'unlisted', 'draft'].map(s => el('option', { value: s, selected: s === p.publishStatus }, s)));
  const minI = el('input', { value: p.minSupportedVersion || '', class: 'dir-ltr' });
  const w = openModal(el('div', { class: 'modal' }, el('h2', {}, `تعديل: ${p.nameAr}`),
    el('label', { class: 'field' }, el('span', {}, 'حالة الخدمة'), stS),
    el('label', { class: 'field' }, el('span', {}, 'حالة النشر'), pubS),
    el('label', { class: 'field' }, el('span', {}, 'أدنى إصدار مدعوم'), minI),
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: async () => {
        try {
          await fetch(`/api/apps/products/${p.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ serviceStatus: stS.value, publishStatus: pubS.value, minSupportedVersion: minI.value, reason: 'تحديث حالة المنتج من مركز القيادة' }) }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
          toast('حُدث وتسجّل'); w.close(); location.reload();
        } catch (e) { toast(e.message, 'err'); }
      } }, 'حفظ'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}
async function openConfigs(p) {
  const { configs } = await get('/api/apps/configs');
  const mine = configs.filter(c => c.productId === p.id);
  const body = el('div', { class: 'modal' }, el('h2', {}, `إعدادات ${p.nameAr}`));
  for (const c of mine) {
    body.appendChild(el('div', { class: 'flag-row' },
      el('div', {}, el('div', { class: 'dir-ltr', style: 'font-family:var(--mono);font-size:12px;font-weight:700' }, c.key), el('div', { class: 'muted dir-ltr' }, String(c.value).slice(0, 60))),
      el('button', { class: 'btn xs', onclick: () => editConfig(c) }, 'تعديل')));
  }
  if (!mine.length) body.appendChild(el('div', { class: 'sr-empty' }, 'لا إعدادات لهذا المنتج'));
  openModal(body);
}
function editConfig(c) {
  const vI = el('input', { value: c.value, class: 'dir-ltr' });
  const w = openModal(el('div', { class: 'modal' }, el('h2', {}, `تعديل إعداد: ${c.key}`),
    el('label', { class: 'field' }, el('span', {}, 'القيمة'), vI),
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: async () => {
        try {
          await fetch(`/api/apps/configs/${c.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ value: vI.value, reason: 'تعديل إعداد تطبيق من مركز القيادة' }) }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
          toast('حُفظ وتسجّل'); w.close(); location.reload();
        } catch (e) { toast(e.message, 'err'); }
      } }, 'حفظ وتوثيق'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}

async function flags(root) {
  root.appendChild(pageHead('Feature Flags', 'تفعيل/تعطيل ميزات مصممة تقنياً للتحكم عن بعد — دون إصدار نسخة جديدة ودون تجاوز الصلاحيات'));
  const { flags: list } = await get('/api/apps/flags');
  for (const f of list) {
    root.appendChild(el('div', { class: 'card', style: 'margin-bottom:10px' },
      el('div', { class: 'flag-row' },
        el('div', {}, el('div', { style: 'font-weight:700' }, f.titleAr), el('div', { class: 'muted dir-ltr' }, `${f.key} • rollout: ${f.rollout} • محدث: ${fmtDateOnly(f.updatedAt)} بواسطة ${f.updatedBy}`)),
        el('div', { style: 'display:flex;gap:12px;align-items:center' }, switchEl(f.enabled, () => {}), el('button', { class: 'btn xs', onclick: () => toggleFlag(f) }, 'تغيير موثق')))));
  }
}
function toggleFlag(f) {
  confirmSensitive({
    title: `تغيير Feature Flag — ${f.titleAr}`, subtitle: `الحالة الحالية: ${f.enabled ? 'مفعّل' : 'معطل'} — rollout: ${f.rollout}`,
    impact: 'يؤثر على الميزة في المنتجات المستهدفة وفق rollout — الميزة يجب أن تكون مصممة للتحكم عن بعد',
    reauth: true, onConfirm: async (reason) => {
      const j = await fetch(`/api/apps/flags/${f.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ enabled: !f.enabled, reason }) }).then(r => r.json());
      if (j.message) throw new Error(j.message);
      toast('حُدث العلم وتسجّل'); document.querySelectorAll('.overlay').forEach(o => o.remove()); location.reload();
    },
  });
}

// ================= مركز الأمان =================
async function security(root) {
  root.appendChild(pageHead('مركز الأمان', 'الجلسات النشطة، تغطية MFA، محاولات الدخول الفاشلة، سلامة سلسلة التدقيق', true));
  const o = await get('/api/security/overview');
  root.appendChild(el('div', { class: 'grid k4', style: 'margin-bottom:14px' },
    el('div', { class: 'kpi' }, el('div', { class: 'v' }, fmtNum(o.activeSessions)), el('div', { class: 'l' }, 'جلسات إدارية نشطة')),
    el('div', { class: 'kpi ' + (o.failedLogins24h ? 'r' : 'g') }, el('div', { class: 'v' }, fmtNum(o.failedLogins24h)), el('div', { class: 'l' }, 'محاولات دخول فاشلة (24 ساعة)')),
    el('div', { class: 'kpi g' }, el('div', { class: 'v' }, `${o.mfaCoverage}%`), el('div', { class: 'l' }, 'تغطية MFA للفريق')),
    el('div', { class: `kpi ${o.auditChain.valid ? 'g' : 'r'}` }, el('div', { class: 'v' }, o.auditChain.valid ? 'سلسلة سليمة ✓' : 'تالفة!'), el('div', { class: 'l' }, `${o.auditChain.entries} قيد تدقيق`))));

  if (o.suspicious.length) {
    root.appendChild(el('div', { class: 'card', style: 'border-color:rgba(248,113,113,.4);margin-bottom:14px' },
      el('h3', { style: 'color:var(--red)' }, 'نشاط مشتبه'), o.suspicious.map(s => el('div', { class: 'list-row' }, el('span', {}, s.detail), badge(s.severity)))));
  }

  root.appendChild(el('div', { class: 'card', style: 'margin-bottom:14px' }, el('h3', {}, 'الجلسات النشطة', el('span', { class: 'cap' }, 'الإبطال فوري وموثق — جلسة المالك لا تُبطَل إلا من المالك نفسه')),
    el('div', { class: 'tbl-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['الحساب', 'IP', 'الجهاز', 'آخر نشاط', 'مرفوعة', 'إجراء'].map(h => el('th', {}, h)))),
      el('tbody', {}, o.sessions.map(s => el('tr', {},
        el('td', {}, el('div', { style: 'font-weight:600' }, s.name + (s.isOwner ? ' 👑' : '')), el('div', { class: 'muted dir-ltr' }, s.email)),
        el('td', { class: 'num' }, s.ip), el('td', { class: 'muted dir-ltr', style: 'max-width:200px;overflow:hidden;text-overflow:ellipsis' }, s.ua?.slice(0, 40)),
        el('td', { class: 'muted' }, fmtDate(s.lastSeen)),
        el('td', {}, s.elevated ? el('span', { class: 'bdg b-gold' }, 'نعم') : el('span', { class: 'muted' }, '—')),
        el('td', {}, el('button', { class: 'btn xs danger', onclick: () => revokeSession(s) }, 'إبطال')))))))));

  root.appendChild(el('div', { class: 'card' }, el('h3', {}, 'سياسات الأمان المعتمدة'),
    kvGrid([['MFA للمالك', o.policies.mfaRequiredOwner ? 'إلزامي (غير قابل للتعطيل)' : '—'], ['عتبة الموافقة المزدوجة', o.policies.doubleApprovalThreshold + ' USDT'], ['مهلة خمول الجلسة', o.policies.sessionIdleMinutes + ' دقيقة'], ['حماية CSRF', 'فحص Origin + توكن لكل جلسة'], ['Rate Limiting', '240 طلب/دقيقة للـAPI + قفل الدخول بعد 5 فشل']])));
}
function revokeSession(s) {
  confirmSensitive({
    title: `إبطال جلسة — ${s.name}`, subtitle: `#${s.sid} • ${s.ip}`, impact: 'خروج فوري من الجلسة وإجباره بإعادة الدخول الكامل', reauth: true,
    onConfirm: async (reason) => {
      const j = await fetch(`/api/security/sessions/${s.sid}/revoke`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ reason }) }).then(r => r.json());
      if (j.message) throw new Error(j.message);
      toast('أُبطلت الجلسة وتسجّل'); document.querySelectorAll('.overlay').forEach(o => o.remove()); location.reload();
    },
  });
}

async function logins(root) {
  root.appendChild(pageHead('سجل الدخول الإداري', 'كل محاولة دخول: ناجحة/فاشلة — مع IP والجهاز وحالة MFA'));
  const resultS = el('select', {}, [['all', 'الكل'], ['success', 'ناجحة'], ['failed', 'فاشلة']].map(([v, l]) => el('option', { value: v }, l)));
  resultS.addEventListener('change', () => table.refresh());
  root.appendChild(el('div', { class: 'filters' }, el('label', { class: 'field' }, el('span', {}, 'النتيجة'), resultS)));
  const table = dataTable({
    columns: [
      { label: 'الوقت', render: (l) => el('span', { class: 'muted' }, fmtDate(l.at)) },
      { label: 'الحساب', render: (l) => el('div', {}, el('div', { style: 'font-weight:600' }, l.name || '—'), el('div', { class: 'muted dir-ltr' }, l.email)) },
      { label: 'النتيجة', render: (l) => badge(l.result === 'success' ? 'success' : 'denied', l.result === 'failed' ? ['b-red', l.error || 'فشل'] : null) },
      { label: 'MFA', render: (l) => l.mfa ? el('span', { class: 'bdg b-green' }, 'تحقق كامل') : el('span', { class: 'bdg b-gray' }, 'مرحلة كلمة المرور') },
      { label: 'IP', key: 'ip', cls: 'num' },
      { label: 'الجهاز', render: (l) => el('span', { class: 'muted dir-ltr' }, l.device?.slice(0, 40) || '—') },
    ],
    fetcher: (p) => get(`/api/security/login-history?page=${p.page}&pageSize=${p.pageSize}&result=${resultS.value}`),
  });
  root.appendChild(table);
}

async function audit(root) {
  root.appendChild(pageHead('سجل التدقيق (Audit Log)', 'Append-Only بسلسلة hash — من نفذ، ماذا، على من، متى، السبب، قبل/بعد — لا تعديل ولا حذف إطلاقاً'));
  const actionI = el('input', { placeholder: 'اسم العملية: users.suspend…', class: 'dir-ltr' });
  const actorI = el('input', { placeholder: 'اسم الفاعل' });
  const resultS = el('select', {}, [['', 'كل النتائج'], ['success', 'نجاح'], ['denied', 'مرفوض'], ['locked', 'مقفل']].map(([v, l]) => el('option', { value: v }, l)));
  for (const s of [resultS]) s.addEventListener('change', () => table.refresh());
  actionI.addEventListener('input', () => { clearTimeout(actionI._t); actionI._t = setTimeout(() => table.refresh(), 350); });
  actorI.addEventListener('input', () => { clearTimeout(actorI._t); actorI._t = setTimeout(() => table.refresh(), 350); });
  root.appendChild(el('div', { class: 'filters' },
    el('label', { class: 'field' }, el('span', {}, 'العملية'), actionI),
    el('label', { class: 'field' }, el('span', {}, 'الفاعل'), actorI),
    el('label', { class: 'field' }, el('span', {}, 'النتيجة'), resultS),
    el('button', { class: 'btn sm', onclick: () => verifyChain(root) }, 'فحص سلامة السلسلة'),
    el('button', { class: 'btn sm gold', onclick: () => confirmSensitive({
      title: 'تصدير سجل التدقيق CSV', subtitle: 'حتى 5000 قيد أحدث — التصدير نفسه يُسجل في التدقيق مع السبب', requireReason: true, reauth: true, danger: false, confirmLabel: 'تصدير',
      onConfirm: async (reason) => {
        await fetch('/api/security/audit/export', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ reason }) }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.message); });
        await downloadCsv('/api/security/audit/export.csv');
        toast('بدأ تنزيل الملف');
      } }) }, '⬇ تصدير CSV')));
  const table = dataTable({
    columns: [
      { label: '#', render: (e) => el('span', { class: 'num' }, e.seq) },
      { label: 'الوقت', render: (e) => el('span', { class: 'muted' }, fmtDate(e.at)) },
      { label: 'الفاعل', render: (e) => el('span', { style: 'font-weight:600' }, (e.actorName || 'النظام') + (e.actorIsOwner ? ' 👑' : '')) },
      { label: 'العملية', render: (e) => el('span', { class: 'dir-ltr', style: 'font-family:var(--mono);font-size:11.5px' }, e.action) },
      { label: 'المستهدف', render: (e) => el('span', { class: 'muted dir-ltr', style: 'font-size:11px' }, `${e.targetType || ''} ${e.targetId || ''} ${e.targetName || ''}`.slice(0, 42)) },
      { label: 'قبل → بعد', render: (e) => el('span', { class: 'muted dir-ltr', style: 'font-size:11px' }, e.before !== null || e.after !== null ? `${JSON.stringify(e.before)?.slice(0, 22) || '—'} → ${JSON.stringify(e.after)?.slice(0, 22) || '—'}` : '—') },
      { label: 'النتيجة', render: (e) => badge(e.result) },
      { label: 'السبب', render: (e) => el('span', { class: 'muted', style: 'font-size:11.5px' }, (e.reason || '—').slice(0, 60)) },
    ],
    fetcher: (p) => get(`/api/security/audit?page=${p.page}&pageSize=${p.pageSize}&action=${encodeURIComponent(actionI.value)}&actor=${encodeURIComponent(actorI.value)}&result=${resultS.value}`),
    pageSize: 20,
  });
  root.appendChild(table);
}
async function verifyChain(root) {
  const r = await get('/api/security/audit/verify');
  toast(`فحص السلسلة: ${r.chain.valid ? 'سليمة ✓ (' + r.chain.entries + ' قيداً)' : 'تالفة عند seq ' + r.chain.brokenAt + '!'}`, r.chain.valid ? 'ok' : 'err');
}

// ================= الإعدادات =================
async function settings(root) {
  root.appendChild(pageHead('إعدادات المنظومة', 'كل تغيير: قيمة قبل/بعد + وصف التأثير + الصاحب + السبب + سجل القيم السابقة — المفاتيح المحمية لا تُعدل'));
  const { categories, protectedKeys } = await get('/api/settings');
  const LABELS = { general: 'عام', regional: 'اللغة والمنطقة', finance: 'العملات والدفع', subscriptions: 'الاشتراكات', platform_policies: 'سياسات المنصة', security: 'الأمان', ops: 'التشغيل والصيانة', integrations: 'الربط الخارجي' };
  for (const [cat, items] of Object.entries(categories)) {
    root.appendChild(el('div', { class: 'card', style: 'margin-bottom:14px' },
      el('h3', {}, LABELS[cat] || cat),
      items.map(s => el('div', { class: 'flag-row' },
        el('div', { style: 'flex:1' },
          el('div', { class: 'dir-ltr', style: 'font-family:var(--mono);font-size:12.5px;font-weight:700' }, s.key, s.protected ? el('span', { class: 'bdg b-gold', style: 'margin-inline-start:8px' }, 'محمية') : null),
          el('div', { style: 'font-size:12px;color:var(--text3)' }, s.descriptionAr),
          el('div', { class: 'muted', style: 'font-size:11.5px;margin-top:3px' }, `القيمة الحالية: ${el('span', {}).textContent = JSON.stringify(s.value)}`)),
        s.protected ? el('span', { class: 'muted', style: 'font-size:11px' }, 'لا تُعدل عبر الواجهة') : el('button', { class: 'btn xs', onclick: () => editSetting(s) }, 'تعديل موثق')))));
  }
}
function editSetting(s) {
  const isBool = typeof s.value === 'boolean';
  const isList = Array.isArray(s.value);
  const inp = isBool ? el('div', { class: `switch ${s.value ? 'on' : ''}` }) : el('input', { value: isList ? s.value.join(', ') : String(s.value), class: isList ? 'dir-ltr' : '' });
  const w = openModal(el('div', { class: 'modal' },
    el('h2', {}, `تعديل إعداد: ${s.key}`),
    el('div', { class: 'm-sub' }, s.descriptionAr),
    el('div', { class: 'confirm-reason' }, el('label', {}, 'القيمة الحالية'), el('div', { class: 'dir-ltr', style: 'font-family:var(--mono);font-size:12px' }, JSON.stringify(s.value))),
    el('label', { class: 'field' }, el('span', {}, 'القيمة الجديدة' + (isList ? ' (فواصل)' : '')), inp),
    el('div', { class: 'm-actions' },
      el('button', { class: 'btn primary', onclick: () => confirmSensitive({
        title: `تأكيد تعديل الإعداد ${s.key}`, subtitle: 'عملية حساسة — تُحفظ في history وتسجّل في التدقيق', reauth: true,
        onConfirm: async (reason) => {
          let value;
          if (isBool) value = inp.classList.contains('on');
          else if (isList) value = inp.value.split(',').map(x => x.trim()).filter(Boolean);
          else { try { value = JSON.parse(inp.value); } catch { value = inp.value; } }
          const j = await fetch(`/api/settings/${s.key}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() }, credentials: 'same-origin', body: JSON.stringify({ value, reason }) }).then(r => r.json());
          if (j.message) throw new Error(j.message);
          toast('حُدث الإعداد وسُجل مع القيم السابقة'); w.close(); location.reload();
        } }) }, 'متابعة بالتأكيد الأمني'),
      el('button', { class: 'btn ghost', onclick: () => w.close() }, 'إلغاء'))));
}

export const routes = { content, apps, flags, security, logins, audit, settings };
