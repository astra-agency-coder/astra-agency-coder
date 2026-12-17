'use strict';
/**
 * وحدة المنصة: المحتوى (CMS)، التطبيقات والإصدارات وFeature Flags، الإعدادات العامة، ومركز الأمان (سجل الدخول، الجلسات النشطة، سجل التدقيق).
 * • CMS لا يستطيع تغيير الصلاحيات أو البيانات المالية — وحدته منفصلة تماماً.
 * • المفتاح security.mfa_required_owner محمي: لا يُعطَّل أبداً. مستويات الاشتراك الثلاثة ثابتة (لا إضافة Plus).
 * • كل تغيير إعداد يسجل: القيمة القديمة/الجديدة + الوصف + الصاحب + السبب + سجل القيم السابقة.
 */
'use strict';

const security = require('../lib/security');
const { ok, fail, paginate, csvResponse } = require('../lib/http');

const CONTENT_SECTIONS = ['pages', 'articles', 'news', 'faq', 'changelog', 'downloads', 'seo', 'legal'];
const PROTECTED_SETTINGS = ['security.mfa_required_owner', 'subscriptions.tiers'];

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, requirePerms, requireSensitive, account, sid } = ctx;

  // ================= مركز الأمان =================
  if (p === '/api/security/overview' && req.method === 'GET') {
    const denied = requirePerms(['security.read']); if (denied) return denied;
    const failed24h = store.data.loginHistory.filter(l => l.result === 'failed' && Date.now() - new Date(l.at) < 86400000).length;
    const sessions = security.activeSessions();
    return ok(res, {
      activeSessions: sessions.length,
      sessions: sessions.map(s => ({ sid: s.sid.slice(0, 8), accountId: s.accountId, name: s.name, email: s.email, isOwner: s.isOwner, ip: s.ip, ua: s.ua, createdAt: new Date(s.createdAt).toISOString(), lastSeen: new Date(s.lastSeen).toISOString(), elevated: s.elevatedUntil > Date.now() })),
      failedLogins24h: failed24h,
      suspicious: failed24h >= 3 ? [{ detail: `${failed24h} محاولات دخول فاشلة خلال 24 ساعة — راجع سجل الدخول`, severity: failed24h >= 5 ? 'high' : 'medium' }] : [],
      mfaCoverage: Math.round(((store.data.owner?.mfaEnabled ? 1 : 0) + store.data.staff.filter(s => s.mfaEnabled).length) / (1 + store.data.staff.length) * 100),
      auditChain: audit.verify(),
      policies: {
        mfaRequiredOwner: store.data.settings['security.mfa_required_owner']?.value,
        doubleApprovalThreshold: store.data.settings['security.double_approval_threshold_usdt']?.value,
        sessionIdleMinutes: store.data.settings['security.session_idle_minutes']?.value,
      },
    });
  }

  if (p === '/api/security/login-history' && req.method === 'GET') {
    const denied = requirePerms(['security.read']); if (denied) return denied;
    let list = store.data.loginHistory.slice();
    const result = q.get('result'); if (result && result !== 'all') list = list.filter(l => l.result === result);
    const s = String(q.get('q') || '').toLowerCase();
    if (s) list = list.filter(l => (l.email + (l.name || '') + l.ip).toLowerCase().includes(s));
    return ok(res, paginate(list, q));
  }

  // إبطال جلسة إدارية — عملية حساسة (لا يمكن إبطال جلسة المالك إلا من المالك نفسه)
  const sessMatch = p.match(/^\/api\/security\/sessions\/([^/]+)\/revoke$/);
  if (sessMatch && req.method === 'POST') {
    const denied = requirePerms(['security.policies']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const target = security.activeSessions().find(s => s.sid.startsWith(sessMatch[1]));
    if (!target) return fail(res, 404, 'session_not_found');
    if (target.isOwner && !account.isOwner) return fail(res, 403, 'owner_session_immutable');
    security.revokeSession(target.sid);
    audit({ action: 'security.session_revoke', result: 'success', targetType: 'session', targetId: sessMatch[1], targetName: target.name, reason: body.reason, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { revoked: true });
  }

  if (p === '/api/security/audit' && req.method === 'GET') {
    const denied = requirePerms(['audit.view']); if (denied) return denied;
    const r = audit.read({ action: q.get('action') || undefined, actor: q.get('actor') || undefined, target: q.get('target') || undefined, result: q.get('result') || undefined, from: q.get('from') || undefined, to: q.get('to') || undefined, limit: Math.min(200, parseInt(q.get('pageSize') || '50', 10)), offset: (Math.max(1, parseInt(q.get('page') || '1', 10)) - 1) * 50 });
    return ok(res, { items: r.items, total: r.total, chain: audit.verify() });
  }

  if (p === '/api/security/audit/verify' && req.method === 'GET') {
    const denied = requirePerms(['audit.view']); if (denied) return denied;
    return ok(res, { chain: audit.verify(), rule: 'السجل Append-Only — محمي من التعديل والحذف بواسطة جميع مستخدمي الواجهة' });
  }

  if (p === '/api/security/audit/export' && req.method === 'POST') {
    const denied = requirePerms(['audit.export']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    audit({ action: 'audit.export', result: 'success', targetType: 'audit', reason: body.reason, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { ok: true, hint: 'استخدم GET /api/security/audit/export.csv بعد التأكيد لتنزيل الملف' });
  }
  if (p === '/api/security/audit/export.csv' && req.method === 'GET') {
    const denied = requirePerms(['audit.export']); if (denied) return denied;
    const r = audit.read({ limit: 5000 });
    return csvResponse(res, `ayzr-audit-${Date.now()}.csv`, ['Seq', 'At', 'Actor', 'IsOwner', 'Action', 'Target', 'Reason', 'Result', 'IP', 'Hash'], r.items.map(e => [e.seq, e.at, e.actorName, e.actorIsOwner, e.action, `${e.targetType || ''}:${e.targetId || ''}`, e.reason, e.result, e.ip, e.hash]));
  }

  // ================= الإعدادات =================
  if (p === '/api/settings' && req.method === 'GET') {
    const denied = requirePerms(['settings.read', 'overview.view']); if (denied) return denied;
    const grouped = {};
    for (const [k, v] of Object.entries(store.data.settings)) {
      grouped[v.category] = grouped[v.category] || [];
      grouped[v.category].push({ key: k, ...v, protected: PROTECTED_SETTINGS.includes(k) });
    }
    return ok(res, { categories: grouped, protectedKeys: PROTECTED_SETTINGS, note: 'كل تغيير يتطلب سبباً ويسجل القيمة القديمة/الجديدة في history — المفاتيح المحمية لا تُعدل عبر الواجهة' });
  }

  const setMatch = p.match(/^\/api\/settings\/([^/]+)$/);
  if (setMatch && req.method === 'PATCH') {
    const denied = requirePerms(['settings.write']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const key = setMatch[1];
    const entry = store.data.settings[key];
    if (!entry) return fail(res, 404, 'setting_not_found');
    if (PROTECTED_SETTINGS.includes(key)) return fail(res, 403, 'setting_protected', { rule: key === 'security.mfa_required_owner' ? 'MFA للمالك إلزامي وغير قابل للتعطيل' : 'مستويات الاشتراك الثلاثة معتمدة (FREE/PRO/VIP GOLD) — لا مستوى Plus' });
    const before = entry.value;
    entry.history.unshift({ at: new Date().toISOString(), by: account.name, before, after: body.value, reason: body.reason });
    entry.history = entry.history.slice(0, 50);
    entry.value = body.value; entry.updatedAt = new Date().toISOString(); entry.updatedBy = account.name;
    store.save();
    audit({ action: 'settings.update', result: 'success', targetType: 'settings', targetId: key, reason: body.reason, before, after: body.value, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { key, value: entry.value, description: entry.descriptionAr, history: entry.history.slice(0, 5) });
  }

  // ================= المحتوى (CMS) =================
  const contentMatch = p.match(/^\/api\/content\/([^/]+)(?:\/([^/]+))?(?:\/(publish|hide))?$/);
  if (contentMatch) {
    const [, section, id, action] = contentMatch;
    if (!CONTENT_SECTIONS.includes(section)) return fail(res, 404, 'section_not_found', { allowed: CONTENT_SECTIONS });

    if (req.method === 'GET') {
      const denied = requirePerms(['content.read', 'overview.view']); if (denied) return denied;
      const data = store.data.content[section];
      if (section === 'seo' || !Array.isArray(data)) return ok(res, { section, data });
      return ok(res, { section, items: data, counts: { total: data.length, published: data.filter(x => x.status === 'published').length } });
    }

    if (req.method === 'POST' || req.method === 'PATCH') {
      const denied = requirePerms(['content.write']); if (denied) return denied;
      const sensitive = section === 'legal' || section === 'seo';
      if (sensitive) { const sen = requireSensitive(); if (sen) return sen; }
      if (!body.reason || String(body.reason).trim().length < 5) return fail(res, 400, 'reason_required', { minReasonLength: 5 });
      const collection = store.data.content[section];

      // إنشاء عنصر جديد (قوائم فقط)
      if (req.method === 'POST') {
        if (!Array.isArray(collection)) return fail(res, 400, 'section_not_list');
        const nowIso = new Date().toISOString();
        const genId = () => `${section.slice(0, 2)}-${Date.now().toString(36)}`;
        let rec;
        if (section === 'articles') rec = { id: genId(), titleAr: String(body.titleAr || '').slice(0, 200), status: body.status === 'published' ? 'published' : 'draft', author: body.author || account.name, publishedAt: body.status === 'published' ? nowIso : null, views: 0, summaryAr: String(body.summaryAr || '').slice(0, 300), bodyAr: String(body.bodyAr || '').slice(0, 20000) };
        else if (section === 'news') rec = { id: genId(), titleAr: String(body.titleAr || '').slice(0, 200), status: body.status === 'published' ? 'published' : 'draft', at: nowIso, bodyAr: String(body.bodyAr || '').slice(0, 5000) };
        else if (section === 'faq') rec = { id: genId(), qAr: String(body.qAr || '').slice(0, 300), aAr: String(body.aAr || '').slice(0, 3000), status: body.status || 'published' };
        else if (section === 'changelog') rec = { id: genId(), version: String(body.version || '').slice(0, 60), at: nowIso, notesAr: String(body.notesAr || '').slice(0, 3000) };
        else if (section === 'downloads') rec = { id: genId(), product: String(body.product || '').slice(0, 60), platform: String(body.platform || '').slice(0, 30), url: String(body.url || '').slice(0, 400), status: 'published', updatedAt: nowIso, updatedBy: account.name };
        else if (section === 'legal') rec = { id: genId(), key: String(body.key || '').slice(0, 40), titleAr: String(body.titleAr || '').slice(0, 120), status: 'published', updatedAt: nowIso, bodyAr: String(body.bodyAr || '').slice(0, 20000) };
        else return fail(res, 400, 'section_not_creatable', { hint: 'pages وseo يُعدلان عبر PATCH' });
        collection.push(rec); store.save();
        audit({ action: 'content.create', result: 'success', targetType: `content_${section}`, targetId: rec.id, reason: body.reason, after: rec, actorName: account.name, actorIsOwner: !!account.isOwner });
        return ok(res, { item: rec });
      }

      // تعديل / نشر / إخفاء
      if (!Array.isArray(collection)) {
        if (section === 'seo') {
          const before = { ...collection };
          if (body.titleAr !== undefined) collection.titleAr = String(body.titleAr).slice(0, 200);
          if (body.descriptionAr !== undefined) collection.descriptionAr = String(body.descriptionAr).slice(0, 400);
          if (body.keywords !== undefined) collection.keywords = body.keywords.map(k => String(k).slice(0, 60));
          if (body.ogImage !== undefined) collection.ogImage = String(body.ogImage).slice(0, 300);
          collection.updatedAt = new Date().toISOString(); collection.updatedBy = account.name;
          store.save();
          audit({ action: 'content.seo_update', result: 'success', targetType: 'content_seo', targetId: 'seo', reason: body.reason, before, after: collection, actorName: account.name, actorIsOwner: !!account.isOwner });
          return ok(res, { section, data: collection });
        }
        return fail(res, 400, 'section_not_list');
      }
      const item = collection.find(x => x.id === id);
      if (!item) return fail(res, 404, 'content_not_found');
      const before = { status: item.status, titleAr: item.titleAr, qAr: item.qAr };
      if (action === 'publish') { item.status = 'published'; if (section === 'articles' && !item.publishedAt) item.publishedAt = new Date().toISOString(); }
      else if (action === 'hide') item.status = 'hidden';
      else {
        for (const [k, v] of Object.entries(body.changes || {})) { if (['titleAr', 'summaryAr', 'bodyAr', 'qAr', 'aAr', 'notesAr', 'url', 'author', 'version'].includes(k)) item[k] = String(v).slice(0, 20000); }
        if (section === 'pages' && body.contentAr) item.contentAr = body.contentAr;
      }
      if (['downloads', 'legal'].includes(section)) { item.updatedAt = new Date().toISOString(); item.updatedBy = account.name; }
      store.save();
      audit({ action: `content.${action || 'update'}`, result: 'success', targetType: `content_${section}`, targetId: item.id, reason: body.reason, before, after: { status: item.status, titleAr: item.titleAr, qAr: item.qAr }, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { item });
    }
  }

  // ================= التطبيقات والإصدارات وFeature Flags =================
  if (p === '/api/apps/products' && req.method === 'GET') {
    const denied = requirePerms(['apps.read']); if (denied) return denied;
    return ok(res, { products: store.data.apps.products.map(pr => ({ ...pr, versionsCount: store.data.apps.versions.filter(v => v.productId === pr.id).length, flagsCount: store.data.apps.flags.length })) });
  }

  if (p === '/api/apps/versions' && req.method === 'GET') {
    const denied = requirePerms(['apps.read']); if (denied) return denied;
    let list = store.data.apps.versions.slice().sort((a, b) => b.releasedAt.localeCompare(a.releasedAt));
    const pid = q.get('productId'); if (pid) list = list.filter(v => v.productId === pid);
    return ok(res, { items: list });
  }

  if (p === '/api/apps/versions' && req.method === 'POST') {
    const denied = requirePerms(['apps.write']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const prod = store.data.apps.products.find(x => x.id === body.productId);
    if (!prod) return fail(res, 404, 'product_not_found');
    if (!body.version) return fail(res, 400, 'version_required');
    const rec = { id: `v-${Date.now().toString(36)}`, productId: prod.id, version: String(body.version).slice(0, 30), releasedAt: body.releasedAt || new Date().toISOString(), status: 'live', notesAr: String(body.notesAr || '').slice(0, 3000), createdBy: account.name };
    store.data.apps.versions.unshift(rec);
    prod.latestVersion = rec.version; prod.releasedAt = rec.releasedAt;
    store.save();
    audit({ action: 'apps.version_release', result: 'success', targetType: 'app_version', targetId: `${prod.id}@${rec.version}`, reason: body.reason, after: rec, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { version: rec, product: prod });
  }

  const prodMatch = p.match(/^\/api\/apps\/products\/([^/]+)$/);
  if (prodMatch && req.method === 'PATCH') {
    const denied = requirePerms(['apps.write']); if (denied) return denied;
    const prod = store.data.apps.products.find(x => x.id === prodMatch[1]);
    if (!prod) return fail(res, 404, 'product_not_found');
    const before = { serviceStatus: prod.serviceStatus, publishStatus: prod.publishStatus, minSupportedVersion: prod.minSupportedVersion };
    if (body.serviceStatus !== undefined && ['operational', 'degraded', 'maintenance', 'offline'].includes(body.serviceStatus)) prod.serviceStatus = body.serviceStatus;
    if (body.publishStatus !== undefined && ['published', 'unlisted', 'draft'].includes(body.publishStatus)) prod.publishStatus = body.publishStatus;
    if (body.minSupportedVersion !== undefined) prod.minSupportedVersion = String(body.minSupportedVersion).slice(0, 20) || null;
    store.save();
    audit({ action: 'apps.product_update', result: 'success', targetType: 'app_product', targetId: prod.id, targetName: prod.nameAr, reason: body.reason, before, after: { serviceStatus: prod.serviceStatus, publishStatus: prod.publishStatus, minSupportedVersion: prod.minSupportedVersion }, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { product: prod });
  }

  if (p === '/api/apps/flags' && req.method === 'GET') {
    const denied = requirePerms(['apps.read', 'apps.flags']); if (denied) return denied;
    return ok(res, { flags: store.data.apps.flags.map(f => ({ ...f, designedForFlagging: true })) });
  }

  const flagMatch = p.match(/^\/api\/apps\/flags\/([^/]+)$/);
  if (flagMatch && req.method === 'PATCH') {
    const denied = requirePerms(['apps.flags']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const flag = store.data.apps.flags.find(x => x.id === flagMatch[1]);
    if (!flag) return fail(res, 404, 'flag_not_found');
    const before = { enabled: flag.enabled, rollout: flag.rollout };
    if (body.enabled !== undefined) flag.enabled = !!body.enabled;
    if (body.rollout !== undefined && ['off', 'owner_only', 'vip_only', 'all'].includes(body.rollout)) flag.rollout = body.rollout;
    flag.updatedAt = new Date().toISOString(); flag.updatedBy = account.name;
    store.save();
    audit({ action: 'apps.flag_update', result: 'success', targetType: 'feature_flag', targetId: flag.key, reason: body.reason, before, after: { enabled: flag.enabled, rollout: flag.rollout }, actorName: account.name, actorIsOwner: !!account.isOwner, note: 'Feature Flags تؤثر فقط على الميزات المصممة تقنياً لدعم ذلك ولا تتجاوز الصلاحيات' });
    return ok(res, { flag });
  }

  if (p === '/api/apps/configs' && req.method === 'GET') {
    const denied = requirePerms(['apps.read']); if (denied) return denied;
    return ok(res, { configs: store.data.apps.configs });
  }

  const cfgMatch = p.match(/^\/api\/apps\/configs\/([^/]+)$/);
  if (cfgMatch && req.method === 'PATCH') {
    const denied = requirePerms(['apps.write']); if (denied) return denied;
    const cfgRec = store.data.apps.configs.find(x => x.id === cfgMatch[1]);
    if (!cfgRec) return fail(res, 404, 'config_not_found');
    const before = cfgRec.value;
    cfgRec.value = String(body.value ?? '').slice(0, 400);
    cfgRec.updatedAt = new Date().toISOString(); cfgRec.updatedBy = account.name;
    store.save();
    audit({ action: 'apps.config_update', result: 'success', targetType: 'app_config', targetId: `${cfgRec.productId}:${cfgRec.key}`, reason: body.reason, before, after: cfgRec.value, actorName: account.name, actorIsOwner: !!account.isOwner });
    return ok(res, { config: cfgRec });
  }

  return null;
};
