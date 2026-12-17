'use strict';
/**
 * Guest Free Access — أمر التنفيذ الشامل قسم 6.
 * دخول فوري Free دون بريد/هاتف/كلمة مرور: هوية موثقة في Backend (accounts+users)
 * مع Access/Refresh tokens، عزل كامل، حد معدل، revocation، وترقية آمنة بحفظ البيانات
 * (اللغة/التفضيلات/الإعجابات/التسجيلات/الأجهزة/التذاكر) بدمج بلا تكرار.
 * Google Linking: يتطلب GOOGLE_CLIENT_ID/SECRET من بيئة الخادم — بلا بيانات تعيد 501 صادق (قسم 19).
 * لا صلاحية Pro/VIP/Admin للضيف: tier=free ثابت ولا مسار ترقية داخلية بغير ربط حساب.
 */
'use strict';

const crypto = require('crypto');
const sessions = require('../core/sessions');
const rl = require('../core/ratelimit');
const cryptoCore = require('../core/crypto');
const { requireAuth, nowIso } = require('./common');
const { ok, fail } = require('../core/http');

module.exports = (ctx) => {
  const { req, res, p, store, audit, body, ip, ua } = ctx;
  const nowIso = () => new Date().toISOString();

  if (p !== '/auth/guest' && p !== '/auth/guest/link') return null;

  // ---------- الخطوة 1: إنشاء جلسة ضيف ----------
  if (p === '/auth/guest' && req.method === 'POST') {
    if (!rl.rateLimit(`guest:${ip}`, 8, 3600 * 1000)) return fail(res, 429, 'rate_limited');
    const lang = ['ar', 'en', 'tr'].includes(String(body.language || 'ar').slice(0, 2))
      ? String(body.language).slice(0, 2) : 'ar';
    const accId = 'u-g' + crypto.randomBytes(5).toString('hex');
    const acc = {
      id: accId,
      username: 'guest_' + accId.slice(4),
      displayName: 'Guest AYZR',
      recoveryEmail: '',
      role: 'trader',
      state: 'active',
      status: 'active',
      passwordSalt: null, passwordHash: null,
      isGuest: true,
      guestCreatedAt: nowIso(),
      guestDeviceId: String(body.device_id || '').slice(0, 64) || null,
      createdAt: nowIso(),
    };
    store.data.accounts.push(acc);
    store.data.users.push({
      id: accId, name: 'Guest AYZR', tier: 'free', state: 'active',
      language: lang, notificationsEnabled: true,
      publicId: 'AYZ-G' + accId.slice(-5).toUpperCase(),
      createdAt: nowIso(),
    });
    const sub = sessions.createSession(acc, {
      deviceId: body.device_id, platform: body.platform || 'guest', ua, ip,
    });
    audit({
      actorName: acc.username, action: 'auth.guest_session', targetType: 'account',
      targetId: accId, result: 'success', reason: `guest free session (lang=${lang})`, ip, ua, app: 'user',
    });
    return ok(res, {
      access_token: sub.accessToken, refresh_token: sub.refreshToken, token: sub.accessToken,
      user: {
        id: acc.id, name: acc.displayName, email: '', username: acc.username,
        tier: 'free', role: 'user', public_id: (store.data.users[store.data.users.length - 1]).publicId,
        language: lang, is_guest: true, guest_linked: false,
        renewal_date: null, avatar_url: null,
        has_ayzr_account: false, email_verified: false,
      },
    });
  }

  // ---------- الخطوة 2: ترقية الضيف بربط حساب دائم ----------
  if (p === '/auth/guest/link' && req.method === 'POST') {
    const ctxAuth = requireAuth(req, res, store);
    if (!ctxAuth) return null;
    const gAcc = ctxAuth.account;
    if (!gAcc.isGuest) return fail(res, 409, 'not_a_guest');
    if (gAcc.linkedToId) return fail(res, 409, 'guest_already_linked');
    const mode = String(body.mode || 'create');

    const transfer = () => {
      const gUser = store.data.users.find(u => u.id === gAcc.id);
      const target = store.data.users.find(u => u.id === gAcc.linkedToId);
      if (gUser && target) {
        if (!target.language || target.language === 'ar') target.language = gUser.language || target.language;
        target.notificationPrefs = { ...(gUser.notificationPrefs || {}), ...(target.notificationPrefs || {}) };
        target.notificationsEnabled = target.notificationsEnabled !== false && gUser.notificationsEnabled !== false;
      }
      for (const r of store.data.recommendations) {
        if ((r.likedBy || []).includes(gAcc.id)) {
          r.likedBy = [...new Set([...(r.likedBy || []), gAcc.linkedToId])];
          r.likes = r.likedBy.length;
        }
        if ((r.registeredBy || []).includes(gAcc.id)) {
          r.registeredBy = [...new Set([...(r.registeredBy || []), gAcc.linkedToId])];
          r.registrations = r.registeredBy.length;
        }
      }
      for (const t of store.data.pushTokens || []) if (t.accountId === gAcc.id) t.accountId = gAcc.linkedToId;
      for (const t of store.data.tickets) if (t.userId === gAcc.id) t.userId = gAcc.linkedToId;
      for (const s of store.data.sessions || []) if (s.accountId === gAcc.id && s.state === 'active') sessions.revokeSession(s.id);
      gAcc.state = 'converted';
      gAcc.linkedAt = nowIso();
      store.save();
    };

    if (mode === 'google') {
      // OAuth حقيقي يتطلب GOOGLE_CLIENT_ID/SECRET من بيئة الخادم — لا بديل محلي وهمي (قسم 19)
      if (!process.env.GOOGLE_CLIENT_ID) {
        return fail(res, 501, 'google_not_configured', {
          setup: 'وثّق GOOGLE_CLIENT_ID/SECRET في بيئة الخادم ثم أعد التشغيل — المسار جاهز الاتصال',
        });
      }
      return fail(res, 501, 'google_link_requires_oauth_flow', { setup: 'يرفق مسار OAuth عند توفير بيانات الوصول' });
    }

    const uname = String(body.username || '').trim().toLowerCase();
    const pass = String(body.password || '');
    if (!/^[a-z0-9_.]{3,24}$/.test(uname)) return fail(res, 400, 'invalid_username');
    if (pass.length < 8) return fail(res, 400, 'password_too_short');
    const exists = store.data.accounts.find(a => a.username === uname && a.state !== 'converted');

    if (mode === 'create') {
      if (exists) return fail(res, 409, 'username_taken');
      const salt = crypto.randomBytes(16).toString('hex');
      const newAcc = {
        id: store.nextId('u', 4),
        username: uname,
        displayName: String(body.name || uname).slice(0, 40),
        recoveryEmail: String(body.email || '').trim().toLowerCase(),
        role: 'trader', state: 'active', status: 'active',
        passwordSalt: salt, passwordHash: cryptoCore.hashPassword(pass, salt),
        createdAt: nowIso(), linkedFromGuest: gAcc.id,
      };
      store.data.accounts.push(newAcc);
      const gLang = (store.data.users.find(u => u.id === gAcc.id) || {}).language || 'ar';
      store.data.users.push({
        id: newAcc.id, name: newAcc.displayName, tier: 'free', state: 'active',
        language: gLang, publicId: 'AYZ-' + String(newAcc.id).slice(-5), createdAt: nowIso(),
      });
      gAcc.linkedToId = newAcc.id;
      transfer();
      const sub = sessions.createSession(newAcc, { deviceId: body.device_id, platform: body.platform, ua, ip });
      audit({
        actorName: uname, action: 'auth.guest_upgrade', targetType: 'account', targetId: newAcc.id,
        result: 'success', reason: `guest ${gAcc.username} → AYZR account (create)`, ip, ua, app: 'user',
      });
      return ok(res, {
        access_token: sub.accessToken, refresh_token: sub.refreshToken, token: sub.accessToken,
        user: {
          id: newAcc.id, name: newAcc.displayName, email: newAcc.recoveryEmail, username: uname,
          tier: 'free', role: 'user', public_id: 'AYZ-' + String(newAcc.id).slice(-5),
          language: gLang, is_guest: false, guest_linked: true,
          renewal_date: null, avatar_url: null, has_ayzr_account: true, email_verified: false,
        },
      });
    }

    if (mode === 'existing') {
      if (!exists || !exists.passwordSalt) return fail(res, 401, 'invalid_credentials');
      if (!cryptoCore.verifyPassword(pass, exists.passwordSalt, exists.passwordHash)) {
        return fail(res, 401, 'invalid_credentials');
      }
      gAcc.linkedToId = exists.id;
      transfer();
      const sub = sessions.createSession(exists, { deviceId: body.device_id, platform: body.platform, ua, ip });
      audit({
        actorName: uname, action: 'auth.guest_upgrade', targetType: 'account', targetId: exists.id,
        result: 'success', reason: `guest ${gAcc.username} → AYZR account (link existing)`, ip, ua, app: 'user',
      });
      return ok(res, {
        access_token: sub.accessToken, refresh_token: sub.refreshToken, token: sub.accessToken,
        user: {
          id: exists.id, name: exists.displayName, email: exists.recoveryEmail || '', username: uname,
          tier: (store.data.users.find(u => u.id === exists.id) || {}).tier || 'free', role: 'user',
          language: (store.data.users.find(u => u.id === exists.id) || {}).language || 'ar',
          is_guest: false, guest_linked: true, has_ayzr_account: true,
        },
      });
    }
    return fail(res, 400, 'mode_invalid');
  }
  return null;
};
