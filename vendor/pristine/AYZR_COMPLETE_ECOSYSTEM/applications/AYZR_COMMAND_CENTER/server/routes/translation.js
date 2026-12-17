'use strict';
/**
 * مسار التوطين والترجمة (Translation & Localization Center) — وكيل حقيقي إلى Backend المركزي.
 * لا بيانات وهمية: البيانات والإجراءات كلها من AYZR Central Backend (مصدر الحقيقة) عبر lib/central.js.
 * الصلاحيات: translations.manage (الإعدادات/القاموس/إعادة الجدولة) أو translations.review (المراجعة/القراءة).
 * التدقيق: كل إجراء مغيّر يسجل محلياً في سلسلة تدقيق اللوحة + يمر على تدقيق الخادم المركزي.
 * عند عدم ضبط الربط أو تعذر الوصول: 503 صادق مع سبب واضح (بلا اختراع بيانات).
 */
'use strict';

const central = require('../lib/central');
const { ok, fail } = require('../lib/http');

module.exports = async (ctx) => {
  const { req, res, p, q, audit, body, account, requirePerms } = ctx;
  // وكيل الامتدادات: translation + cms + ai-admin + guests (بنرات عبر مسار ads القائم في admin4)
  if (!p.startsWith('/api/translation') && !p.startsWith('/api/cms') && !p.startsWith('/api/ai-admin') && !p.startsWith('/api/guests')) return null;

  const canRead = () => requirePerms(['translations.manage', 'translations.review']);
  const canManage = () => requirePerms(['translations.manage']);
  const mutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);

  // حالة الربط الحي (فحص فعلي للإعدادات والاتصال — لا ادعاء)
  if (p === '/api/translation/central/status' && req.method === 'GET') {
    const denied = canRead(); if (denied) return denied;
    if (!central.configured()) return ok(res, { status: { configured: false, connected: false, reason: central.statusFor(new Error('central_not_configured')) } });
    try { await central.ensureSession(); return ok(res, { status: { configured: true, connected: true, checkedAt: new Date().toISOString() } }); }
    catch (e) { return ok(res, { status: { configured: true, connected: false, reason: central.statusFor(e) } }); }
  }

  // صلاحيات: القراءة للمصرح لهم؛ الإدارة للمسارات المغيرة — الشبكة النهائية في الخادم المركزي
  const reviewScoped = p.startsWith('/api/translation/translations/') || p.startsWith('/api/cms') || p.startsWith('/api/ai-admin') || p.startsWith('/api/guests');
  const denied = mutating && !reviewScoped ? canManage() : canRead();
  if (denied) return denied;

  if (!central.configured()) {
    return fail(res, 503, 'central_backend_not_configured', { reason: central.statusFor(new Error('central_not_configured')), setup: 'اضبط AYZR_CENTRAL_API_URL + CENTRAL_API_EMAIL/PASSWORD/MFA_CODE في إعدادات الخادم (config.local.json أو البيئة) ثم أعد التشغيل' });
  }
  let sessionErr = null;
  try { await central.ensureSession(); } catch (e) { sessionErr = e; }
  if (sessionErr) return fail(res, 503, 'central_backend_unreachable', { reason: central.statusFor(sessionErr) });

  const qs = q.toString() ? `?${q.toString()}` : '';
  let r;
  try { r = await central.passThrough(p + qs, { method: req.method, body: mutating ? body : undefined }); }
  catch (e) { return fail(res, 503, 'central_backend_unreachable', { reason: central.statusFor(e) }); }

  // تدقيق محلي للإجراءات المغيرة (التفاصيل قبل/بعد لدى الخادم المركزي — هنا سجل الأجر والنتيجة)
  if (mutating && r.status < 500) {
    audit({ action: `translation.proxy:${req.method} ${p}`, result: r.status < 400 ? 'success' : 'failed', targetType: 'translation_route', targetId: p, actorId: account?.id, actorName: account?.name || account?.username, reason: body?.reason || null, status: r.status });
  }
  return ok(res, r.json || { message: 'invalid_upstream_response' });
};
