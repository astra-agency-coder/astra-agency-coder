'use strict';
/**
 * Growth & Content — شاشة موحدة في Command Center متصلة حياً بالـBackend المركزي:
 *  تبويب الضيوف وربط الحسابات · تبويب AI Analysis · تبويب CMS (مقالات/أخبار/روابط).
 * البنرات تُدار من تبويب الإعلانات القائم (/api/ads). بلا بيانات وهمية — كل قراءة من الخادم المركزي.
 */
import { get, post, put, toast, el, fmtNum, fmtDateOnly } from './api.js';

export function renderGrowth(box, refresh) {
  box.innerHTML = '';
  const tabs = el('div', { class: 'tabs' },
    el('button', { class: 'btn ghost sm on', 'data-t': 'guests', onclick: () => show('guests') }, 'الضيوف والربط'),
    el('button', { class: 'btn ghost sm', 'data-t': 'ai', onclick: () => show('ai') }, 'AI Analysis'),
    el('button', { class: 'btn ghost sm', 'data-t': 'cms', onclick: () => show('cms') }, 'محتوى الموقع (CMS)'));
  const body = el('div', {});
  box.appendChild(tabs); box.appendChild(body);

  async function show(tab) {
    tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    body.innerHTML = '<div class="cap">جارٍ الجلب من الخادم المركزي…</div>';
    try {
      if (tab === 'guests') await renderGuests();
      else if (tab === 'ai') await renderAI();
      else await renderCMS();
    } catch (e) {
      body.innerHTML = el('div', { class: 'card' },
        el('h3', {}, 'الربط بـBackend المركزي'),
        el('div', { style: 'color:var(--warn,#e0a030)' }, e.message || 'تعذر الوصول'),
        el('div', { class: 'cap', style: 'margin-top:6px' }, 'تُضبط وصلة الخادم المركزي من إعدادات خادم اللوحة (AYZR_CENTRAL_API_URL) — لا بيانات وهمية')).outerHTML;
    }
  }

  async function renderGuests() {
    const { j } = ((r) => ({ status: r.status, j: r }))(await get('/api/guests/overview'));
    body.innerHTML = '';
    body.appendChild(el('div', { class: 'cards' },
      card('إجمالي جلسات الضيوف', fmtNum(j.guestsTotal)),
      card('جلسات نشطة', fmtNum(j.active)),
      card('حسابات مربوطة', fmtNum(j.linked)),
      card('معدل التحويل', fmtNum(j.conversionRate) + '%')));
    const langs = el('div', { class: 'card', style: 'margin-top:12px' }, el('h3', {}, 'اللغات'),
      el('div', { class: 'row', style: 'margin-top:8px' }, Object.entries(j.byLanguage || {}).map(([l, n]) => el('span', { class: 'cap' }, `${l.toUpperCase()}: ${n} `))));
    body.appendChild(langs);
    const tbl = el('table', {},
      el('thead', {}, el('tr', {}, ['المعرف', 'اللغة', 'الحالة', 'مربوط', 'أُنشئ'].map(h => el('th', {}, h)))),
      el('tbody', {}, (j.recent || []).map(g => el('tr', {},
        el('td', {}, g.id), el('td', {}, (g.language || '').toUpperCase()),
        el('td', {}, g.state), el('td', {}, g.linked ? '✓' : '—'),
        el('td', {}, fmtDateOnly(g.createdAt))))));
    body.appendChild(el('div', { class: 'card', style: 'margin-top:12px' }, el('h3', {}, 'أحدث الجلسات'), tbl));
  }

  async function renderAI() {
    const st = await get('/api/ai-admin/overview');
    body.innerHTML = '';
    body.appendChild(el('div', { class: 'cards' },
      card('تحليلات منشورة', fmtNum(st.published)),
      card('جاهزة للمراجعة', fmtNum(st.ready)),
      card('فاشلة', fmtNum(st.failed), st.failed ? 'warn' : ''),
      card('مرفوضة', fmtNum(st.rejected))));
    const gd = st.goldData || {};
    body.appendChild(el('div', { class: 'card', style: 'margin-top:12px' },
      el('h3', {}, 'بيانات الذهب'),
      el('div', { class: 'cap' }, `المصدر: ${gd.provider || '—'} · آخر مزامنة: ${fmtDateOnly(gd.lastSync?.at)} · جودة: ${gd.lastSync?.quality || '—'}`)));
    const list = await get('/api/ai-admin/analyses');
    body.appendChild(el('div', { class: 'card', style: 'margin-top:12px' },
      el('h3', {}, 'أحدث التحليلات'),
      el('table', {},
        el('thead', {}, el('tr', {}, ['المحلل', 'الحالة', 'العمق', 'المزود', 'الحداثة', 'التاريخ'].map(h => el('th', {}, h)))),
        el('tbody', {}, (list.items || []).map(x => el('tr', {},
          el('td', {}, x.analyst || '—'), el('td', {}, x.status), el('td', {}, x.depth || '—'),
          el('td', {}, x.provider || '—'), el('td', {}, x.freshness || '—'), el('td', {}, fmtDateOnly(x.createdAt))))))));
  }

  async function renderCMS() {
    const { cms } = await get('/api/cms/summary');
    body.innerHTML = '';
    // روابط التطبيقات والويب
    const linksCard = el('div', { class: 'card' }, el('h3', {}, 'روابط التحميل وWeb'),
      el('div', { class: 'grid g2', style: 'margin-top:10px' },
        ['android', 'ios', 'userWeb'].map(k => {
          const inp = el('input', { value: (cms.links?.[k === 'userWeb' ? 'userWeb' : 'apps']?.[k] || ''), placeholder: 'https://…' });
          inp.dataset.k = k;
          return el('div', {}, el('label', { class: 'cap' }, k), inp);
        }),
        el('button', { class: 'btn primary sm', onclick: async () => {
          const vals = {}; linksCard.querySelectorAll('input').forEach(i => { vals[i.dataset.k] = i.value; });
          try { await put('/api/cms/links', { android: vals.android, ios: vals.ios, userWeb: vals.userWeb, reason: 'تحديث روابط الموقع من لوحة المالك' }); toast('حُفظت الروابط وسارية فوراً على الموقع'); }
          catch (e) { toast(e.message || 'فشل الحفظ', 'warn'); }
        } }, 'حفظ الروابط')));
    body.appendChild(linksCard);
    // المقالات: إنشاء مسودة + نشر/إيقاف
    const artTitleAr = el('input', { placeholder: 'العنوان (عربي)' });
    const artTitleEn = el('input', { placeholder: 'Title (English)' });
    const artTitleTr = el('input', { placeholder: 'Başlık (Türkçe)' });
    const artBodyAr = el('textarea', { rows: 3, placeholder: 'النص (عربي) — المحتوى التعليمي مفتوح للزوار' });
    const artCat = el('select', {}, ['education', 'glossary', 'market', 'news'].map(c => el('option', { value: c }, c)));
    const artCard = el('div', { class: 'card', style: 'margin-top:12px' }, el('h3', {}, 'مقال جديد (Draft → Publish)'),
      el('div', { class: 'grid g3', style: 'margin-top:10px' }, artTitleAr, artTitleEn, artTitleTr),
      el('div', { style: 'margin-top:8px' }, artBodyAr),
      el('div', { class: 'row', style: 'margin-top:8px' }, artCat,
        el('button', { class: 'btn primary sm', onclick: async () => {
          try {
            await post('/api/cms/articles', { title: { ar: artTitleAr.value, en: artTitleEn.value, tr: artTitleTr.value }, body: { ar: artBodyAr.value }, category: artCat.value, reason: 'إنشاء مقال من لوحة المالك' });
            toast('أُنشئت المسودة — انشرها من القائمة'); show('cms');
          } catch (e) { toast(e.message || 'فشل الإنشاء', 'warn'); }
        } }, 'إنشاء مسودة')));
    body.appendChild(artCard);
    const tbl = el('table', {},
      el('thead', {}, el('tr', {}, ['المقال', 'الحالة', 'تاريخ النشر', 'إجراء'].map(h => el('th', {}, h)))),
      el('tbody', {}, (cms.articles || []).map(a => el('tr', {},
        el('td', {}, (a.title?.ar || a.title?.en || a.id).slice(0, 40)), el('td', {}, a.status),
        el('td', {}, fmtDateOnly(a.publishedAt)),
        el('td', {}, el('span', {},
          el('button', { class: 'btn ghost sm', onclick: async () => {
            try { await post(`/api/cms/articles/${a.id}/${a.status === 'published' ? 'unpublish' : 'publish'}`, { reason: 'تغيير حالة النشر من لوحة المالك' }); toast('تم'); show('cms'); }
            catch (e) { toast(e.message, 'warn'); }
          } }, a.status === 'published' ? 'إيقاف' : 'نشر'),
          ' ',
          el('button', { class: 'btn ghost sm', onclick: async () => {
            const when = prompt('موعد النشر المجدول (ISO مثل 2026-01-15T09:00Z):');
            if (!when) return;
            try { await post(`/api/cms/articles/${a.id}/schedule`, { scheduledAt: when, reason: 'جدولة نشر مقال من لوحة المالك' }); toast('سُجلت الجدولة — يُنشر تلقائياً عند الموعد'); show('cms'); }
            catch (e) { toast(e.message || 'فشل الجدولة', 'warn'); }
          } }, 'جدولة')))))));
    body.appendChild(el('div', { class: 'card', style: 'margin-top:12px' }, el('h3', {}, 'المقالات'), tbl));
    // محرر مشاهد Experience AYZR — يظهر فوراً بالموقع دون إعادة بناء
    const sc = await get('/api/cms/showcase');
    const sceneRows = (sc.scenes || []).map((s, i) => {
      const mk = (field, val) => el('input', { value: val || '', placeholder: field, 'data-i': i, 'data-f': field });
      return el('div', { style: 'border-top:1px solid var(--line,#233264);padding:8px 0' },
        el('div', { class: 'cap' }, `المشهد ${i + 1} — الترتيب حسب الموقع في القائمة`),
        el('div', { class: 'grid g3', style: 'margin-top:6px' }, mk('kicker_ar', s.kicker?.ar), mk('kicker_en', s.kicker?.en), mk('kicker_tr', s.kicker?.tr)),
        el('div', { class: 'grid g3', style: 'margin-top:6px' }, mk('title_ar', s.title?.ar), mk('title_en', s.title?.en), mk('title_tr', s.title?.tr)),
        el('div', { class: 'grid g3', style: 'margin-top:6px' }, mk('text_ar', s.text?.ar), mk('text_en', s.text?.en), mk('text_tr', s.text?.tr)),
        el('input', { value: s.image || '', placeholder: 'image (https:// أو /public/…)', 'data-i': i, 'data-f': 'image', style: 'margin-top:6px' }));
    });
    body.appendChild(el('div', { class: 'card', style: 'margin-top:12px' }, el('h3', {}, 'مشاهد Experience AYZR (عرض التطبيق)'),
      el('div', { class: 'cap', style: 'margin-top:4px' }, 'النصوص ×3 لغات — الصور المسماحة تظهر فوراً في قسم الهاتف ثلاثي الأبعاد'),
      sceneRows.length ? sceneRows : el('div', { class: 'cap' }, 'لا مشاهد محفوظة — الموقع يستخدم الافتراضية'),
      el('button', { class: 'btn primary sm', style: 'margin-top:10px', onclick: async () => {
        const inputs = [...body.querySelectorAll('[data-f]')];
        const scenes = (sc.scenes || []).map((s, i) => ({ ...s }));
        inputs.forEach(inp => {
          const i = +inp.dataset.i, f = inp.dataset.f;
          if (!scenes[i]) scenes[i] = {};
          if (f.endsWith('_ar') || f.endsWith('_en') || f.endsWith('_tr')) {
            const base = f.split('_')[0], lg = f.split('_')[1];
            scenes[i][base] = { ...(scenes[i][base] || {}), [lg]: inp.value };
          } else scenes[i][f] = inp.value;
        });
        try { await put('/api/cms/showcase', { scenes, reason: 'تحديث مشاهد عرض التطبيق من لوحة المالك' }); toast('حُفظت المشاهد — ظاهرة فوراً بالموقع'); show('cms'); }
        catch (e) { toast(e.message || 'فشل الحفظ', 'warn'); }
      } }, 'حفظ المشاهد')));

    body.appendChild(el('div', { class: 'card', style: 'margin-top:12px' }, el('h3', {}, 'الأخبار'),
      el('table', {},
        el('thead', {}, el('tr', {}, ['الخبر', 'الحالة', 'التاريخ'].map(h => el('th', {}, h)))),
        el('tbody', {}, (cms.news || []).map(n => el('tr', {},
          el('td', {}, (n.title?.ar || n.title?.en || n.id).slice(0, 44)), el('td', {}, n.status), el('td', {}, fmtDateOnly(n.publishedAt))))))));
  }

  function card(title, val, cls) {
    return el('div', { class: 'card ' + (cls || '') }, el('div', { class: 'cap' }, title), el('div', { style: 'font-size:26px;font-weight:800;margin-top:4px' }, String(val)));
  }
  show('guests');
}

export const routes = { growth: { render: (box, refresh) => renderGrowth(box, refresh) } };
