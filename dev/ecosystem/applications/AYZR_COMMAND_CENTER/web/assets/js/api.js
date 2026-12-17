'use strict';
/**
 * عميل الـAPI: كل الطلبات تحمل الجلسة (كوكي HttpOnly) + توكن CSRF للعمليات المغيّرة.
 * 401 → العودة لشاشة الدخول. 428 reauth_required → فتح نافذة إعادة التحقق تلقائياً.
 */
let CSRF = sessionStorage.getItem('ayzrcc_csrf') || '';

export function setCsrf(token) { CSRF = token || ''; sessionStorage.setItem('ayzrcc_csrf', CSRF); }
export function getCsrf() { return CSRF; }
export const state = { me: null, serverInfo: null };

async function request(method, path, body) {
  const opts = { method, headers: {}, credentials: 'same-origin' };
  if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  if (method !== 'GET' && method !== 'HEAD') opts.headers['X-CSRF-Token'] = CSRF;
  const res = await fetch(path, opts);
  let data = {};
  try { data = await res.json(); } catch { }
  if (res.status === 401 && !path.startsWith('/api/auth/login') && !path.startsWith('/api/auth/mfa')) {
    window.dispatchEvent(new CustomEvent('cc:logout', { detail: 'انتهت الجلسة — سجّل الدخول مجدداً' }));
    throw Object.assign(new Error(data.message || 'unauthorized'), { status: 401 });
  }
  if (!res.ok) throw Object.assign(new Error(data.message || 'api_error'), { status: res.status, data });
  return data;
}

export const get = (p) => request('GET', p);
export const post = (p, b = {}) => request('POST', p, b);
export const patch = (p, b = {}) => request('PATCH', p, b);

/** استدعاء عملية حساسة: عند 428 يفتح إعادة التحقق ثم يعيد المحاولة تلقائياً. */
export async function sensitive(method, path, body, { reauthFn, onReason } = {}) {
  try { return await request(method, path, body); }
  catch (e) {
    if (e.status === 428 && reauthFn) {
      await reauthFn();
      return request(method, path, body);
    }
    throw e;
  }
}

/** تنزيل CSV من نقطة تصدير (تأكيد حساس يمر عبر الواجهة قبلها). */
export async function downloadCsv(path) {
  const res = await fetch(path, { credentials: 'same-origin' });
  if (!res.ok) throw new Error('export_failed');
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = path.split('/').pop() || 'export.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
