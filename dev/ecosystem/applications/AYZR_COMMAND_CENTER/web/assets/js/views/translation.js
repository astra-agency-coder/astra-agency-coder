'use strict';
/** مركز الترجمة والتوطين (Translation & Localization Center) — المواصفة قسم 11.
 * تفعيل اللغات + المزود + القاموس + الطابور + المراجعة اليدوية + الإحصاءات والحدود + محاكاة الأعطال.
 * النص الأصلي لا يُعدل من هنا أبداً — التعديل يقتصر على نسخ الترجمة مع تدقيق كامل. */
import { get, post, getCsrf } from '../api.js';
import { el, badge, fmtDate, fmtDateOnly, fmtNum, kvGrid, toast, confirmSensitive } from '../ui.js';

function pageHead(title, sub) { return el('div', { class: 'page-head' }, el('div', {}, el('h1', { class: 'page-title' }, title), sub ? el('div', { class: 'page-sub' }, sub) : null)); }
const CSRF = () => getCsrf();
const CSRFH = () => ({ 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF() });
async function api(method, path, body) {
  const r = await fetch(path, { method, headers: CSRFH(), credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || `HTTP ${r.status}`);
  return j;
}

async function translationCenter(root) {
  root.appendChild(pageHead('مركز الترجمة والتوطين', 'المحلل يكتب بالعربية فقط — كل مستخدم يقرأ بلغته. البيانات المالية والتداولية لا تدخل الترجمة أبداً (فصل الـpayload المنظم)'));
  const tabsDef = [['overview', 'النظرة والطابور'], ['settings', 'اللغات والمزود'], ['glossary', 'قاموس المصطلحات'], ['contents', 'المحتوى والترجمات'], ['jobs', 'الوظائف الفاشلة']];
  const bar = el('div', { class: 'tabs' });
  const box = el('div', {});
  let active = 'overview';
  for (const [id, label] of tabsDef) {
    const t = el('div', { class: `tab ${id === 'overview' ? 'active' : ''}`, onclick: () => { bar.querySelectorAll('.tab').forEach(x => x.classList.remove('active')); t.classList.add('active'); active = id; render().catch(e => toast(e.message, 'warn')); } }, label);
    bar.appendChild(t);
  }
  root.appendChild(bar); root.appendChild(box);

  const reqReason = (title, impact, confirmLabel, fn, danger = false) => confirmSensitive({
    title, subtitle: 'سيُسجل الإجراء في سلسلة التدقيق قبل/بعد', impact, requireReason: true, reauth: false, danger, confirmLabel,
    onConfirm: async (reason) => { await fn(reason); },
  });

  async function render() {
    box.innerHTML = '';
    if (active === 'overview') await renderOverview();
    else if (active === 'settings') await renderSettings();
    else if (active === 'glossary') await renderGlossary();
    else if (active === 'contents') await renderContents();
    else await renderJobs();
  }

  // ---------- النظرة والطابور ----------
  async function renderOverview() {
    let stats;
    try { ({ stats } = await get('/api/translation/stats')); }
    catch (e) { box.appendChild(el('div', { class: 'card' }, el('h3', {}, 'الربط بـBackend المركزي'), el('div', { style: 'color:var(--warn,#e0a030)' }, e.message || 'تعذر الوصول'), el('div', { class: 'cap', style: 'margin-top:6px' }, 'تُضبط وصلة الخادم المركزي من إعدادات خادم اللوحة (AYZR_CENTRAL_API_URL) — لا بيانات وهمية في هذه اللوحة'))); return; }
    box.appendChild(el('div', { class: 'cards' },
      card('محتويات قيد التوطين', fmtNum(stats.contents)),
      card('ترجمات مكتملة', fmtNum(stats.translationsCompleted)),
      card('ترجمات جزئية (builtin)', fmtNum(stats.partial || 0), stats.partial ? 'warn' : ''),
      card('بحاجة مراجعة', fmtNum(stats.needsReview), stats.needsReview ? 'warn' : ''),
      card('زمن المعالجة المتوسط', `${fmtNum(stats.avgProcessingMs || 0)} ms`),
      card('أحرف اليوم / الحد', `${fmtNum(stats.usage.todayChars)} / ${fmtNum(stats.usage.dailyCharCap)}`),
    ));
    const q = stats.queue;
    box.appendChild(el('div', { class: 'card' },
      el('h3', {}, 'قائمة انتظار الترجمة ', badge(`المزود: ${stats.provider}`, stats.provider === 'builtin' ? 'warn' : '')),
      kvGrid([['في الطابور', q.queued], ['قيد المعالجة', q.processing], ['بانتظار إعادة محاولة', q.retry_wait], ['فاشلة', q.failed], ['مكتملة', q.completed], ['إجمالي الأحرف المترجمة', fmtNum(stats.usage.totalChars)], ['إجمالي الطلبات', fmtNum(stats.usage.totalRequests)], ['اللغات المفعّلة', stats.languages.join(' • ').toUpperCase()]]),
      q.failed ? el('div', { class: 'm-actions' }, el('button', { class: 'btn primary sm', onclick: () => reqReason('إعادة جدولة الوظائف الفاشلة', 'تُعاد الوظائف الفاشلة كلها إلى الطابور', 'إعادة الجدولة', async (reason) => { const j = await api('POST', '/api/translation/requeue_failed', { reason }); toast(`أعيدت جدولة ${j.requeued} وظيفة`); render(); }) }, '↻ إعادة جدولة الفاشلة')) : null,
      el('div', { class: 'extra', style: 'margin-top:8px;font-size:11px;color:var(--text3)' },
        'تجاوز حد الإنفاق اليومي يجمّد الطابور مؤقتاً (لا يفشل الوظائف) — تستأنف تلقائياً في اليوم التالي. محاكاة الأعطال من تبويب «اللغات والمزود» لاختبار سلوك الفشل.'),
    ));
    function card(label, value, cls) { return el('div', { class: `card stat ${cls || ''}` }, el('div', { class: 'stat-value' }, value), el('div', { class: 'cap' }, label)); }
  }

  // ---------- اللغات والمزود ----------
  async function renderSettings() {
    const { settings: s } = await get('/api/translation/settings');
    const langBoxes = ['en', 'tr'].map(l => {
      const on = s.languages.includes(l);
      const sw = el('div', { class: `lang-box ${on ? 'on' : ''}`, onclick: () => sw.classList.toggle('on') },
        el('div', { class: 'lang-name' }, l === 'en' ? 'English (en)' : 'Türkçe (tr)'),
        el('div', { class: 'cap' }, on ? 'مفعّلة' : 'معطّلة'));
      sw.dataset.lang = l; sw.dataset.on = on ? '1' : '';
      return sw;
    });
    const providerSel = el('select', { class: 'input' }, ...['auto', 'zai-cli', 'openai-compatible', 'builtin'].map(p =>
      el('option', { value: p, ...(s.provider === p ? { selected: '' } : {}) }, { auto: 'تلقائي (الأفضل المتاح)', 'zai-cli': 'z-ai CLI على الخادم (جودة عالية)', 'openai-compatible': 'واجهة متوافقة OpenAI', builtin: 'قاموس مدمج (بلا شبكة — ترجمة محدودة)' }[p])));
    // حالة توفر حقيقية (فحص فعلي على الخادم) + اختبار اتصال حي لكل مزود
    const avail = s.providerAvailability || {};
    const availRow = el('div', {}, ...['zai-cli', 'openai-compatible', 'builtin'].map(n => {
      const a = avail[n] || {};
      const state = a.available === true ? 'متاح ✓' : a.available === false ? 'غير متاح ✗' : 'لم يُفحص بعد';
      const detail = a.error ? ` — ${a.error}` : (a.version ? ` — ${a.version}` : (a.detail ? ` — ${a.detail}` : ''));
      return el('div', { style: 'display:flex;gap:8px;align-items:center;margin-bottom:4px' },
        el('span', { class: 'cap', style: 'min-width:150px' }, n),
        el('span', { class: 'cap' }, state + detail),
        el('button', { class: 'btn ghost sm', onclick: async () => {
          toast('جارٍ اختبار الاتصال فعلياً…');
          try { const { test } = await post(`/api/translation/providers/${n}/test`, { reason: 'اختبار اتصال مزود الترجمة (فحص حقيقي)' }); toast(test.ok ? `متاح ✓ — ${test.latencyMs}ms — عينة: ${test.sample}` : `فشل: ${test.error}`, test.ok ? 'ok' : 'warn'); render(); }
          catch (e) { toast(e.message, 'warn'); }
        } }, 'اختبار اتصال'));
    }));
    box.appendChild(el('div', { class: 'card' }, el('h3', {}, 'حالة المزودين (فحص فعلي)'), availRow));
    const simSel = el('select', { class: 'input' }, ...['none', 'outage', 'numeric_mismatch'].map(v =>
      el('option', { value: v, ...(s.simulation === v ? { selected: '' } : {}) }, { none: 'لا شيء (طبيعي)', outage: 'محاكاة انقطاع المزود', numeric_mismatch: 'محاكاة تشويه الأرقام' }[v])));
    const capInp = el('input', { class: 'input', type: 'number', value: s.dailyCharCap, min: 1000 });
    const modelInp = el('input', { class: 'input', value: s.model || '' });
    box.appendChild(el('div', { class: 'card' },
      el('h3', {}, 'اللغات الرسمية'),
      el('div', { class: 'extra', style: 'font-size:12px;color:var(--text2)' }, 'العربية هي لغة المصدر دائماً (المحلل يكتب بها). تفعيل/إيقاف اللغات الهدف:', el('div', { style: 'display:flex;gap:10px;margin-top:8px' }, ...langBoxes)),
      el('h3', { style: 'margin-top:14px' }, 'مزود الترجمة'),
      kvGrid([['مفتاح openai-compatible من البيئة', s.providerKeyConfigured['openai-compatible'] ? 'مهيأ ✓' : 'غير مهيأ'], ['أمر z-ai على الخادم', s.providerKeyConfigured['zai-cli'] ? 'متاح ✓' : 'غير متاح']]),
      kvGrid([['المزود', providerSel], ['نموذج', modelInp], ['حد الإنفاق اليومي (أحرف)', capInp], ['محاكاة أعطال (اختبار الفشل)', simSel]]),
      el('div', { class: 'm-actions' },
        el('button', { class: 'btn primary', onclick: () => reqReason('حفظ إعدادات التوطين', 'يغيّر مزود الترجمة واللغات المفعّلة والحدود — بلا إعادة بناء للتطبيقات', 'حفظ ومتابعة', async (reason) => {
          const languages = langBoxes.filter(b => b.classList.contains('on') || (b.dataset.on === '1' && !b.classList.contains('on') === false)).map(b => b.dataset.lang);
          const picked = langBoxes.filter(b => b.classList.contains('on')).map(b => b.dataset.lang);
          await api('PUT', '/api/translation/settings', { enabled: true, languages: picked.length ? picked : ['en'], provider: providerSel.value, model: modelInp.value, dailyCharCap: Number(capInp.value), simulation: simSel.value, reason });
          toast('حُدثت إعدادات التوطين وسُجلت'); render();
        }) }, 'حفظ الإعدادات (عملية حساسة')),
      el('div', { class: 'extra', style: 'font-size:11px;color:var(--text3);margin-top:6px' }, 'المفاتيح لا تُخزن هنا أبداً — من بيئة الخادم: TRANSLATE_API_BASE / TRANSLATE_API_KEY / TRANSLATE_MODEL')),
    );
  }

  // ---------- القاموس ----------
  async function renderGlossary() {
    const { terms, source } = await get('/api/translation/glossary');
    const search = el('input', { class: 'input', placeholder: 'بحث بالعربية…', oninput: () => renderRows(search.value) });
    const rows = el('div', {});
    box.appendChild(el('div', { class: 'card' },
      el('h3', {}, 'قاموس المصطلحات ', badge(source === 'custom' ? 'مخصص (معدّل)' : 'الافتراضي المدمج')),
      el('div', { class: 'extra', style: 'font-size:12px;color:var(--text2)' }, 'المصطلح يُستبدل حرفياً في الترجمة المدمجة، ويُمرر للمزود الذكي كتوجيه مصطلحي. الأرقام لا تُمس أبداً.'),
      el('div', { class: 'm-actions', style: 'display:flex;gap:8px' }, search,
        el('button', { class: 'btn primary sm', onclick: () => termModal(null) }, '＋ مصطلح جديد'))),
      rows);
    renderRows('');
    function renderRows(f) {
      rows.innerHTML = '';
      const list = terms.filter(t => !f || (t.ar || '').includes(f));
      for (const t of list.slice(0, 60)) {
        const btnEdit = el('button', { class: 'btn ghost sm', onclick: () => termModal(t) }, 'تعديل');
        const btnDelete = el('button', { class: 'btn ghost sm', onclick: () => reqReason('حذف مصطلح', `يعود المصطلح «${t.ar}» إلى الافتراضي المدمج`, 'حذف', async (reason) => {
          await api('DELETE', `/api/translation/glossary?key=${encodeURIComponent(t.ar)}&reason=${encodeURIComponent(reason)}`);
          toast('حُذف المصطلح وسُجل'); render();
        }, true) }, 'حذف');
        const right = el('div', { style: 'display:flex;gap:6px' }, btnEdit, btnDelete);
        const left = el('div', {}, el('b', {}, t.ar), el('span', { class: 'cap' }, ` → ${t.en} • ${t.tr}`), t.cat ? el('span', { class: 'cap' }, ` (${t.cat})`) : null);
        const row = el('div', { style: 'display:flex;justify-content:space-between;gap:10px;align-items:center' }, left, right);
        const cardEl = el('div', { class: 'card', style: 'margin-bottom:8px' }, row);
        rows.appendChild(cardEl);
      }
      if (!list.length) rows.appendChild(el('div', { class: 'sr-empty' }, 'لا مصطلحات مطابقة'));
    }
    function termModal(t) {
      const ar = el('input', { class: 'input', value: t?.ar || '', placeholder: 'العربية (المفتاح)' });
      const en = el('input', { class: 'input', value: t?.en || '', placeholder: 'English' });
      const tr = el('input', { class: 'input', value: t?.tr || '', placeholder: 'Türkçe' });
      const w = el('div', { class: 'overlay', onclick: (e) => { if (e.target === w) w.remove(); } },
        el('div', { class: 'modal' },
          el('h3', {}, t ? 'تعديل مصطلح' : 'إضافة مصطلح'),
          ar, en, tr,
          el('div', { class: 'm-actions' },
            el('button', { class: 'btn primary', onclick: () => confirmSensitive({
              title: t ? 'تعديل مصطلح في القاموس' : 'إضافة مصطلح للقاموس',
              impact: 'يؤثر في الترجمات الجديدة فقط — لا يغيّر ترجمات محفوظة', requireReason: true, confirmLabel: 'حفظ',
              onConfirm: async (reason) => {
                await api('PUT', '/api/translation/glossary', { term: { ar: ar.value.trim(), en: en.value.trim(), tr: tr.value.trim(), cat: t?.cat || 'custom' }, reason });
                toast('حُفظ المصطلح وسُجل'); w.remove(); render();
              } }) }, 'حفظ'),
            el('button', { class: 'btn ghost', onclick: () => w.remove() }, 'إلغاء'))));
      document.body.appendChild(w);
    }
  }

  // ---------- المحتوى والترجمات ----------
  async function renderContents() {
    const r = await get('/api/translation/translations?page_size=50');
    box.appendChild(el('div', { class: 'page-sub' }, `${r.total} محتوى — اضغط للمراجعة وتعديل الترجمة يدوياً (النص الأصلي مقفل)`));
    for (const it of r.items) {
      const trBadges = Object.entries(it.translations).map(([l, t]) => el('span', { class: 'cap' }, `${l.toUpperCase()}: `, badge(t.status === 'completed' ? 'مكتملة' : t.status === 'partial' ? 'جزئية (قاموس)' : t.status === 'needs_review' ? 'بحاجة مراجعة' : t.status === 'rejected' ? 'مرفوضة' : t.status, t.status === 'completed' ? '' : 'warn'), t.numericCheck && t.numericCheck !== 'pass' ? badge('أرقام/رموز!', 'warn') : null, ' '));
      box.appendChild(el('div', { class: 'card', style: 'margin-bottom:8px' },
        el('h3', {}, `${it.type} `, badge(`v${it.version}`), el('span', { class: 'cap' }, ` ${it.contentId}`)),
        el('div', { style: 'font-size:13px;color:var(--text2)' }, `الأصل: ${it.preview}`),
        el('div', { style: 'margin-top:6px' }, ...trBadges),
        el('div', { class: 'm-actions' }, el('button', { class: 'btn ghost sm', onclick: () => contentModal(it.contentId) }, 'مراجعة وتعديل'))));
    }
    if (!r.items.length) box.appendChild(el('div', { class: 'sr-empty' }, 'لا محتوى مترجم بعد — انشر توصية أو رسالة من تطبيق المحلل'));
    async function contentModal(id) {
      const { content, jobs } = await get(`/api/translation/translations/${id}`);
      const rows = [];
      rows.push(el('div', { class: 'card' }, el('h3', {}, 'النص الأصلي (مقفل — لا يُعدل أبداً)'), el('div', { style: 'white-space:pre-wrap;font-size:13px' }, content.sourceText), el('div', { class: 'cap' }, `الإصدار v${content.version} • ${content.type}`)));
      for (const [lang, t] of Object.entries(content.translations)) {
        const inp = el('textarea', { class: 'input', rows: 3 }, t.text || '');
        rows.push(el('div', { class: 'card' },
          el('h3', {}, `ترجمة ${lang.toUpperCase()} `, badge(t.status === 'completed' ? 'مكتملة' : t.status === 'partial' ? 'جزئية (قاموس مدمج — لا تُعرض للمستخدمين)' : t.status === 'rejected' ? 'مرفوضة — بانتظار إعادة الترجمة' : 'بحاجة مراجعة', t.status === 'completed' ? '' : 'warn'), el('span', { class: 'cap' }, ` ${t.provider} • ${fmtDateOnly(t.translatedAt)} • زمن ${t.durationMs || 0}ms${t.coverage != null ? ` • تغطية القاموس ${Math.round(t.coverage * 100)}%` : ''}${t.reviewedBy ? ` • راجعها ${t.reviewedBy}` : ''}${t.numericCheck && t.numericCheck !== 'pass' ? ` • فحص: ${t.numericCheck}` : ''}`)),
          el('div', { class: 'cap', style: 'margin-bottom:4px' }, 'النص الأصلي مقفل هنا — تعديل الأصل من مسار تحرير المحتوى الأصلي وبصلاحياته'),
          inp,
          el('div', { class: 'm-actions' },
            el('button', { class: 'btn primary sm', onclick: () => confirmSensitive({
              title: `اعتماد/تعديل ترجمة ${lang.toUpperCase()}`,
              impact: 'تُعرض للمستخدمين فوراً — يتحقق الخادم من مطابقة الأرقام والرموز المحمية تلقائياً', requireReason: true, confirmLabel: 'اعتماد',
              onConfirm: async (reason) => { await api('PUT', `/api/translation/translations/${id}/${lang}`, { text: inp.value, reason }); toast('اعتُمدت الترجمة وسُجلت'); w.remove(); render(); } }) }, 'اعتماد التعديل'),
            el('button', { class: 'btn ghost sm', onclick: () => confirmSensitive({
              title: `رفض ترجمة ${lang.toUpperCase()} وإعادة المحاولة`,
              impact: 'تُرفض النسخة الحالية وتُعاد الترجمة بمزود الإعدادات — الأصل العربي يُعرض مؤقتاً', requireReason: true, confirmLabel: 'رفض وإعادة',
              onConfirm: async (reason) => { await api('POST', `/api/translation/translations/${id}/${lang}/reject`, { reason }); toast('رُفضت وأعيدت للطابور'); w.remove(); render(); } }) }, 'رفض وإعادة ترجمة'),
            el('button', { class: 'btn ghost sm', onclick: () => confirmSensitive({
              title: `إعادة ترجمة ${lang.toUpperCase()}`,
              impact: 'تُنشأ وظيفة جديدة للإصدار الحالي', requireReason: true, confirmLabel: 'إعادة ترجمة',
              onConfirm: async (reason) => { await api('POST', `/api/translation/translations/${id}/${lang}/retranslate`, { reason }); toast('أعيدت للطابور'); w.remove(); render(); } }) }, 'إعادة ترجمة'))));
      }
      if (jobs.length) rows.push(el('div', { class: 'card' }, el('h3', {}, 'وظائف الترجمة'), ...jobs.map(j => el('div', { class: 'cap' }, `${j.targetLanguage.toUpperCase()} — ${j.status} (محاولات: ${j.retryCount})${j.errorMessage ? ` — ${j.errorMessage}` : ''}`))));
      const w = el('div', { class: 'overlay', onclick: (e) => { if (e.target === w) w.remove(); } }, el('div', { class: 'modal', style: 'max-width:720px' }, ...rows, el('div', { class: 'm-actions' }, el('button', { class: 'btn ghost', onclick: () => w.remove() }, 'إغلاق'))));
      document.body.appendChild(w);
    }
  }

  // ---------- الوظائف الفاشلة ----------
  async function renderJobs() {
    const page = await get('/api/translation/jobs?status=failed&page_size=30');
    box.appendChild(el('div', { class: 'page-sub' }, `${page.total} وظيفة فاشلة — راجع السبب ثم أعد المحاولة (فشل المزود لا يوقف النشر ولا يفقد الأصل)`));
    for (const j of page.items) {
      box.appendChild(el('div', { class: 'card', style: 'margin-bottom:8px' },
        el('h3', {}, `${j.contentType} → ${j.targetLanguage.toUpperCase()} `, badge(j.status, 'warn'), el('span', { class: 'cap' }, ` ${j.contentId} • محاولات ${j.retryCount}`)),
        j.errorMessage ? el('div', { class: 'extra', style: 'font-size:12px;color:var(--warn,#e0a030)' }, j.errorMessage) : null,
        el('div', { class: 'extra', style: 'font-size:11px;color:var(--text3)' }, `فشلت: ${j.errorMessage || '—'} • وقت الفشل: ${fmtDateOnly(j.completedAt || j.createdAt)} • المزود: ${j.provider || '—'}`),
        el('div', { class: 'm-actions' },
          el('button', { class: 'btn primary sm', onclick: () => reqReason('إعادة محاولة وظيفة ترجمة', 'تُعاد الوظيفة إلى الطابور بمزود الإعدادات الحالي', 'إعادة المحاولة', async (reason) => {
            await api('POST', `/api/translation/jobs/${j.id}/retry`, { reason }); toast('أعيدت الوظيفة للطابور'); render();
          }) }, '↻ إعادة المحاولة'),
          el('button', { class: 'btn ghost sm', onclick: () => reqReason('إلغاء وظيفة ترجمة', 'تُلغى الوظيفة نهائياً ولا تعاد — النص الأصلي يبقى معروضاً للمستخدمين', 'إلغاء', async (reason) => {
            await api('POST', `/api/translation/jobs/${j.id}/cancel`, { reason }); toast('أُلغيت الوظيفة وسُجل'); render();
          }, true) }, 'إلغاء'))));
    }
    if (!page.items.length) box.appendChild(el('div', { class: 'sr-empty' }, 'لا وظائف فاشلة — الطابور سليم'));
  }

  await render().catch(e => toast(e.message, 'warn'));
}

export const routes = { translation: translationCenter };
