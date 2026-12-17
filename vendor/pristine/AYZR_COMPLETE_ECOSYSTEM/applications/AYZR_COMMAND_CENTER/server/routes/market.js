'use strict';
/**
 * مراقبة بيانات السوق (الذهب): التغذية، الأطر الزمنية، المؤشرات، الأخبار، التقويم الاقتصادي، الأخطاء وسجل المزامنة.
 * قراءة فقط — لا تغيّر مصادر البيانات أو دورات المزامنة تلقائياً؛ أي إجراء تشغيلي يتطلب نقطة Backend موثقة.
 * المنتج الحالي: XAU/USD فقط — لا أصول إضافية دون قرار مستقل.
 */
'use strict';

const { ok, fail, paginate } = require('../lib/http');
const upstream = require('../lib/upstream');

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, requirePerms, requireSensitive, account } = ctx;
  const m = store.data.market;

  if (p === '/api/market/overview' && req.method === 'GET') {
    const denied = requirePerms(['market.read', 'overview.view']); if (denied) return denied;
    const fresh = m.feeds.every(f => f.freshnessSec <= 120);
    return ok(res, {
      feeds: m.feeds, indicators: m.indicators, timeframes: m.timeframes,
      overall: fresh ? 'operational' : 'degraded',
      lastUpdate: m.feeds.map(f => f.lastUpdate).sort().reverse()[0] || null,
      errors: m.errors.slice(0, 10),
      note: 'الأسعار والمزامنة تعمل داخل Backend بيانات السوق — هذه لوحة مراقبة للحالة، وتعديل المصادر يتطلب قراراً مستقلاً موثقاً.',
    });
  }

  if (p === '/api/market/sync-history' && req.method === 'GET') {
    const denied = requirePerms(['market.read', 'overview.view']); if (denied) return denied;
    return ok(res, paginate(m.syncHistory.slice().sort((a, b) => b.at.localeCompare(a.at)), q));
  }

  if (p === '/api/market/news' && req.method === 'GET') {
    const denied = requirePerms(['market.read', 'content.read']); if (denied) return denied;
    return ok(res, { news: m.news, calendar: m.calendar });
  }

  // تشغيل مزامنة يدوية — يتطلب نقطة نهاية في Backend بيانات السوق (موثقة في API_INTEGRATION_AR.md)
  if (p === '/api/market/sync/trigger' && req.method === 'POST') {
    const denied = requirePerms(['market.ops']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    audit({ action: 'market.sync_trigger', result: 'blocked_missing_upstream', targetType: 'market', targetId: 'sync', reason: body.reason, actorName: account.name, actorIsOwner: !!account.isOwner });
    return fail(res, 501, 'backend_endpoint_missing', { required: 'POST /market/sync على Backend بيانات السوق — لا تُغير دورات المزامنة تلقائياً' });
  }

  return null;
};
