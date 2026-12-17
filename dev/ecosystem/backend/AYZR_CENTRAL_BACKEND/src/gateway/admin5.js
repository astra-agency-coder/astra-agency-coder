'use strict';
/**
 * admin5 — إدارة CMS الموقع + AI Analysis + الضيوف (أمر التنفيذ 11).
 * نفس عقد جلسات admin (كوكي + CSRF عبر admin4/admin.js) وصلاحيات admin.ads/admin.content.
 * كل تغيير يسجل Audit — المنشور فقط يخدم الموقع العام.
 */
'use strict';

const adminSessions = require('./admin').adminSessions;
const { ok, fail } = require('../core/http');
const { nowIso } = require('./common');

function adminPerms(account) {
  if (account.role === 'owner') return ['*'];
  return (account.permissions || []).map(String);
}

module.exports = async (ctx) => {
  const { req, res, p, q, store, audit, body } = ctx;
  const ip = ctx.ip, ua = req.headers['user-agent'] || '';
  if (!p.startsWith('/api/cms') && !p.startsWith('/api/ai-admin') && !p.startsWith('/api/guests')) return null;

  const sess = ctx.sid ? adminSessions.get(ctx.sid) : null;
  const account = sess ? store.data.accounts.find(a => a.id === sess.accountId) : null;
  if (!account) return null;
  const perms = adminPerms(account);
  const hasPerm = (x) => perms.includes('*') || perms.includes(x);
  const requirePerms = (list) => { if (!list.some(hasPerm)) return fail(res, 403, 'forbidden', { required: list }); return null; };
  const A = (extra) => ({ actorType: 'admin', actorId: account.id, actorName: account.username, ip, ua, app: 'admin', ...extra });
  const L = (o) => (o && typeof o === 'object' ? { ar: o.ar ?? '', en: o.en ?? '', tr: o.tr ?? '' } : { ar: o ?? '', en: o ?? '', tr: o ?? '' });

  // ================= Website CMS (قسم 18) =================
  store.data.websiteCms = store.data.websiteCms || { hero: null, articles: [], news: [], faq: [], changelog: [], links: { apps: {}, userWeb: null }, contact: {}, seo: {} };

  if (p === '/api/cms/summary' && req.method === 'GET') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    const c = store.data.websiteCms;
    return ok(res, {
      cms: {
        hero: c.hero, links: c.links, contact: c.contact, seo: c.seo, changelog: c.changelog,
        articles: c.articles.map(a => ({ id: a.id, slug: a.slug, status: a.status, title: a.title, category: a.category, publishedAt: a.publishedAt })),
        news: c.news.map(n => ({ id: n.id, status: n.status, title: n.title, publishedAt: n.publishedAt, url: n.url })),
        faq: c.faq,
      },
      pricingFromPlans: true,
    });
  }

  if (p === '/api/cms/hero' && req.method === 'PUT') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    store.data.websiteCms.hero = {
      title: L(body.title), subtitle: L(body.subtitle),
      cta: { primary: body.cta?.primary || 'register', web: body.cta?.web || '/web' },
      updatedAt: nowIso(), updatedBy: account.username,
    };
    audit(A({ action: 'cms.hero_update', targetType: 'cms', targetId: 'hero', result: 'success', reason: body.reason || 'تحديث قسم البطل بالموقع' }));
    store.save();
    return ok(res, { hero: store.data.websiteCms.hero });
  }

  if (p === '/api/cms/articles' && req.method === 'POST') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    const a = {
      id: 'art-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      slug: String(body.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 60) || ('art-' + Date.now().toString(36)),
      title: L(body.title), excerpt: L(body.excerpt), body: L(body.body),
      category: ['education', 'glossary', 'market', 'news'].includes(body.category) ? body.category : 'education',
      readMinutes: Math.max(1, Math.min(60, parseInt(body.readMinutes || '5', 10) || 5)),
      status: 'draft', createdAt: nowIso(), publishedAt: null, seo: body.seo || {},
    };
    store.data.websiteCms.articles.unshift(a);
    audit(A({ action: 'cms.article_create', targetType: 'cms_article', targetId: a.id, result: 'success', reason: body.reason || 'إنشاء مقال مسودة' }));
    store.save();
    return ok(res, { article: a });
  }
  const artId = p.match(/^\/api\/cms\/articles\/([^/]+)\/(publish|unpublish)$/);
  if (artId && req.method === 'POST') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    const a = store.data.websiteCms.articles.find(x => x.id === artId[1]);
    if (!a) return fail(res, 404, 'article_not_found');
    if (artId[2] === 'publish') { a.status = 'published'; a.publishedAt = nowIso(); } else { a.status = 'draft'; a.publishedAt = null; }
    audit(A({ action: 'cms.article_' + artId[2], targetType: 'cms_article', targetId: a.id, result: 'success', reason: body.reason || 'تغيير حالة النشر' }));
    store.save();
    return ok(res, { article: { id: a.id, status: a.status, publishedAt: a.publishedAt } });
  }
  if (p === '/api/cms/articles' && req.method === 'PUT' && body.id) {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    const a = store.data.websiteCms.articles.find(x => x.id === body.id);
    if (!a) return fail(res, 404, 'article_not_found');
    if (body.title) a.title = L(body.title);
    if (body.excerpt) a.excerpt = L(body.excerpt);
    if (body.body) a.body = L(body.body);
    if (body.category) a.category = body.category;
    audit(A({ action: 'cms.article_update', targetType: 'cms_article', targetId: a.id, result: 'success', reason: body.reason || 'تحديث مقال' }));
    store.save();
    return ok(res, { article: a });
  }

  if (p === '/api/cms/news' && req.method === 'POST') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    const n = {
      id: 'nws-' + Date.now().toString(36), title: L(body.title), excerpt: L(body.excerpt),
      url: String(body.url || '').startsWith('https://') ? body.url : null, source: String(body.source || '').slice(0, 60),
      status: 'draft', createdAt: nowIso(), publishedAt: null,
    };
    store.data.websiteCms.news.unshift(n);
    audit(A({ action: 'cms.news_create', targetType: 'cms_news', targetId: n.id, result: 'success', reason: body.reason || 'إنشاء خبر' }));
    store.save();
    return ok(res, { news: n });
  }
  // جدولة النشر (أمر الجولة قسم 7): Publish عند موعد لاحق — يعمل بلا cron عبر فحص القراءة
  const artSch = p.match(/^\/api\/cms\/articles\/([^/]+)\/schedule$/);
  if (artSch && req.method === 'POST') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    const a = store.data.websiteCms.articles.find(x => x.id === artSch[1]);
    if (!a) return fail(res, 404, 'article_not_found');
    const when = new Date(String(body.scheduledAt || ''));
    if (isNaN(when.getTime())) return fail(res, 400, 'invalid_datetime');
    a.status = 'scheduled'; a.scheduledAt = when.toISOString(); a.publishedAt = null;
    audit(A({ action: 'cms.article_schedule', targetType: 'cms_article', targetId: a.id, result: 'success', reason: body.reason || `جدولة نشر المقال في ${a.scheduledAt}` }));
    store.save();
    return ok(res, { article: { id: a.id, status: a.status, scheduledAt: a.scheduledAt } });
  }
  const newsSch = p.match(/^\/api\/cms\/news\/([^/]+)\/schedule$/);
  if (newsSch && req.method === 'POST') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    const n = store.data.websiteCms.news.find(x => x.id === newsSch[1]);
    if (!n) return fail(res, 404, 'news_not_found');
    const when = new Date(String(body.scheduledAt || ''));
    if (isNaN(when.getTime())) return fail(res, 400, 'invalid_datetime');
    n.status = 'scheduled'; n.scheduledAt = when.toISOString(); n.publishedAt = null;
    audit(A({ action: 'cms.news_schedule', targetType: 'cms_news', targetId: n.id, result: 'success', reason: body.reason || `جدولة نشر الخبر في ${n.scheduledAt}` }));
    store.save();
    return ok(res, { news: { id: n.id, status: n.status, scheduledAt: n.scheduledAt } });
  }

  const newsId = p.match(/^\/api\/cms\/news\/([^/]+)\/(publish|unpublish)$/);
  if (newsId && req.method === 'POST') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    const n = store.data.websiteCms.news.find(x => x.id === newsId[1]);
    if (!n) return fail(res, 404, 'news_not_found');
    n.status = newsId[2] === 'publish' ? 'published' : 'draft';
    if (newsId[2] === 'publish') n.publishedAt = nowIso();
    audit(A({ action: 'cms.news_' + newsId[2], targetType: 'cms_news', targetId: n.id, result: 'success', reason: body.reason || 'تغيير حالة الخبر' }));
    store.save();
    return ok(res, { news: { id: n.id, status: n.status } });
  }

  if (p === '/api/cms/links' && req.method === 'PUT') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    const c = store.data.websiteCms;
    c.links = {
      apps: {
        android: String(body.android || c.links?.apps?.android || '').startsWith('https://') ? body.android : (c.links?.apps?.android || null),
        ios: String(body.ios || c.links?.apps?.ios || '').startsWith('https://') ? body.ios : (c.links?.apps?.ios || null),
      },
      userWeb: String(body.userWeb || c.links?.userWeb || '').startsWith('https://') ? body.userWeb : (c.links?.userWeb || null),
      updatedAt: nowIso(), updatedBy: account.username,
    };
    audit(A({ action: 'cms.links_update', targetType: 'cms', targetId: 'links', result: 'success', reason: body.reason || 'تحديث روابط التحميل والويب' }));
    store.save();
    return ok(res, { links: c.links });
  }

  // إدارة مشاهد Experience AYZR (أمر الجولة قسم 7): ترتيب/نصوص/صور ×3 لغات — يظهر فوراً بالموقع
  if (p === '/api/cms/showcase' && req.method === 'PUT') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    const scenesIn = Array.isArray(body.scenes) ? body.scenes.slice(0, 8) : [];
    if (!scenesIn.length) return fail(res, 400, 'scenes_required');
    store.data.websiteCms.showcase = scenesIn.map((s, i) => ({
      order: i,
      kicker: L(s.kicker), title: L(s.title), text: L(s.text),
      image: String(s.image || '').startsWith('https://') || String(s.image || '').startsWith('/public/') ? s.image : null,
    }));
    audit(A({ action: 'cms.showcase_update', targetType: 'cms_showcase', targetId: 'experience-ayzr', result: 'success', reason: body.reason || 'تحديث مشاهد عرض التطبيق' }));
    store.save();
    return ok(res, { scenes: store.data.websiteCms.showcase });
  }
  if (p === '/api/cms/showcase' && req.method === 'GET') {
    const denied = requirePerms(['admin.content']); if (denied) return denied;
    return ok(res, { scenes: store.data.websiteCms.showcase || [] });
  }

  // ================= AI Analysis إدارة (قسم 11) =================
  if (p === '/api/ai-admin/overview' && req.method === 'GET') {
    const denied = requirePerms(['admin.content', 'admin.market']); if (denied) return denied;
    const ai = require('../modules/aianalysis/service');
    return ok(res, ai.stats());
  }
  if (p === '/api/ai-admin/analyses' && req.method === 'GET') {
    const denied = requirePerms(['admin.content', 'admin.market']); if (denied) return denied;
    return ok(res, { items: (store.data.aiAnalyses || []).slice(0, 50).map(x => ({ id: x.id, analyst: x.analystName, status: x.status, depth: x.depth, provider: x.provider, audiences: x.audiences, createdAt: x.createdAt, publishedAt: x.publishedAt, error: x.error, freshness: x.result?.data_freshness || null })) });
  }

  // ================= الضيوف وربط الحسابات (قسم 11) =================
  if (p === '/api/guests/overview' && req.method === 'GET') {
    const denied = requirePerms(['admin.users']); if (denied) return denied;
    const guests = store.data.accounts.filter(a => a.isGuest);
    const linked = guests.filter(a => a.linkedToId);
    return ok(res, {
      guestsTotal: guests.length,
      active: guests.filter(a => a.state === 'active').length,
      linked: linked.length,
      conversionRate: guests.length ? Math.round((linked.length / guests.length) * 100) : 0,
      byLanguage: guests.reduce((acc, g) => { const l = (store.data.users.find(u => u.id === g.id) || {}).language || 'ar'; acc[l] = (acc[l] || 0) + 1; return acc; }, {}),
      recent: guests.slice(-20).reverse().map(g => ({ id: g.id, username: g.username, state: g.state, linked: !!g.linkedToId, createdAt: g.guestCreatedAt, language: (store.data.users.find(u => u.id === g.id) || {}).language || 'ar' })),
    });
  }

  return null;
};
