'use strict';
/**
 * بوابة AYZR User — كل عقد التطبيق المستخرج من كوده (user/lib/core/config/app_config.dart):
 * /auth/* (دخول/تسجيل AYZR Account بلا OTP، refresh rotation، أجهزة، خروج الكل)
 * /recovery/* (استرداد بأسئلة + Recovery Codes — بلا OTP وبلا كشف وجود الحساب)
 * /banners + /ads/impression|click + /support/channels + /disclaimer/*
 * /recommendations* + /community/* + /profile* + /settings + /support/tickets* + /analyst/chat/*
 * /api/v1/notifications* + /api/v1/devices (Device Tokens)
 * كل عمل حساس يمر من الخادم — التطبيق لا يقرر الاشتراك ولا المالية.
 */
'use strict';

const crypto = require('crypto');
const cfg = require('../config');
const { ok, fail, paginate } = require('../core/http');
const sessions = require('../core/sessions');
const rl = require('../core/ratelimit');
const { validateUsername, passwordPolicy, normalizePhone, validEmail } = require('../core/validate');
const cryptoCore = require('../core/crypto');
const { requireAuth, nowIso } = require('./common');

const RECOVERY_CODE_COUNT = 6;

// ---------- مساعدات أشكال الاستجابة (مطابقة parsers التطبيق) ----------
function userPublic(store, acc) {
  const u = store.data.users.find(x => x.id === acc.id);
  const sub = store.data.subscriptions.find(s => s.userId === acc.id && s.state === 'active');
  return {
    id: acc.id, name: u?.name || acc.displayName || acc.username, email: acc.recoveryEmail || '',
    username: acc.username, tier: u?.tier || 'free', role: acc.role === 'trader' ? 'user' : acc.role,
    public_id: u?.publicId || u?.public_id || null,
    // لغة الحساب تُعاد في كل تمثيل عام (الدخول/الملف) — مصدر المزامنة للجهاز الجديد (تصحيح F10)
    language: u?.language || 'ar',
    // Guest Free Access (أمر التنفيذ قسم 6): هوية الضيف مرئية للعميل للترقية الآمنة
    is_guest: !!acc.isGuest,
    guest_linked: !!acc.linkedToId,
    renewal_date: sub?.expiry || u?.expiry || null, avatar_url: u?.avatarUrl || null,
    has_ayzr_account: true, email_verified: false, // بلا OTP — البريد للـاسترداد فقط وغير موثق
  };
}

function recView(store, r, ctx) {
  const u = ctx?.profile;
  const locked = r.audience === 'vip' && u?.tier !== 'vip' && ctx?.account.role === 'trader';
  // التوطين: النص الحر (ملاحظة المحلل) بلغة المستخدم — الأرقام المنظمة من الحقول الحرفية كما هي (قسم 4)
  const loc = require('../modules/localization/service');
  const lang = u?.language || 'ar';
  const noteLoc = locked ? null : loc.resolve(r.id, lang);
  // Timeline: تسميات ثلاثية اللغة من القوالب المركزية — الأرقام/التفاصيل من الحدث كما هي
  const { timelineLabelFor } = require('../modules/localization/templates');
  const timeline = (r.timeline || []).map(ev => ({
    ...ev,
    label_localized: timelineLabelFor(ev.kind, lang) || ev.label,
    label_original: ev.label || timelineLabelFor(ev.kind, 'ar'),
    labels_i18n: { ar: timelineLabelFor(ev.kind, 'ar') || ev.label, en: timelineLabelFor(ev.kind, 'en') || ev.label, tr: timelineLabelFor(ev.kind, 'tr') || ev.label },
  }));
  return {
    id: r.id, symbol: r.symbol, direction: r.direction, status: r.status,
    created_at: r.createdAt, watermark: r.watermark, likes: r.likes, registrations: r.registrations,
    entry: r.entry, tp1: r.tp1, tp2: r.tp2, tp3: r.tp3, sl: r.sl, secured_at: r.securedAt,
    result_pips: r.resultPips, audience: r.audience, analyst_name: r.analystName,
    note: locked ? null : (noteLoc?.text ?? r.note),
    note_original: r.note || null, note_translation_status: locked ? null : (noteLoc?.translationStatus || 'none'),
    timeline, liked: ctx ? (r.likedBy || []).includes(ctx.account.id) : false,
    registered: ctx ? (r.registeredBy || []).includes(ctx.account.id) : false,
    is_locked: locked, is_linked_copy: false,
  };
}

function recEvent(rec, kind, label, detail) {
  const ev = { kind, time: nowIso(), label: label || null, detail: detail || null };
  rec.timeline = rec.timeline || [];
  rec.timeline.push(ev);
  return ev;
}

const AUD_BY_TIER = { free: ['all'], pro: ['all', 'pro'], vip: ['all', 'pro', 'vip'] };
function visibleToUser(rec, user) { return (AUD_BY_TIER[user?.tier || 'free'] || ['all']).includes(rec.audience); }

// =====================================================================
module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, notify, ws } = ctx;
  const ip = ctx.ip, ua = req.headers['user-agent'] || '';

  // Guest Free Access (أمر التنفيذ قسم 6) — وحدة مستقلة: جلسة ضيف + ترقية بحفظ البيانات
  if (p === '/auth/guest' || p === '/auth/guest/link') {
    if (require('./user_guest')({ req, res, p, store, audit, body, ip, ua })) return true;
  }

  // ---------------- AYZR Account: إنشاء حساب (بلا OTP) ----------------
  if (p === '/auth/register' && req.method === 'POST') {
    if (!rl.rateLimit(`reg:${ip}`, cfg.RATE_REGISTER_MAX, 3600000)) return fail(res, 429, 'rate_limited');
    const uname = validateUsername(body.username, store);
    if (!uname.ok) return fail(res, uname.error === 'username_taken' ? 409 : 400, uname.error, uname.rule ? { rule: uname.rule } : undefined);
    const pw = passwordPolicy(body.password);
    if (!pw.ok) return fail(res, 400, pw.error, { rule: pw.rule });
    if (body.confirm_password !== undefined && body.confirm_password !== body.password) return fail(res, 400, 'password_mismatch');
    if (!validEmail(body.email)) return fail(res, 400, 'email_invalid');
    const phone = normalizePhone(body.phone, body.country_code);
    if (!phone.ok) return fail(res, 400, phone.error);
    const qs = Array.isArray(body.security_questions) ? body.security_questions : [];
    const validQs = qs.filter(x => x && String(x.question || '').trim().length >= 6 && String(x.answer || '').trim().length >= 2);
    if (validQs.length < 2) return fail(res, 400, 'recovery_questions_required', { min: 2 });
    if (store.data.accounts.some(a => a.recoveryEmail === String(body.email).trim().toLowerCase())) return fail(res, 409, 'email_in_use');

    const accountId = store.nextId('u', 4);
    const { salt, hash } = cryptoCore.hashPassword(body.password);
    const acc = {
      id: accountId, username: uname.username, role: 'trader', status: 'active',
      displayName: String(body.name || uname.username).slice(0, 60),
      passwordSalt: salt, passwordHash: hash,
      recoveryEmail: String(body.email).trim().toLowerCase(), // استرداد فقط — غير موثق (بلا OTP بقرار المالك)
      phoneE164: phone.e164, country: String(body.country || '').slice(0, 60) || null,
      createdAt: nowIso(), lastLoginAt: null,
    };
    store.data.accounts.push(acc);
    // ملف المتداول المتزامن مع عقد المنظومة
    store.data.users.push({
      id: accountId, name: acc.displayName, email: acc.recoveryEmail, username: acc.username,
      publicId: `AYZ-${70000 + (store.data.idCounters['u'] % 9000)}`, state: 'active', tier: 'free',
      expiry: null, registeredAt: acc.createdAt, lastActivity: acc.createdAt, openTickets: 0,
      phoneE164: phone.e164, country: acc.country, language: String(body.language || 'ar').slice(0, 2),
      notificationsEnabled: true, method: null, activatedBy: null,
    });
    // أسئلة الاسترداد — الإجابات hash فقط (لا نص واضح ولا عرض في الملف)
    for (const qa of validQs.slice(0, 4)) {
      const h = cryptoCore.hashRecoveryAnswer(qa.answer);
      store.data.recoveryQuestions.push({ accountId, question: String(qa.question).slice(0, 140), answerHash: h.hash, salt: h.salt, createdAt: acc.createdAt });
    }
    // Recovery Codes عالية العشوائية — تُعرض مرة واحدة عند التسجيل (حفظها مسؤولية المستخدم)
    const codes = Array.from({ length: RECOVERY_CODE_COUNT }, () => cryptoCore.randomToken(6).replace(/[-_]/g, 'x').slice(0, 12).toUpperCase());
    for (const c of codes) store.data.recoveryCodes.push({ accountId, codeHash: cryptoCore.sha256Hex(c), used: false, createdAt: acc.createdAt });

    const sub = sessions.createSession(acc, { deviceId: body.device_id, platform: body.platform, ua, ip });
    store.data.loginHistory.unshift({ id: store.nextId('lh', 3), at: acc.createdAt, accountId, username: acc.username, result: 'registered', ip, device: ua.slice(0, 80), mfa: false });
    store.save();
    audit({ actorType: 'account', actorId: acc.id, actorName: acc.username, action: 'auth.register', targetType: 'account', targetId: acc.id, reason: 'إنشاء حساب AYZR — بلا OTP بقرار المالك، البريد غير موثق', ip, ua, app: 'user' });
    return ok(res, {
      access_token: sub.accessToken, refresh_token: sub.refreshToken, token: sub.accessToken, // token مفتاح التوافق مع التطبيق
      user: userPublic(store, acc),
      recovery_codes: codes,
      notices: ['البريد الإلكتروني مسجل للاسترداد ولم يتم التحقق من ملكيته', 'احفظ رموز الاسترداد في مكان آمن — تُعرض مرة واحدة'],
    });
  }

  // ---------------- AYZR Account: دخول (اسم مستخدم أو بريد + كلمة مرور) ----------------

  if (p === '/auth/login' && req.method === 'POST') {
    if (!rl.rateLimit(`login:${ip}`, cfg.RATE_LOGIN_MAX, cfg.RATE_LOGIN_WINDOW_SEC * 1000)) return fail(res, 429, 'rate_limited');
    const locked = rl.isLocked('login', body.username || body.email, ip);
    if (locked) return fail(res, 429, 'login_locked', { lockedUntil: new Date(locked.lockedUntil).toISOString() });
    const ident = String(body.username || body.email || '').trim().toLowerCase();
    const acc = store.data.accounts.find(a => (a.username === ident || a.recoveryEmail === ident) && a.status === 'active');
    if (!acc || !cryptoCore.verifyPassword(body.password, acc.passwordSalt, acc.passwordHash)) {
      rl.recordFail('login', body.username || body.email, ip, 8, 15 * 60000);
      store.data.loginHistory.unshift({ id: store.nextId('lh', 3), at: nowIso(), accountId: acc?.id || null, username: ident, result: 'failed', ip, device: ua.slice(0, 80), mfa: false });
      store.save();
      audit({ actorName: ident, action: 'auth.login', targetType: 'account', targetId: acc?.id || null, result: 'denied', reason: 'بيانات دخول غير صحيحة', ip, ua, app: 'user' });
      return fail(res, 401, 'invalid_credentials'); // نفس الرد للعنوان الخطأ وكلمة المرور — لا كشف وجود
    }
    rl.clearFails('login', ident, ip);
    acc.lastLoginAt = nowIso();
    const sub = sessions.createSession(acc, { deviceId: body.device_id, platform: body.platform, ua, ip });
    const u = store.data.users.find(x => x.id === acc.id);
    if (u) u.lastActivity = nowIso();
    store.data.loginHistory.unshift({ id: store.nextId('lh', 3), at: nowIso(), accountId: acc.id, username: acc.username, result: 'success', ip, device: ua.slice(0, 80), mfa: false });
    store.save();
    audit({ actorType: 'account', actorId: acc.id, actorName: acc.username, action: 'auth.login', targetType: 'account', targetId: acc.id, ip, ua, app: 'user' });
    return ok(res, { access_token: sub.accessToken, refresh_token: sub.refreshToken, token: sub.accessToken, user: userPublic(store, acc) });
  }

  // ---------------- تجديد الجلسة (Persistent Sessions + Rotation) ----------------
  if (p === '/auth/refresh' && req.method === 'POST') {
    const r = sessions.rotateRefresh(body.refresh_token, { ua, ip });
    if (r.error) {
      audit({ action: 'auth.refresh', result: r.error === 'refresh_reuse_detected' ? 'reuse_detected' : 'denied', targetType: 'session', reason: r.error, ip, ua, app: 'user' });
      return fail(res, 401, r.error, r.revokedFamily ? { family_revoked: true } : undefined);
    }
    const acc = store.data.accounts.find(a => a.id === r.session.accountId);
    return ok(res, { access_token: r.accessToken, refresh_token: r.refreshToken, token: r.accessToken, user: acc ? userPublic(store, acc) : null });
  }

  // ---------------- استرداد الحساب (بلا OTP — أسئلة + أكواد + مراجعة دعم) ----------------
  // الخطوة 0: أسئلة الاسترداد — الاستجابة موحدة دائماً (لا كشف وجود الحساب)
  const GENERIC_QS = ['ما الاسم المستعار الذي اخترته عند التسجيل؟', 'ما المدينة التي اخترتها كتفضيل شخصي؟', 'ما الإجابة السرية التي اخترتها بنفسك؟'];
  if (p === '/recovery/questions' && req.method === 'POST') {
    if (!rl.rateLimit(`recq:${ip}`, 10, 60000)) return fail(res, 429, 'rate_limited');
    const acc = store.data.accounts.find(a => (a.username === String(body.username || '').toLowerCase() || a.recoveryEmail === String(body.username || '').toLowerCase()));
    const questions = acc
      ? store.data.recoveryQuestions.filter(x => x.accountId === acc.id).map(x => x.question)
      : GENERIC_QS;
    return ok(res, { questions: questions.length >= 2 ? questions.slice(0, 3) : GENERIC_QS });
  }

  // الخطوة 1: التحقق من الأسئلة → recovery_session قصيرة (نجاح واحد يكفي من 2+، مع محاولات محدودة وقفل)
  if (p === '/recovery/verify' && req.method === 'POST') {
    if (!rl.rateLimit(`recv:${ip}`, cfg.RATE_RECOVERY_MAX, cfg.RATE_RECOVERY_WINDOW_SEC * 1000)) return fail(res, 429, 'rate_limited');
    const locked = rl.isLocked('recovery', body.username, ip);
    if (locked) return fail(res, 429, 'recovery_locked', { lockedUntil: new Date(locked.lockedUntil).toISOString() });
    const answers = Array.isArray(body.answers) ? body.answers : [];
    const acc = store.data.accounts.find(a => (a.username === String(body.username || '').toLowerCase() || a.recoveryEmail === String(body.username || '').toLowerCase()));
    let pass = null;
    if (acc) {
      const qs = store.data.recoveryQuestions.filter(x => x.accountId === acc.id);
      let hits = 0;
      for (const a of answers) {
        if (qs.some(x => cryptoCore.verifyRecoveryAnswer(a, x.salt, x.answerHash))) hits++;
      }
      if (hits >= Math.min(2, qs.length)) pass = acc;
    }
    if (!pass) {
      rl.recordFail('recovery', body.username, ip, cfg.RATE_RECOVERY_MAX, 15 * 60000);
      store.data.recoveryAttempts.unshift({ id: store.nextId('ra', 3), usernameOrEmail: String(body.username || '').slice(0, 60), ok: false, reasons: ['answers_failed'], at: nowIso(), ip });
      store.save();
      audit({ action: 'recovery.verify', targetType: 'account', result: 'denied', reason: 'إجابات استرداد غير مطابقة', ip, ua, app: 'user' });
      return fail(res, 401, 'recovery_failed'); // موحد — لا كشف وجود الحساب
    }
    const token = cryptoCore.randomToken(24);
    store.data.passwordResets.push({ tokenHash: cryptoCore.sha256Hex(token), accountId: pass.id, used: false, createdAt: nowIso(), expiresAt: new Date(Date.now() + 15 * 60000).toISOString(), via: 'questions' });
    store.data.recoveryAttempts.unshift({ id: store.nextId('ra', 3), usernameOrEmail: pass.username, ok: true, reasons: [], at: nowIso(), ip });
    store.save();
    audit({ actorType: 'account', actorId: pass.id, actorName: pass.username, action: 'recovery.verify', targetType: 'account', targetId: pass.id, result: 'success', ip, ua, app: 'user' });
    return ok(res, { recovery_token: token, expires_in_sec: 900, step: 'reset_password' });
  }

  // الخطوة 1-بديل: رمز استرداد (Recovery Code — استخدام مرة واحدة)
  if (p === '/recovery/code' && req.method === 'POST') {
    if (!rl.rateLimit(`recc:${ip}`, cfg.RATE_RECOVERY_MAX, cfg.RATE_RECOVERY_WINDOW_SEC * 1000)) return fail(res, 429, 'rate_limited');
    const acc = store.data.accounts.find(a => (a.username === String(body.username || '').toLowerCase() || a.recoveryEmail === String(body.username || '').toLowerCase()));
    const code = String(body.code || '').trim().toUpperCase();
    const rec = acc ? store.data.recoveryCodes.find(c => c.accountId === acc.id && !c.used && c.codeHash === cryptoCore.sha256Hex(code)) : null;
    if (!rec) {
      store.data.recoveryAttempts.unshift({ id: store.nextId('ra', 3), usernameOrEmail: String(body.username || '').slice(0, 60), ok: false, reasons: ['code_failed'], at: nowIso(), ip });
      store.save();
      return fail(res, 401, 'recovery_failed');
    }
    rec.used = true; rec.usedAt = nowIso();
    const token = cryptoCore.randomToken(24);
    store.data.passwordResets.push({ tokenHash: cryptoCore.sha256Hex(token), accountId: acc.id, used: false, createdAt: nowIso(), expiresAt: new Date(Date.now() + 15 * 60000).toISOString(), via: 'code' });
    store.save();
    audit({ actorType: 'account', actorId: acc.id, actorName: acc.username, action: 'recovery.code_use', targetType: 'account', targetId: acc.id, result: 'success', ip, ua, app: 'user' });
    return ok(res, { recovery_token: token, expires_in_sec: 900, step: 'reset_password', note: 'رمز الاسترداد استُهلك — أنشئ أكواداً جديدة بعد الدخول' });
  }

  // الخطوة 2: إعادة تعيين كلمة المرور بـrecovery_token → إلغاء كل الجلسات
  if (p === '/recovery/reset' && req.method === 'POST') {
    const pw = passwordPolicy(body.new_password);
    if (!pw.ok) return fail(res, 400, pw.error, { rule: pw.rule });
    const h = cryptoCore.sha256Hex(String(body.recovery_token || ''));
    const reset = store.data.passwordResets.find(r => r.tokenHash === h && !r.used && r.expiresAt > nowIso());
    if (!reset) return fail(res, 401, 'invalid_recovery_token');
    reset.used = true; reset.usedAt = nowIso();
    const acc = store.data.accounts.find(a => a.id === reset.accountId);
    const { salt, hash } = cryptoCore.hashPassword(body.new_password);
    acc.passwordSalt = salt; acc.passwordHash = hash;
    const revoked = sessions.revokeAccountSessions(acc.id);
    store.save();
    audit({ actorType: 'account', actorId: acc.id, actorName: acc.username, action: 'recovery.reset_password', targetType: 'account', targetId: acc.id, result: 'success', reason: `استرداد عبر ${reset.via} — أُلغيت ${revoked} جلسة`, ip, ua, app: 'user' });
    return ok(res, { ok: true, sessions_revoked: revoked, note: 'سجل الدخول من جديد بكلمة المرور الجديدة' });
  }

  // ---------------- من هذه النقطة: يتطلب Access Token ----------------
  // نطاق صارم: هذه البوابة تخدم مسارات AYZR User فقط — غير ذلك تمرير للبوابات التالية
  const USER_PREFIXES = ['/auth/', '/recovery/', '/banners', '/ads/', '/support/channels', '/disclaimer/', '/recommendations', '/community/', '/profile', '/settings', '/support/tickets', '/analyst/chat/', '/api/v1/', '/market/', '/news/', '/stats/'];
  if (!USER_PREFIXES.some(pre => p === pre.replace(/\/$/, '') || p.startsWith(pre))) return null;
  const ctxAuth = requireAuth(req, res, store);
  if (!ctxAuth) return null;
  const { account, session, profile: u } = ctxAuth;

  // GET /auth/me — ملف متوافق مع UserModel
  if (p === '/auth/me' && req.method === 'GET') {
    return ok(res, { user: userPublic(store, account), session: { id: session.id, platform: session.platform, createdAt: session.createdAt } });
  }

  // POST /auth/logout — الجلسة الحالية فقط
  if (p === '/auth/logout' && req.method === 'POST') {
    sessions.revokeSession(session.id);
    audit({ actorType: 'account', actorId: account.id, actorName: account.username, action: 'auth.logout', targetType: 'session', targetId: session.id, ip, ua, app: 'user' });
    return ok(res, { ok: true });
  }

  // POST /auth/logout-all — الخروج من جميع الأجهزة
  if (p === '/auth/logout-all' && req.method === 'POST') {
    const n = sessions.revokeAccountSessions(account.id);
    audit({ actorType: 'account', actorId: account.id, actorName: account.username, action: 'auth.logout_all', targetType: 'account', targetId: account.id, result: 'success', reason: `أُلغيت ${n} جلسة`, ip, ua, app: 'user' });
    return ok(res, { ok: true, sessions_revoked: n });
  }

  // تغيير كلمة المرور → إلغاء بقية الجلسات (يبقى جهاز الحالي)
  if (p === '/auth/password/change' && req.method === 'POST') {
    if (!cryptoCore.verifyPassword(body.current_password, account.passwordSalt, account.passwordHash)) return fail(res, 401, 'invalid_credentials');
    const pw = passwordPolicy(body.new_password);
    if (!pw.ok) return fail(res, 400, pw.error, { rule: pw.rule });
    const { salt, hash } = cryptoCore.hashPassword(body.new_password);
    account.passwordSalt = salt; account.passwordHash = hash;
    const n = sessions.revokeAccountSessions(account.id, { exceptSessionId: session.id });
    store.save();
    audit({ actorType: 'account', actorId: account.id, actorName: account.username, action: 'auth.password_change', targetType: 'account', targetId: account.id, reason: body.reason || 'تغيير ذاتي من التطبيق', before: null, after: { revokedSessions: n }, ip, ua, app: 'user' });
    return ok(res, { ok: true, other_sessions_revoked: n });
  }

  // الأجهزة المرتبطة + إلغاء جهاز بعينه
  if (p === '/auth/devices' && req.method === 'GET') {
    const list = sessions.activeSessions(account.id).map(s => ({ id: s.id, device_id: s.deviceId, platform: s.platform, ua: s.ua, ip: s.ip, created_at: s.createdAt, last_refresh: s.lastRefresh, current: s.id === session.id }));
    return ok(res, { items: list, total: list.length });
  }
  const devMatch = p.match(/^\/auth\/devices\/([^/]+)$/);
  if (devMatch && req.method === 'DELETE') {
    const target = sessions.activeSessions(account.id).find(s => s.id === devMatch[1] || s.deviceId === devMatch[1]);
    if (!target) return fail(res, 404, 'session_not_found');
    sessions.revokeSession(target.id);
    audit({ actorType: 'account', actorId: account.id, actorName: account.username, action: 'auth.device_revoke', targetType: 'session', targetId: target.id, ip, ua, app: 'user' });
    return ok(res, { ok: true });
  }

  // Recovery Codes جديدة (بجلسة صالحة) — تُعرض مرة واحدة
  if (p === '/auth/recovery-codes/regenerate' && req.method === 'POST') {
    store.data.recoveryCodes = store.data.recoveryCodes.filter(c => c.accountId !== account.id);
    const codes = Array.from({ length: RECOVERY_CODE_COUNT }, () => cryptoCore.randomToken(6).replace(/[-_]/g, 'x').slice(0, 12).toUpperCase());
    for (const c of codes) store.data.recoveryCodes.push({ accountId: account.id, codeHash: cryptoCore.sha256Hex(c), used: false, createdAt: nowIso() });
    store.save();
    audit({ actorType: 'account', actorId: account.id, actorName: account.username, action: 'auth.recovery_codes_regenerate', targetType: 'account', targetId: account.id, ip, ua, app: 'user' });
    return ok(res, { recovery_codes: codes, warning: 'تُعرض مرة واحدة — الأكواد القديمة أُبطلت' });
  }

  // ---------------- Device Tokens (Push) ----------------
  if (p === '/api/v1/devices' && req.method === 'POST') {
    const platform = ['android', 'ios', 'web'].includes(body.platform) ? body.platform : 'android';
    const token = String(body.push_token || '').slice(0, 300);
    if (!token) return fail(res, 400, 'push_token_required');
    let dev = store.data.pushTokens.find(t => t.accountId === account.id && t.platform === platform && t.token === token);
    if (dev) { dev.active = true; dev.updatedAt = nowIso(); }
    else {
      dev = { id: store.nextId('pt', 3), accountId: account.id, deviceId: String(body.device_id || '').slice(0, 80) || null, platform, token, active: true, createdAt: nowIso(), updatedAt: nowIso(), lastError: null };
      store.data.pushTokens.push(dev);
    }
    if (body.device_id) {
      const sess = store.data.sessions.find(s => s.id === session.id);
      if (sess && !sess.deviceId) { sess.deviceId = String(body.device_id).slice(0, 80); }
    }
    store.save();
    audit({ actorType: 'account', actorId: account.id, actorName: account.username, action: 'devices.register', targetType: 'device', targetId: dev.id, reason: `platform=${platform}`, ip, ua, app: 'user' });
    return ok(res, { device: { id: dev.id, platform: dev.platform, active: dev.active } });
  }
  if (p === '/api/v1/devices' && req.method === 'GET') {
    return ok(res, { items: store.data.pushTokens.filter(t => t.accountId === account.id).map(t => ({ id: t.id, platform: t.platform, active: t.active, created_at: t.createdAt, last_error: t.lastError })) });
  }

  // ---------------- صندوق الإشعارات ----------------
  if (p === '/api/v1/notifications' && req.method === 'GET') {
    let list = store.data.notifications.filter(n => n.userId === account.id);
    const unreadOnly = q.get('unread') === 'true';
    if (unreadOnly) list = list.filter(n => !n.readAt);
    const page = paginate(list, q, 30);
    const loc = require('../modules/localization/service');
    const lang = u?.language || 'ar';
    return ok(res, {
      items: page.items.map(n => {
        const v = loc.notifView(n, lang);
        return { id: n.id, type: n.type, title: v.title, body: v.body, deep_link: n.deepLink, payload: n.payload, read: !!n.readAt, created_at: n.createdAt, priority: n.priority };
      }),
      unread: list.filter(n => !n.readAt).length, page: page.page, total: page.total,
    });
  }
  const notifMatch = p.match(/^\/api\/v1\/notifications\/([^/]+)\/(read|opened)$/);
  if (notifMatch && req.method === 'POST') {
    const n = store.data.notifications.find(x => x.id === notifMatch[1] && x.userId === account.id);
    if (!n) return fail(res, 404, 'notification_not_found');
    notify.markOpened(n.id, account.id);
    return ok(res, { ok: true });
  }
  if (p === '/api/v1/notifications/read-all' && req.method === 'POST') {
    for (const n of store.data.notifications) if (n.userId === account.id && !n.readAt) n.readAt = nowIso();
    store.save();
    return ok(res, { ok: true });
  }

  // ---------------- إخلاء المسؤولية (مرة واحدة لكل إصدار) ----------------
  if (p === '/disclaimer/current' && req.method === 'GET') {
    const active = store.data.disclaimerVersions.find(v => v.active) || { version: cfg.DISCLAIMER_VERSION, textAr: 'تُعرض التوصيات والمعلومات الواردة في AYZR لأغراض معلوماتية وتعليمية، ولا تمثل ضماناً للربح أو توصية ملزمة بتنفيذ أي صفقة. تنطوي أسواق المال، ومنها الذهب، على مخاطر وقد تؤدي إلى خسارة رأس المال. يتحمل المستخدم مسؤولية قراراته واستثماراته وإدارة مخاطره، ولا تضمن AYZR تحقيق أي نتيجة مالية.', textEn: null };
    const consent = store.data.consents.find(c => c.accountId === account.id && c.version === active.version);
    return ok(res, { version: active.version, text_ar: active.textAr, text_en: active.textEn || null, accepted: !!consent, accepted_at: consent?.acceptedAt || null, requires_acceptance: !consent });
  }
  if (p === '/disclaimer/accept' && req.method === 'POST') {
    const active = store.data.disclaimerVersions.find(v => v.active) || { version: cfg.DISCLAIMER_VERSION };
    if (store.data.consents.some(c => c.accountId === account.id && c.version === active.version)) return ok(res, { ok: true, duplicate: true });
    store.data.consents.push({ accountId: account.id, version: active.version, locale: String(body.locale || 'ar').slice(0, 5), appVersion: String(body.app_version || '').slice(0, 20) || null, acceptedAt: nowIso() });
    store.save();
    audit({ actorType: 'account', actorId: account.id, actorName: account.username, action: 'disclaimer.accept', targetType: 'disclaimer_version', targetId: active.version, after: { locale: body.locale || 'ar', appVersion: body.app_version || null }, ip, ua, app: 'user' });
    return ok(res, { ok: true, version: active.version });
  }

  // ---------------- قنوات الدعم (من إعدادات المالك — لا ثوابت في الكود) ----------------
  if (p === '/support/channels' && req.method === 'GET') {
    const ch = store.data.supportChannels;
    const items = [];
    if (ch.telegram?.enabled && ch.telegram.username) items.push({ kind: 'telegram', url: `https://t.me/${ch.telegram.username}`, label: 'Telegram' });
    if (ch.whatsapp?.enabled && ch.whatsapp.phoneE164) items.push({ kind: 'whatsapp', url: `https://wa.me/${ch.whatsapp.phoneE164.replace('+', '')}`, label: 'WhatsApp' });
    items.sort((a, b) => (ch.order || []).indexOf(a.kind) - (ch.order || []).indexOf(b.kind));
    return ok(res, { items, helper_text_ar: ch.helperTextAr || '', updated_at: ch.updatedAt });
  }

  // ---------------- البانرات والإعلانات (استهداف + جدولة من الإدارة) ----------------
  if (p === '/banners' && req.method === 'GET') {
    const now = nowIso();
    const platform = (req.headers['x-platform'] || q.get('platform') || 'all').toLowerCase();
    const rawLang = String(q.get('lang') || 'ar').slice(0, 2);
    const lang = ['ar', 'en', 'tr'].includes(rawLang) ? rawLang : 'ar';
    const position = q.get('position') || null;
    const tier = u?.tier || 'free';
    const isGuest = !!account.isGuest;
    const i18n = (o, fallback) => (o && typeof o === 'object') ? (o[lang] || o.ar || fallback || '') : (fallback || o || '');
    const items = store.data.banners
      .filter(b => b.status === 'active')
      .filter(b => (!b.schedule?.start || b.schedule.start <= now) && (!b.schedule?.end || b.schedule.end >= now))
      // استهداف مدمج: جمهور (tier/ضيف) + منصة + لغات متعددة + مواضع (قسم 7.2/7.3)
      .filter(b => {
        const t = b.targeting || {};
        const tierOk = !t.audience || t.audience === 'all' || t.audience === tier || (t.audience === 'guest' && isGuest) || (!isGuest && tier === 'vip' && t.audience === 'vip');
        const tiersOk = !Array.isArray(t.tiers) || !t.tiers.length || t.tiers.includes('all') || t.tiers.includes(tier) || (t.tiers.includes('guest') && isGuest);
        return tierOk && tiersOk;
      })
      .filter(b => !b.targeting?.platform || b.targeting.platform === 'all' || b.targeting.platform === platform)
      .filter(b => {
        const ls = b.targeting?.languages;
        return !Array.isArray(ls) || !ls.length || ls.includes(lang);
      })
      .filter(b => !position || !b.positions?.length || b.positions.includes(position))
      .sort((a, b2) => (b2.priority ?? 0) - (a.priority ?? 0) || (a.order ?? 0) - (b2.order ?? 0));
    return ok(res, {
      items: items.map(b => ({
        id: b.id,
        // عقد متوافق مع التطبيقات القائمة + حقول اللغة المطلوبة بلغة الطالب
        title: i18n(b.title_i18n, b.title), subtitle: i18n(b.subtitle_i18n, b.subtitle),
        title_i18n: b.title_i18n || null, subtitle_i18n: b.subtitle_i18n || null,
        image: b.imageUrl, image_url: b.imageUrl,
        cta_label: i18n(b.cta_label_i18n, b.ctaLabel), cta_route: b.ctaRoute, cta_kind: b.ctaKind,
        positions: b.positions || null, order: b.order, priority: b.priority ?? 0, type: b.type,
      })),
      lang,
    });
  }
  const adMatch = p.match(/^\/ads\/(impression|click)$/);
  if (adMatch && req.method === 'POST') {
    const b = store.data.banners.find(x => x.id === String(body.banner_id || ''));
    if (!b) return fail(res, 404, 'banner_not_found');
    store.data.adEvents.unshift({ id: store.nextId('ae', 4), bannerId: b.id, userId: account.id, kind: adMatch[1], platform: (req.headers['x-platform'] || 'android'), at: nowIso() });
    if (store.data.adEvents.length > 20000) store.data.adEvents = store.data.adEvents.slice(0, 20000);
    store.save();
    return ok(res, { ok: true });
  }

  // ---------------- التوصيات (قراءة وفق الجمهور) ----------------
  if (p === '/recommendations' && req.method === 'GET') {
    let list = store.data.recommendations.filter(r => visibleToUser(r, u));
    const status = q.get('status'); if (status && status !== 'all') list = list.filter(r => r.status === status);
    list = list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const page = paginate(list, q, 20);
    return ok(res, { items: page.items.map(r => recView(store, r, ctxAuth)), page: page.page, total: page.total });
  }
  const recMatch = p.match(/^\/recommendations\/([^/]+)$/);
  if (recMatch && req.method === 'GET') {
    const r = store.data.recommendations.find(x => x.id === recMatch[1]);
    if (!r || !visibleToUser(r, u)) return fail(res, 404, 'not_found');
    return ok(res, recView(store, r, ctxAuth));
  }
  const likeMatch = p.match(/^\/recommendations\/([^/]+)\/(like|register)$/);
  if (likeMatch && req.method === 'POST') {
    const r = store.data.recommendations.find(x => x.id === likeMatch[1]);
    if (!r || !visibleToUser(r, u)) return fail(res, 404, 'not_found');
    const key = likeMatch[2] === 'like' ? 'likedBy' : 'registeredBy';
    r[key] = r[key] || [];
    if (!r[key].includes(account.id)) r[key].push(account.id);
    r.likes = (r.likedBy || []).length; r.registrations = (r.registeredBy || []).length;
    store.save();
    return ok(res, { likes: r.likes, liked: (r.likedBy || []).includes(account.id), registrations: r.registrations, registered: (r.registeredBy || []).includes(account.id) });
  }
  if (likeMatch && req.method === 'DELETE') {
    const r = store.data.recommendations.find(x => x.id === likeMatch[1]);
    if (!r) return fail(res, 404, 'not_found');
    const key = likeMatch[2] === 'like' ? 'likedBy' : 'registeredBy';
    r[key] = (r[key] || []).filter(x => x !== account.id);
    r.likes = (r.likedBy || []).length; r.registrations = (r.registeredBy || []).length;
    store.save();
    return ok(res, { likes: r.likes, liked: false, registrations: r.registrations, registered: false });
  }

  // ---------------- المجتمع والملف والأداء والإعدادات ----------------
  if (p === '/community/top' && req.method === 'GET') {
    const items = store.data.users.filter(x => x.state === 'active').slice(0, 20)
      .map((x, i) => ({ rank: i + 1, id: x.id, name: x.name, public_id: x.publicId, net_points: Math.max(0, 320 - i * 11), win_rate: [68, 71, 64, 75, 62][i % 5], streak: i % 7, tier: x.tier }));
    return ok(res, { items });
  }
  if (p === '/community/me' && req.method === 'GET') {
    return ok(res, { public_id: u?.publicId || '', net_points: 0, win_rate: 0, streak: 0, trades: 0 });
  }
  if (p === '/profile' && req.method === 'GET') {
    const sub = store.data.subscriptions.find(s => s.userId === account.id && s.state === 'active');
    return ok(res, { user: userPublic(store, account), tier: u?.tier || 'free', renewal_date: sub?.expiry || null, subscription: sub ? { id: sub.id, plan: sub.plan, state: sub.state, expiry: sub.expiry } : null });
  }
  if (p === '/profile/performance' && req.method === 'GET') {
    const recs = store.data.recommendations.filter(r => (r.registeredBy || []).includes(account.id));
    const wins = recs.filter(r => ['tp3', 'closed'].includes(r.status)).length;
    return ok(res, { net_points: 0, win_rate: recs.length ? Math.round((wins / recs.length) * 100) : 0, streak: 0, trades: recs.length, last_trades: recs.slice(0, 10).map(r => ({ id: r.id, direction: r.direction, result: r.status })) });
  }
  if (p === '/settings' && req.method === 'GET') {
    return ok(res, { settings: { language: u?.language || 'ar', notifications_enabled: u?.notificationsEnabled !== false, ...(u?.notificationPrefs || {}) } });
  }
  if (p === '/settings' && req.method === 'PUT') {
    const s = body.settings || body;
    if (s.language) {
      // اللغات الرسمية فقط — لا لغات خارج القائمة المدعومة (ar/en/tr)
      const lang = String(s.language).slice(0, 2).toLowerCase();
      if (['ar', 'en', 'tr'].includes(lang)) u.language = lang;
    }
    if (s.notifications_enabled !== undefined) u.notificationsEnabled = !!s.notifications_enabled;
    // تفضيلات الإشعارات التفصيلية (عقد تطبيق المستخدم U18) — تُقرأ عند بناء الإشعارات
    const prefKeys = ['new_rec', 'tp_hit', 'be_secured', 'analyst_updates'];
    for (const k of prefKeys) if (s[k] !== undefined) {
      u.notificationPrefs = u.notificationPrefs || {};
      u.notificationPrefs[k] = !!s[k];
    }
    store.save();
    return ok(res, { settings: { language: u.language, notifications_enabled: u.notificationsEnabled, ...(u.notificationPrefs || {}) } });
  }

  // ---------------- تذاكر الدعم (عقد المستخدم) ----------------
  function ticketUserView(t) {
    const msgs = store.data.ticketMessages[t.id] || [];
    const last = msgs.filter(m => m.author !== 'note').slice(-1)[0];
    return { id: t.id, subject: t.subject, status: t.status, last_message: last?.body || null, created_at: t.createdAt, updated_at: t.updatedAt };
  }
  if (p === '/support/tickets' && req.method === 'GET') {
    const list = store.data.tickets.filter(t => t.userId === account.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return ok(res, { items: list.map(ticketUserView) });
  }
  if (p === '/support/tickets' && req.method === 'POST') {
    if (!body.subject || String(body.subject).trim().length < 3) return fail(res, 400, 'subject_required');
    const t = {
      id: store.nextId('tk', 4), userId: account.id, subject: String(body.subject).slice(0, 140),
      status: 'open', priority: 'normal', assigneeId: null, assigneeName: null,
      createdAt: nowIso(), updatedAt: nowIso(),
    };
    store.data.tickets.unshift(t);
    store.data.ticketMessages[t.id] = body.message ? [{ id: `m-${Date.now()}`, author: 'user', body: String(body.message).slice(0, 4000), createdAt: nowIso(), authorName: u?.name || account.username }] : [];
    store.save();
    audit({ actorType: 'account', actorId: account.id, actorName: account.username, action: 'tickets.create', targetType: 'ticket', targetId: t.id, ip, ua, app: 'user' });
    notify.inboxStaff('ticket_new', `تذكرة جديدة: ${t.subject}`, `من ${u?.name || account.username}`, { ticketId: t.id }, `/staff/tickets/${t.id}`);
    return ok(res, { ticket: ticketUserView(t) });
  }
  const tkMatch = p.match(/^\/support\/tickets\/([^/]+)$/);
  if (tkMatch && req.method === 'GET') {
    const t = store.data.tickets.find(x => x.id === tkMatch[1] && x.userId === account.id);
    if (!t) return fail(res, 404, 'not_found');
    const msgs = (store.data.ticketMessages[t.id] || []).filter(m => m.author !== 'note'); // الملاحظات الداخلية لا تظهر للمستخدم أبداً
    return ok(res, { ticket: ticketUserView(t), messages: msgs.map(m => ({ id: m.id, text: m.body, message: m.body, me: m.author === 'user', sender: m.author === 'user' ? 'user' : 'support', created_at: m.createdAt, image: m.imageUrl || null })) });
  }
  const tkMsgMatch = p.match(/^\/support\/tickets\/([^/]+)\/messages$/);
  if (tkMsgMatch && req.method === 'POST') {
    const t = store.data.tickets.find(x => x.id === tkMsgMatch[1] && x.userId === account.id);
    if (!t) return fail(res, 404, 'not_found');
    if (!body.message && !body.text) return fail(res, 400, 'message_required');
    const m = { id: `m-${Date.now()}`, author: 'user', body: String(body.message || body.text).slice(0, 4000), createdAt: nowIso(), authorName: u?.name || account.username, imageUrl: body.image_url || null };
    (store.data.ticketMessages[t.id] = store.data.ticketMessages[t.id] || []).push(m);
    t.updatedAt = nowIso();
    store.save();
    // إشعار فريق الدعم (فوري داخل لوحاتهم) + حدث Outbox للمستخدمين المعنيين
    notify.inboxStaff('ticket_message', `رسالة جديدة على ${t.id}`, String(m.body).slice(0, 80), { ticketId: t.id }, `/staff/tickets/${t.id}`);
    ws.broadcast('chat:ticket:message', { ticket_id: t.id, message: { id: m.id, text: m.body, created_at: m.createdAt } }, { room: 'staff' });
    return ok(res, { message: { id: m.id, text: m.body, me: true, created_at: m.createdAt } });
  }

  // ---------------- VIP Chat (محادثة المحلل) ----------------
  if (p === '/analyst/chat/messages' && req.method === 'GET') {
    const conv = store.data.vipConversations.find(c => c.userId === account.id) || (u?.tier === 'vip' ? (() => {
      const analyst = store.data.accounts.find(a => a.role === 'analyst' && a.status === 'active');
      const c = { id: store.nextId('vc', 3), userId: account.id, analystId: analyst?.id || null, createdAt: nowIso() };
      store.data.vipConversations.push(c); store.save(); return c;
    })() : null);
    if (!conv) return fail(res, 403, 'vip_required');
    const loc = require('../modules/localization/service');
    const msgs = (store.data.vipMessages[conv.id] || []).slice(-100);
    return ok(res, { messages: msgs.map(m => {
      const me = m.authorId === account.id;
      let text = m.body, translation_status = 'source';
      if (!me && m.authorRole === 'analyst') {
        const l = loc.resolve(m.id, u?.language || 'ar');
        if (l.text) text = l.text;
        translation_status = l.translationStatus;
      }
      return { id: m.id, text, message: text, text_original: m.body, translation_status, me, sender: m.authorRole, created_at: m.createdAt, image: m.imageUrl || null };
    }) });
  }
  if (p === '/analyst/chat/messages' && req.method === 'POST') {
    const conv = store.data.vipConversations.find(c => c.userId === account.id);
    if (!conv) return fail(res, 403, 'vip_required');
    const text = String(body.message || body.text || '').slice(0, 2000);
    if (!text) return fail(res, 400, 'message_required');
    const m = { id: `vm-${Date.now()}`, conversationId: conv.id, authorId: account.id, authorRole: 'trader', authorName: u?.name || account.username, body: text, createdAt: nowIso(), imageUrl: body.image_url || null };
    (store.data.vipMessages[conv.id] = store.data.vipMessages[conv.id] || []).push(m);
    store.save();
    // الأصل بلسغة المستخدم محفوظ دون استبدال + ترجمة عربية مساعدة خلفية للمحلل
    try { require('../modules/localization/service').ensureTranslations({ contentId: m.id, type: 'vip_reply', sourceText: text, sourceLang: u?.language || 'ar', targetLangs: ['ar'], correlationId: conv.id }); } catch { }
    // إشعار المحلل فوراً + بث حي: النص الأصلي كما كتبه المستخدم (لا استبدال أبداً)
    notify.inboxRole('analyst', 'analyst_message', 'رسالة VIP جديدة', `${m.authorName}: ${text.slice(0, 60)}`, { conversationId: conv.id }, '/analyst/inbox');
    ws.broadcastLocalized('chat:vip:message', () => ({ kind: 'vip', text, text_original: text, translation_status: 'source', author: m.authorName, sender: 'trader', created_at: m.createdAt }), { room: 'analyst:' + (conv.analystId || '') });
    ws.broadcast('chat:vip:message', { kind: 'vip', text, text_original: text, translation_status: 'source', author: m.authorName, sender: 'trader', created_at: m.createdAt }, { room: 'staff' });
    ws.broadcast('chat:vip:message', { conversation_id: conv.id, message: { id: m.id, text: m.body, sender: 'user', created_at: m.createdAt } }, { room: `analyst:${conv.analystId}` });
    return ok(res, { message: { id: m.id, text: m.body, me: true, created_at: m.createdAt } });
  }

  // ---------------- شاشة السوق (توافق Home) ----------------
  if (p === '/market/session' && req.method === 'GET') {
    const h = new Date().getUTCHours();
    const open = h >= 1 && h < 23; // تقريب تشغيلي — المصدر الرسمي عند ربط تغذية السوق
    return ok(res, { session: 'XAU/USD', phase: open ? 'London/NY overlap' : 'Sydney/Asia', active: open, is_open: open, detail: open ? 'سوق مفتوح' : 'سوق مغلق' });
  }
  if (p === '/news/upcoming' && req.method === 'GET') {
    const ev = store.data.market.calendar?.[0];
    if (!ev) return ok(res, {});
    // الحدث يُكتب بالعربية في المصدر ويُعرض بلغة القارئ — الأصل محفوظ كما هو.
    const loc = require('../modules/localization/service');
    const rawLang = String(q.get('lang') || u?.language || 'ar').slice(0, 2);
    const lang = ['ar', 'en', 'tr'].includes(rawLang) ? rawLang : 'ar';
    const contentId = 'cal-' + loc.hashText(ev.title);
    const r = loc.resolve(contentId, lang);
    if (r.translationStatus === 'none') {
      loc.ensureTranslations({ contentId, type: 'market_calendar', sourceText: ev.title, targetLangs: ['en', 'tr'] });
    }
    return ok(res, {
      title: r.text || ev.title, event: r.text || ev.title, title_original: ev.title,
      translation_status: r.translationStatus, published_at: ev.at, time: ev.at, impact: ev.impact,
    });
  }
  if (p === '/stats/platform' && req.method === 'GET') {
    const recs = store.data.recommendations;
    const wins = recs.filter(r => ['tp3', 'closed'].includes(r.status)).length;
    return ok(res, { users: store.data.users.filter(x => x.state === 'active').length, users_count: store.data.users.length, total_profits: wins * 42, avg_vip_profit: recs.length ? Math.round(wins / recs.length * 100) : 0 });
  }

  return null;
};
