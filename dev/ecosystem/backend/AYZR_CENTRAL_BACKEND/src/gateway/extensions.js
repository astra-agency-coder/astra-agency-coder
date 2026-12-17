'use strict';
/**
 * بوابة الامتدادات — أمر التنفيذ الشامل:
 *  - تتبع البنرات: POST /banners/impression | /banners/click (معدل محدود، عزل مستخدم)
 *  - CMS عام للموقع: GET /public/cms/summary | /public/cms/articles | /public/cms/articles/:id | /public/cms/news | /public/cms/faq
 *    (المنشور فقط + لغة الزائر — المحتوى التعليمي مفتوح للجميع وفق توجيه المشروع)
 *  - بيانات الذهب الحقيقية: GET /market/real (لا Seed كأسعار)
 *  - تحليلات AI المنشورة للمستخدم: GET /ai/analyses
 *  - المحلل: POST /analyst/ai/request · GET /analyst/ai/list · GET /analyst/ai/:id · POST /analyst/ai/:id/process · POST /analyst/ai/:id/review
 */
'use strict';

const golddata = require('../modules/golddata/service');
const ai = require('../modules/aianalysis/service');

module.exports = (ctx) => {
  const { req, res, p, store, audit, body, notify } = ctx;
  const ip = ctx.ip, ua = req.headers['user-agent'] || '';
  const { ok, fail } = require('../core/http');
  const { requireAuth, requireRole, nowIso } = require('./common');

  // ================= خدمة صور البانرات المرفوعة =================
  const up = p.match(/^\/uploads\/([a-zA-Z0-9._-]+)$/);
  if (up && req.method === 'GET') {
    const fs = require('fs');
    const path = require('path');
    const safe = up[1].replace(/[^a-zA-Z0-9._-]/g, '');
    const fp = path.join(__dirname, '..', '..', 'data', 'uploads', safe);
    if (!fs.existsSync(fp) || !safe.startsWith('bn-')) return fail(res, 404, 'not_found');
    const ext = safe.split('.').pop();
    const mime = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'public, max-age=86400', 'Content-Length': fs.statSync(fp).size });
    res.end(fs.readFileSync(fp));
    return true;
  }

  // ================= تتبع البنرات (قسم 7.5) =================
  const ev = p.match(/^\/banners\/(impression|click)$/);
  if (ev && req.method === 'POST') {
    if (!require('../core/ratelimit').rateLimit(`ad:${ip}`, 240, 60000)) return fail(res, 429, 'rate_limited');
    const bannerId = String(body.banner_id || '');
    const b = (store.data.banners || []).find(x => x.id === bannerId && x.status === 'active');
    if (!b) return fail(res, 404, 'banner_not_found');
    const authed = req.headers.authorization ? requireAuth(req, res, store) : null;
    store.data.adEvents = store.data.adEvents || [];
    store.data.adEvents.push({
      id: 'ad-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      bannerId, kind: ev[1],
      userId: authed ? authed.account.id : null, guest: !authed,
      platform: String(body.platform || '').slice(0, 16) || null,
      lang: String(body.lang || '').slice(0, 2) || null,
      at: nowIso(),
    });
    // احتفظ بآخر 20 ألف حدث (تقليم تلقائي لمنع تضخم المخزن)
    if (store.data.adEvents.length > 20000) store.data.adEvents = store.data.adEvents.slice(-20000);
    store.save();
    return ok(res, { tracked: true, kind: ev[1] });
  }

  // ================= CMS عام للموقع الرسمي (قسما 4.9 + 18) =================
  if (p.startsWith('/public/cms/')) {
    const cms = store.data.websiteCms || {};
    const rawLang = String(new URL(req.url, 'http://x').searchParams.get('lang') || 'ar').slice(0, 2);
    const lang = ['ar', 'en', 'tr'].includes(rawLang) ? rawLang : 'ar';
    const L = (o) => (o && typeof o === 'object' ? (o[lang] ?? o.ar ?? '') : (o ?? ''));

    if (p === '/public/cms/summary' && req.method === 'GET') {
      return ok(res, {
        lang,
        hero: cms.hero ? { title: L(cms.hero.title), subtitle: L(cms.hero.subtitle), cta: cms.hero.cta || {} } : null,
        pricing: (store.data.plans || []).filter(pl => ['free', 'pro', 'vip'].includes(pl.id || pl.plan)).map(pl => ({
          id: pl.id || pl.plan, name: pl.nameAr || pl.name, price: pl.priceUsd ?? pl.price ?? 0,
          currency: pl.currency || 'USDT',
          features: L(pl.features) || pl.featuresAr || [],
          description: L(pl.description) || pl.descriptionAr || '',
          period: pl.period || 'monthly',
        })),
        links: cms.links || { apps: {}, userWeb: null },
        faq: (cms.faq || []).filter(f => f.status === 'published').map(f => ({ q: L(f.q), a: L(f.a) })),
        changelog: (cms.changelog || []).slice(0, 10),
        contact: cms.contact || {},
        seo: cms.seo || {},
        disclaimer: (store.data.disclaimerVersions || []).find(d => d.active)?.textAr || null,
      });
    }
    // النشر المجدول: العنصر المجدول يُعامل كمنشور تلقائياً عند/بعد موعده (بلا cron — يُقرأ عند الطلب)
    const isVisible = (x) => x.status === 'published' || (x.status === 'scheduled' && x.scheduledAt && x.scheduledAt <= nowIso());

    if (p === '/public/cms/showcase' && req.method === 'GET') {
      const scenes = (cms.showcase || []).map(s => ({
        kicker: L(s.kicker), title: L(s.title), text: L(s.text),
        image: s.image || null,
      }));
      return ok(res, { lang, scenes, source: 'cms' });
    }
    if (p === '/public/cms/articles' && req.method === 'GET') {
      const items = (cms.articles || []).filter(isVisible).map(a => ({
        id: a.id, slug: a.slug, title: L(a.title), excerpt: L(a.excerpt),
        category: a.category || 'education', publishedAt: a.publishedAt, readMinutes: a.readMinutes || null,
      }));
      return ok(res, { lang, items });
    }
    const artMatch = p.match(/^\/public\/cms\/articles\/([^/]+)$/);
    if (artMatch && req.method === 'GET') {
      const a = (cms.articles || []).find(x => (x.id === artMatch[1] || x.slug === artMatch[1]) && x.status === 'published');
      if (!a) return fail(res, 404, 'article_not_found');
      return ok(res, { lang, article: { id: a.id, slug: a.slug, title: L(a.title), body: L(a.body), category: a.category || 'education', publishedAt: a.publishedAt, seo: a.seo || {} } });
    }
    if (p === '/public/cms/news' && req.method === 'GET') {
      const items = (cms.news || []).filter(isVisible).map(n => ({
        id: n.id, title: L(n.title), excerpt: L(n.excerpt), source: n.source || null,
        publishedAt: n.publishedAt, url: n.url || null,
      }));
      return ok(res, { lang, items });
    }
    if (p === '/public/cms/faq' && req.method === 'GET') {
      return ok(res, { lang, items: (cms.faq || []).filter(f => f.status === 'published').map(f => ({ q: L(f.q), a: L(f.a) })) });
    }
    return null;
  }

  // ================= بيانات الذهب الحقيقية (قسم 16) =================
  if (p === '/market/real' && req.method === 'GET') {
    golddata.getRealData({}).then((d) => ok(res, {
      symbol: d.symbol, ok: d.ok, quality: d.quality, sync_state: d.syncState,
      spot: d.spot, candle_freshness: d.candleFreshness || null,
      indicators: d.indicators, candles: d.candles.slice(-14),
      source: d.source, fetched_at: d.fetchedAt, errors: d.errors,
      note: 'بيانات سوق حقيقية — ليست أسعاراً مرجعية للتداول الفعلي',
    })).catch((e) => fail(res, 503, 'gold_data_unavailable', { reason: e.message }));
    return true;
  }

  // ================= تحليلات AI للمستخدم (قسم 10) =================
  if (p === '/ai/analyses' && req.method === 'GET') {
    const ctxAuth = requireAuth(req, res, store);
    if (!ctxAuth) return null;
    const lang = (ctxAuth.profile?.language || 'ar');
    return ok(res, { items: ai.publishedFor(ctxAuth.profile?.tier || 'free', lang), lang });
  }

  // ================= دورة AI للمحلل (قسم 10.1) =================
  if (p.startsWith('/analyst/ai/')) {
    const ctxAuth = requireRole(req, res, ['analyst', 'owner'], store);
    if (!ctxAuth) return null;
    const a = ctxAuth.account;

    if (p === '/analyst/ai/request' && req.method === 'POST') {
      const r = ai.createRequest({ analystId: a.id, analystName: a.displayName || a.username, depth: body.depth, timeframes: body.timeframes, audiences: body.audiences });
      // المعالجة بالخلفية — الطلب يعيد فوراً والعميل يتابع بالحالة
      ai.processRequest(r.id).catch(() => { });
      return ok(res, { request: { id: r.id, status: r.status, depth: r.depth } });
    }
    if (p === '/analyst/ai/list' && req.method === 'GET') {
      const items = (store.data.aiAnalyses || []).filter(x => x.analystId === a.id).slice(0, 30)
        .map(x => ({ id: x.id, status: x.status, depth: x.depth, provider: x.provider, error: x.error, createdAt: x.createdAt, publishedAt: x.publishedAt, audiences: x.audiences, summary: x.result?.market_summary?.slice(0, 160) || null }));
      return ok(res, { items, stats: ai.stats() });
    }
    const idm = p.match(/^\/analyst\/ai\/([^/]+)$/);
    if (idm && req.method === 'GET') {
      const x = (store.data.aiAnalyses || []).find(y => y.id === idm[1] && (y.analystId === a.id || a.role === 'owner'));
      if (!x) return fail(res, 404, 'not_found');
      return ok(res, { request: x });
    }
    const pm = p.match(/^\/analyst\/ai\/([^/]+)\/process$/);
    if (pm && req.method === 'POST') {
      const r = ai.processRequest(pm[1]);
      return r.ok || r.reason === 'not_in_requested_state'
        ? ok(res, r)
        : fail(res, r.reason === 'not_found' ? 404 : r.reason === 'data_unavailable' ? 503 : 409, r.reason, { error: r.error || null, providerStatus: r.providerStatus || null });
    }
    const rm = p.match(/^\/analyst\/ai\/([^/]+)\/review$/);
    if (rm && req.method === 'POST') {
      const r = ai.review(rm[1], a.id, String(body.decision || ''), body.edited_summary || null);
      return r.ok ? ok(res, { request: r.request }) : fail(res, r.reason === 'not_found' ? 404 : r.reason === 'not_owner' ? 403 : 409, r.reason);
    }
    return null;
  }
  return null;
};
