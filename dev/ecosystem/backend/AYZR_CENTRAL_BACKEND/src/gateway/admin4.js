'use strict';
/**
 * بوابة الإدارة — الجزء الرابع: إدارة الإعلانات/البانرات (CRUD + جدولة + استهداف + تحليلات ظهور/نقرات)
 * وإدارة إخلاء المسؤولية (إصدار نسخة جديدة + إحصائيات الموافقة + سجل الإصدارات).
 * الروابط تُدقَّق من الخادم: مسارات داخلية آمنة أو HTTPS فقط — لا JavaScript URIs ولا Open Redirect.
 */
'use strict';

const { ok, fail, paginate } = require('../core/http');
const { nowIso } = require('./common');
const { adminSessions, adminPerms } = require('./admin');
const { validateAdDestination, validateTelegramUsername, validateWhatsAppPhone } = require('../core/validate');

module.exports = async (ctx) => {
  const { req, res, p, q, store, audit, body, notify } = ctx;
  const ip = ctx.ip, ua = req.headers['user-agent'] || '';
  const mutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);
  if (!p.startsWith('/api/ads') && !p.startsWith('/api/disclaimer') && !p.startsWith('/api/support/channels') && !p.startsWith('/api/translation')) return null;
  const sidRaw = ctx.sid || null;
  const sess = sidRaw ? adminSessions.get(sidRaw) : null;
  const account = sess ? store.data.accounts.find(a => a.id === sess.accountId) : null;
  if (!account) return null;
  const hasPerm = (perm) => { const perms = adminPerms(account); return perms.includes('*') || perms.includes(perm); };
  const requirePerms = (perms) => {
    if (!perms.some(x => hasPerm(x))) return fail(res, 403, 'forbidden', { required: perms });
    return null;
  };
  const requireSensitive = () => {
    if (!sess.elevatedUntil || sess.elevatedUntil < Date.now()) return fail(res, 428, 'reauth_required', { elevationMinutes: 5 });
    if (mutating && (!body.reason || String(body.reason).trim().length < 10)) return fail(res, 400, 'reason_required', { minReasonLength: 10 });
    return null;
  };
  const A = (extra) => ({ actorType: 'admin', actorId: account.id, actorName: account.username, ip, ua, app: 'admin', ...extra });

  // ================= Advertisement Management =================
  const DEST_KINDS = ['internal_route', 'website_url', 'deep_link', 'custom_https'];

  // رفع صورة البانر (قسم 7.6): dataURI فقط — فحص MIME/حجم، بلا ملفات تنفيذية
  if (p === '/api/ads/banners/upload' && req.method === 'POST') {
    const denied = requirePerms(['admin.ads']); if (denied) return denied;
    const m = /^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data_uri || ''));
    if (!m) return fail(res, 400, 'invalid_image', { allowed: ['image/png', 'image/jpeg', 'image/webp'], maxKB: 1500 });
    const buf = Buffer.from(m[3], 'base64');
    if (buf.length > 1500 * 1024) return fail(res, 413, 'image_too_large', { maxKB: 1500 });
    if (buf.length < 128) return fail(res, 400, 'image_too_small');
    const fs = require('fs');
    const path = require('path');
    const dir = path.join(__dirname, '..', '..', 'data', 'uploads');
    fs.mkdirSync(dir, { recursive: true });
    const ext = m[1].split('/')[1] === 'jpeg' ? 'jpg' : m[1].split('/')[1];
    const fn = 'bn-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6) + '.' + ext;
    fs.writeFileSync(path.join(dir, fn), buf);
    audit({ ...A({ action: 'ads.banner_upload', targetType: 'banner_asset', targetId: fn, result: 'success', reason: body.reason || 'رفع صورة بانر' }) });
    return ok(res, { url: '/uploads/' + fn, bytes: buf.length, mime: m[1], note: 'تُخدم من /uploads/ عبر nginx أو البوابة — سياسة تنظيف للملفات غير المستخدمة موثقة في الدليل' });
  }

  // تحليلات البنرات (قسم 7.5): ظهور/نقرات/CTR حسب اللغة والخطة والمنصة + سجل التعديلات
  if (p === '/api/ads/banners/analytics' && req.method === 'GET') {
    const denied = requirePerms(['admin.ads']); if (denied) return denied;
    const events = store.data.adEvents || [];
    const agg = {};
    for (const e of events) {
      const a = agg[e.bannerId] = agg[e.bannerId] || { impressions: 0, uniqueUsers: new Set(), clicks: 0, byLang: {}, byPlatform: {} };
      if (e.kind === 'impression') { a.impressions++; if (e.userId) a.uniqueUsers.add(e.userId); a.byLang[e.lang || '?'] = (a.byLang[e.lang || '?'] || 0) + 1; a.byPlatform[e.platform || '?'] = (a.byPlatform[e.platform || '?'] || 0) + 1; }
      if (e.kind === 'click') a.clicks++;
    }
    const items = store.data.banners.map(b => {
      const a = agg[b.id] || { impressions: 0, uniqueUsers: new Set(), clicks: 0, byLang: {}, byPlatform: {} };
      return {
        bannerId: b.id, name: b.name, status: b.status,
        impressions: a.impressions, uniqueImpressions: a.uniqueUsers.size, clicks: a.clicks,
        ctr: a.impressions ? +((a.clicks / a.impressions) * 100).toFixed(2) : 0,
        byLang: a.byLang, byPlatform: a.byPlatform,
        history: b.history || [],
      };
    });
    return ok(res, { items, window: 'كل الأحداث المحفوظة (آخر 20000 حدث)' });
  }

  if (p === '/api/ads/banners' && req.method === 'GET') {
    const denied = requirePerms(['admin.ads']); if (denied) return denied;
    let list = store.data.banners.slice();
    const status = q.get('status'); if (status && status !== 'all') list = list.filter(b => b.status === status);
    return ok(res, paginate(list.map(b => ({ ...b, impressions: store.data.adEvents.filter(e => e.bannerId === b.id && e.kind === 'impression').length, clicks: store.data.adEvents.filter(e => e.bannerId === b.id && e.kind === 'click').length })), q, 30));
  }

  if (p === '/api/ads/banners' && req.method === 'POST') {
    const denied = requirePerms(['admin.ads']); if (denied) return denied;
    if (!body.name || !body.title) return fail(res, 400, 'name_and_title_required');
    const ctaKind = DEST_KINDS.includes(body.ctaKind) ? body.ctaKind : 'internal_route';
    const dest = validateAdDestination(ctaKind, body.ctaRoute);
    if (!dest.ok) return fail(res, 400, dest.error, { kind: ctaKind, rule: 'internal_route: /path • website_url/custom_https: https:// فقط • deep_link: ayzr:// أو https://ayzr.app/' });
    const audience = ['all', 'free', 'pro', 'vip'].includes(body.audience) ? body.audience : 'all';
    const platform = ['all', 'android', 'ios'].includes(body.platform) ? body.platform : 'all';
    const i18nObj = (v) => (v && typeof v === 'object') ? { ar: String(v.ar || '').slice(0, 200), en: String(v.en || '').slice(0, 200), tr: String(v.tr || '').slice(0, 200) } : null;
    const rec = {
      id: store.nextId('bn', 3), name: String(body.name).slice(0, 60), title: String(body.title).slice(0, 120),
      title_i18n: i18nObj(body.title_i18n), subtitle_i18n: i18nObj(body.subtitle_i18n), cta_label_i18n: i18nObj(body.cta_label_i18n),
      subtitle: String(body.subtitle || '').slice(0, 200), imageUrl: String(body.imageUrl || '').startsWith('https://') ? body.imageUrl : null,
      ctaLabel: String(body.ctaLabel || '').slice(0, 40) || null, ctaRoute: dest.value, ctaKind,
      type: ['image_only', 'image_title', 'image_title_subtitle', 'image_title_subtitle_button', 'text_card'].includes(body.type) ? body.type : 'image_title_subtitle_button',
      status: body.status === 'active' ? 'active' : 'draft',
      order: parseInt(body.order, 10) || (store.data.banners.length + 1),
      priority: Math.max(0, Math.min(10, parseInt(body.priority, 10) || 0)),
      positions: Array.isArray(body.positions) ? body.positions.slice(0, 6).map(x => String(x).slice(0, 30)) : [],
      schedule: { start: body.start || null, end: body.end || null },
      targeting: { audience, platform, language: String(body.language || 'ar').slice(0, 5), tiers: Array.isArray(body.tiers) ? body.tiers.filter(t => ['all', 'free', 'pro', 'vip', 'guest'].includes(t)).slice(0, 5) : [], languages: Array.isArray(body.languages) ? body.languages.filter(l => ['ar', 'en', 'tr'].includes(l)).slice(0, 3) : [] },
      createdAt: nowIso(), createdBy: account.displayName, history: [{ at: nowIso(), by: account.username, action: 'create' }],
    };
    store.data.banners.push(rec); store.save();
    audit({ ...A({ action: 'ads.banner_create', targetType: 'banner', targetId: rec.id, targetName: rec.title, reason: body.reason, after: { status: rec.status, audience, platform, ctaKind } }) });
    return ok(res, { banner: rec });
  }

  const bnMatch = p.match(/^\/api\/ads\/banners\/([^/]+)$/);
  if (bnMatch && req.method === 'PATCH') {
    // (يضاف سجل التعديل أسفل في نهاية الكتلة)
    const denied = requirePerms(['admin.ads']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen; // تفعيل/تعطيل/جدولة = عمليات مؤثرة على المستخدمين
    const b = store.data.banners.find(x => x.id === bnMatch[1]);
    if (!b) return fail(res, 404, 'banner_not_found');
    const before = { status: b.status, order: b.order, schedule: b.schedule };
    if (body.status !== undefined && ['active', 'draft', 'archived', 'hidden'].includes(body.status)) b.status = body.status;
    if (body.order !== undefined) b.order = parseInt(body.order, 10) || b.order;
    if (body.schedule) b.schedule = { start: body.schedule.start || null, end: body.schedule.end || null };
    if (body.title !== undefined) b.title = String(body.title).slice(0, 120);
    if (body.subtitle !== undefined) b.subtitle = String(body.subtitle).slice(0, 200);
    if (body.ctaLabel !== undefined) b.ctaLabel = String(body.ctaLabel).slice(0, 40);
    if (body.ctaRoute !== undefined) { const dest = validateAdDestination(b.ctaKind, body.ctaRoute); if (!dest.ok) return fail(res, 400, dest.error); b.ctaRoute = dest.value; }
    b.updatedAt = nowIso(); b.updatedBy = account.displayName;
    store.save();
    audit({ ...A({ action: 'ads.banner_update', targetType: 'banner', targetId: b.id, targetName: b.title, reason: body.reason, before, after: { status: b.status, schedule: b.schedule, order: b.order } }) });
    return ok(res, { banner: b });
  }

  if (p === '/api/ads/analytics' && req.method === 'GET') {
    const denied = requirePerms(['admin.ads']); if (denied) return denied;
    const banners = store.data.banners.map(b => {
      const evs = store.data.adEvents.filter(e => e.bannerId === b.id);
      const impressions = evs.filter(e => e.kind === 'impression').length;
      const clicks = evs.filter(e => e.kind === 'click').length;
      const byPlatform = {};
      for (const e of evs) { byPlatform[e.platform] = byPlatform[e.platform] || { platform: e.platform, impressions: 0, clicks: 0 }; byPlatform[e.platform][e.kind === 'impression' ? 'impressions' : 'clicks']++; }
      const userIds = new Set(evs.map(e => e.userId));
      const byPlan = {};
      for (const uid of userIds) { const t = store.data.users.find(u => u.id === uid)?.tier || 'free'; byPlan[t] = byPlan[t] || { plan: t, users: 0 }; byPlan[t].users++; }
      return { bannerId: b.id, name: b.name, status: b.status, impressions, clicks, ctr: impressions ? Math.round((clicks / impressions) * 1000) / 10 : null, byPlatform: Object.values(byPlatform), byPlan: Object.values(byPlan), note: 'CTR من الأحداث المسجلة فقط — الظهور يعتمد على إرسال التطبيق للحدث' };
    });
    return ok(res, { items: banners, totals: { impressions: banners.reduce((a, b) => a + b.impressions, 0), clicks: banners.reduce((a, b) => a + b.clicks, 0) } });
  }

  // ================= Disclaimer Management =================
  if (p === '/api/disclaimer/versions' && req.method === 'GET') {
    const denied = requirePerms(['admin.disclaimer', 'admin.read']); if (denied) return denied;
    const items = store.data.disclaimerVersions.map(v => ({ ...v, consents: store.data.consents.filter(c => c.version === v.version).length }));
    return ok(res, { items });
  }
  if (p === '/api/disclaimer/versions' && req.method === 'POST') {
    const denied = requirePerms(['admin.disclaimer']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen; // إصدار نسخة موافقة جديدة = عملية حساسة
    if (!body.version || !/^\d+\.\d+\.\d+$/.test(String(body.version))) return fail(res, 400, 'version_invalid', { rule: 'semver: 1.2.3' });
    if (!body.textAr || String(body.textAr).length < 50) return fail(res, 400, 'text_required', { minLength: 50 });
    if (store.data.disclaimerVersions.some(v => v.version === String(body.version))) return fail(res, 409, 'version_exists');
    const rec = { version: String(body.version), active: true, textAr: String(body.textAr).slice(0, 4000), textEn: body.textEn ? String(body.textEn).slice(0, 4000) : null, createdAt: nowIso(), createdBy: account.displayName };
    store.data.disclaimerVersions.forEach(v => (v.active = false));
    store.data.disclaimerVersions.push(rec); store.save();
    audit({ ...A({ action: 'disclaimer.version_publish', targetType: 'disclaimer_version', targetId: rec.version, reason: body.reason, after: { active: true, textLen: rec.textAr.length } }) });
    return ok(res, { version: rec, note: 'التطبيقات ستطلب الموافقة على النسخة الجديدة عند أول دخول للتوصيات' });
  }
  if (p === '/api/disclaimer/stats' && req.method === 'GET') {
    const denied = requirePerms(['admin.disclaimer', 'admin.read']); if (denied) return denied;
    const byVersion = store.data.disclaimerVersions.map(v => ({ version: v.version, active: v.active, consents: store.data.consents.filter(c => c.version === v.version).length }));
    const total = store.data.consents.length;
    const users = store.data.users.length;
    return ok(res, { byVersion, totalConsents: total, coverage: users ? Math.round((store.data.consents.filter(c => c.version === (store.data.disclaimerVersions.find(v => v.active)?.version)).length / users) * 100) : 0, note: 'التغطية = نسبة المستخدمين الموافقين على النسخة النشطة' });
  }

  // ================= Support Channels (إدارة) =================
  if (p === '/api/support/channels' && req.method === 'GET') {
    const denied = requirePerms(['admin.channels', 'admin.read']); if (denied) return denied;
    return ok(res, { channels: store.data.supportChannels, validation: { telegram: 'username 4-31 حرفاً يبدأ بحرف', whatsapp: 'E.164 مع رمز الدولة' } });
  }
  if (p === '/api/support/channels' && req.method === 'PATCH') {
    const denied = requirePerms(['admin.channels']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen; // تغيير قنوات الدعم يظهر في شاشة الدخول والملف — عملية حساسة
    const ch = store.data.supportChannels;
    const before = JSON.parse(JSON.stringify(ch));
    if (body.telegram !== undefined) {
      if (body.telegram.enabled !== undefined) ch.telegram.enabled = !!body.telegram.enabled;
      if (body.telegram.username !== undefined) {
        const v = validateTelegramUsername(body.telegram.username);
        if (!v.ok) return fail(res, 400, v.error, { rule: 'مثال صحيح: ayzr_support — يُبنى الرابط https://t.me/USERNAME' });
        ch.telegram.username = v.username;
      }
    }
    if (body.whatsapp !== undefined) {
      if (body.whatsapp.enabled !== undefined) ch.whatsapp.enabled = !!body.whatsapp.enabled;
      if (body.whatsapp.phone !== undefined) {
        if (!String(body.whatsapp.phone).trim().startsWith('+')) return fail(res, 400, 'whatsapp_invalid', { rule: 'أدخل الرقم مع رمز الدولة بصيغة E.164: +9665XXXXXXXX — يُبنى الرابط https://wa.me/9665XXXXXXXX' });
        const v = validateWhatsAppPhone(body.whatsapp.phone);
        if (!v.ok) return fail(res, 400, v.error);
        ch.whatsapp.phoneE164 = v.phoneE164;
      }
    }
    if (Array.isArray(body.order)) ch.order = body.order.filter(k => ['telegram', 'whatsapp'].includes(k));
    if (body.helperTextAr !== undefined) ch.helperTextAr = String(body.helperTextAr).slice(0, 300);
    ch.updatedAt = nowIso(); ch.updatedBy = account.displayName;
    store.save();
    audit({ ...A({ action: 'channels.update', targetType: 'support_channels', reason: body.reason, before, after: ch }) });
    return ok(res, { channels: ch });
  }


  // ================= Translation & Localization Center (المواصفة قسم 11) =================
  const loc = require('../modules/localization/service');
const provider = require('../modules/localization/provider');
  const canReview = () => requirePerms(['translations.manage', 'translations.review']);
  const canManage = () => requirePerms(['translations.manage']);

  if (p === '/api/translation/settings' && req.method === 'GET') {
    const denied = canReview(); if (denied) return denied;
    const s = loc.settings();
    // حالة توفر حقيقية من فحص فعلي (كاش 60ث) — بلا افتراضات ثابتة (تصحيح F3)
    provider.probeAvailability('zai-cli').then(() => { });
    return ok(res, { settings: { enabled: s.enabled, languages: s.languages, defaultSource: s.defaultSource, provider: s.provider, model: s.model, dailyCharCap: s.dailyCharCap, simulation: s.simulation, providerAvailability: provider.availabilitySnapshot(['zai-cli', 'openai-compatible', 'builtin', 'test-complete']) } });
  }
  if (p === '/api/translation/settings' && req.method === 'PUT') {
    const denied = canManage(); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const s = loc.settings();
    const before = { enabled: s.enabled, languages: [...s.languages], provider: s.provider, model: s.model, dailyCharCap: s.dailyCharCap };
    if (body.enabled !== undefined) s.enabled = !!body.enabled;
    if (Array.isArray(body.languages)) {
      const langs = body.languages.map(String).map(x => x.slice(0, 2).toLowerCase()).filter(l => ['en', 'tr'].includes(l));
      if (!langs.length) return fail(res, 400, 'languages_required');
      s.languages = [...new Set(langs)];
    }
    if (body.provider !== undefined) {
      if (!['auto', 'zai-cli', 'openai-compatible', 'builtin', 'test-complete'].includes(body.provider)) return fail(res, 400, 'provider_invalid', { allowed: ['auto', 'zai-cli', 'openai-compatible', 'builtin', 'test-complete'] });
      s.provider = body.provider;
    }
    if (body.model !== undefined) s.model = String(body.model).slice(0, 60);
    if (body.dailyCharCap !== undefined) { const n = Number(body.dailyCharCap); if (!isFinite(n) || n < 1000) return fail(res, 400, 'cap_invalid', { min: 1000 }); s.dailyCharCap = Math.round(n); }
    if (body.simulation !== undefined) {
      if (!['none', 'outage', 'numeric_mismatch', 'empty_result'].includes(body.simulation)) return fail(res, 400, 'simulation_invalid', { allowed: ['none', 'outage', 'numeric_mismatch', 'empty_result'] });
      s.simulation = body.simulation;
    }
    store.save();
    audit({ ...A({ action: 'translation.settings', targetType: 'translate_settings', reason: body.reason, before, after: { enabled: s.enabled, languages: s.languages, provider: s.provider, model: s.model, dailyCharCap: s.dailyCharCap } }) });
    return ok(res, { settings: s });
  }
  if (p === '/api/translation/glossary' && req.method === 'GET') {
    const denied = canReview(); if (denied) return denied;
    const g = loc.glossaryList();
    return ok(res, { terms: Array.isArray(g) ? g : require('../modules/localization/glossary').DEFAULT_TERMS, source: Array.isArray(g) ? 'custom' : 'default' });
  }
  if (p === '/api/translation/glossary' && req.method === 'PUT') {
    const denied = canManage(); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const t = body.term || {};
    const ar = String(t.ar || '').trim(); const en = String(t.en || '').trim(); const tr = String(t.tr || '').trim();
    if (!ar || (!en && !tr)) return fail(res, 400, 'term_required');
    if (!store.data.glossary) store.data.glossary = [...require('../modules/localization/glossary').DEFAULT_TERMS.map(x => ({ ...x }))];
    const existing = store.data.glossary.find(x => x.ar === ar);
    const before = existing ? { ...existing } : null;
    if (existing) { if (en) existing.en = en; if (tr) existing.tr = tr; }
    else store.data.glossary.push({ ar, en, tr, cat: String(t.cat || 'custom') });
    store.save();
    audit({ ...A({ action: 'translation.glossary_upsert', targetType: 'glossary_term', targetId: ar, reason: body.reason, before, after: existing || { ar, en, tr } }) });
    return ok(res, { ok: true, size: store.data.glossary.length });
  }
  if (p === '/api/translation/glossary' && req.method === 'DELETE') {
    const denied = canManage(); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const key = q.get('key') || '';
    if (!store.data.glossary || !store.data.glossary.find(x => x.ar === key)) return fail(res, 404, 'term_not_found');
    const before = store.data.glossary.find(x => x.ar === key);
    store.data.glossary = store.data.glossary.filter(x => x.ar !== key);
    store.save();
    audit({ ...A({ action: 'translation.glossary_delete', targetType: 'glossary_term', targetId: key, reason: body.reason || q.get('reason') || '', before, after: null }) });
    return ok(res, { ok: true });
  }
  if (p === '/api/translation/jobs' && req.method === 'GET') {
    const denied = canReview(); if (denied) return denied;
    const st = q.get('status');
    let jobs = store.data.translationJobs || [];
    if (st) jobs = jobs.filter(j => j.status === st);
    const page = paginate(jobs, q, 30);
    return ok(res, { items: page.items, page: page.page, total: page.total });
  }
  const tjRetry = p.match(/^\/api\/translation\/jobs\/([^/]+)\/retry$/);
  if (tjRetry && req.method === 'POST') {
    const denied = canManage(); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const j = (store.data.translationJobs || []).find(x => x.id === tjRetry[1]);
    if (!j) return fail(res, 404, 'job_not_found');
    if (j.status !== 'failed') return fail(res, 409, 'job_not_failed');
    const before = { status: j.status, retryCount: j.retryCount };
    j.status = 'queued'; j.retryCount = 0; j.nextAttemptAt = null; j.errorMessage = null;
    store.save();
    audit({ ...A({ action: 'translation.job_retry', targetType: 'translation_job', targetId: j.id, reason: body.reason, before, after: { status: 'queued' } }) });
    return ok(res, { job: j });
  }
  if (p === '/api/translation/requeue_failed' && req.method === 'POST') {
    const denied = canManage(); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    let n = 0;
    for (const j of store.data.translationJobs || []) if (j.status === 'failed') { j.status = 'queued'; j.retryCount = 0; j.nextAttemptAt = null; j.errorMessage = null; n++; }
    store.save();
    audit({ ...A({ action: 'translation.requeue_failed', targetType: 'translation_jobs', reason: body.reason, after: { requeued: n } }) });
    return ok(res, { requeued: n });
  }
  if (p === '/api/translation/translations' && req.method === 'GET') {
    const denied = canReview(); if (denied) return denied;
    const lang = q.get('lang');
    let rows = Object.values(store.data.contentTranslations || {});
    const page = paginate(rows, q, 30);
    return ok(res, {
      items: page.items.map(r => ({
        contentId: r.contentId, type: r.type, version: r.version, sourceLang: r.sourceLang,
        preview: String(r.sourceText || '').slice(0, 120), createdAt: r.createdAt, updatedAt: r.updatedAt,
        translations: Object.fromEntries(Object.entries(r.translations).filter(([l]) => !lang || l === lang).map(([l, t]) => [l, { status: t.status, provider: t.provider, numericCheck: t.numericCheck, preview: String(t.text || '').slice(0, 120), translatedAt: t.translatedAt, reviewedAt: t.reviewedAt }])),
      })), page: page.page, total: page.total,
    });
  }
  const trDetail = p.match(/^\/api\/translation\/translations\/([^/]+)$/);
  if (trDetail && req.method === 'GET') {
    const denied = canReview(); if (denied) return denied;
    const r = (store.data.contentTranslations || {})[trDetail[1]];
    if (!r) return fail(res, 404, 'not_found');
    return ok(res, { content: r, jobs: (store.data.translationJobs || []).filter(j => j.contentId === r.contentId) });
  }
  const trEdit = p.match(/^\/api\/translation\/translations\/([^/]+)\/([a-z]{2})$/);
  if (trEdit && req.method === 'PUT') {
    const denied = canReview(); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const r = (store.data.contentTranslations || {})[trEdit[1]];
    if (!r) return fail(res, 404, 'not_found');
    const lang = trEdit[2];
    if (lang === r.sourceLang) return fail(res, 400, 'cannot_edit_source');
    const text = String(body.text || '').trim();
    if (!text) return fail(res, 400, 'text_required');
    const before = r.translations[lang] ? { status: r.translations[lang].status, text: r.translations[lang].text } : null;
    const { numbersMatch } = require('../modules/localization/glossary');
    r.translations[lang] = {
      text, version: r.version, status: numbersMatch(r.sourceText, text) ? 'completed' : 'needs_review',
      provider: 'manual', modelVersion: 'manual-review', chars: text.length,
      translatedAt: r.translations[lang]?.translatedAt || new Date().toISOString(),
      reviewedAt: new Date().toISOString(), reviewedBy: account.username,
      numericCheck: numbersMatch(r.sourceText, text) ? 'pass' : 'mismatch',
    };
    store.save();
    audit({ ...A({ action: 'translation.manual_edit', targetType: 'content_translation', targetId: `${r.contentId}:${lang}`, reason: body.reason, before, after: { status: r.translations[lang].status } }) });
    return ok(res, { translation: r.translations[lang] });
  }
  const provTest = p.match(/^\/api\/translation\/providers\/([a-z-]+)\/test$/);
  if (provTest && req.method === 'POST') {
    const denied = canManage(); if (denied) return denied;
    const name = provTest[1];
    if (!['auto', 'zai-cli', 'openai-compatible', 'builtin', 'test-complete'].includes(name)) return fail(res, 400, 'provider_invalid');
    // فحص اتصال حقيقي: عينة ترجمة فعلية + الزمن + سبب الفشل إن وجد — لا ادعاء توفر
    const res1 = await provider.testConnection(name, process.env, loc.glossaryList());
    audit({ ...A({ action: 'translation.provider_test', targetType: 'translation_provider', targetId: name, after: { ok: res1.ok, latencyMs: res1.latencyMs, error: res1.error || null }, reason: body.reason || 'اختبار اتصال مزود الترجمة من لوحة المالك' }) });
    return ok(res, { test: res1 });
  }
  const jobCancel = p.match(/^\/api\/translation\/jobs\/([^/]+)\/cancel$/);
  if (jobCancel && req.method === 'POST') {
    const denied = canManage(); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const r = loc.cancelJob(jobCancel[1]);
    if (!r.ok) return fail(res, r.reason === 'job_not_found' ? 404 : 409, r.reason);
    audit({ ...A({ action: 'translation.job_cancel', targetType: 'translation_job', targetId: jobCancel[1], reason: body.reason, after: { status: 'cancelled' } }) });
    return ok(res, { job: r.job });
  }
  const trReject = p.match(/^\/api\/translation\/translations\/([^/]+)\/([a-z]{2})\/(reject|retranslate)$/);
  if (trReject && req.method === 'POST') {
    const denied = canReview(); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const [, cid, lang, op] = trReject;
    const r = op === 'reject' ? loc.rejectTranslation(cid, lang) : loc.retranslate(cid, lang);
    if (!r.ok) return fail(res, r.reason === 'translation_not_found' ? 404 : 409, r.reason);
    audit({ ...A({ action: `translation.${op}`, targetType: 'content_translation', targetId: `${cid}:${lang}`, reason: body.reason, after: r }) });
    return ok(res, r);
  }
  if (p === '/api/translation/stats' && req.method === 'GET') {
    const denied = canReview(); if (denied) return denied;
    return ok(res, { stats: loc.stats() });
  }

  return null;
};
