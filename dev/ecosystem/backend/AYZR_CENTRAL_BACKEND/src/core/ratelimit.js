'use strict';
/** تحديد المعدل (نافذة منزلقة بالذاكرة) + قفل محاولات الدخول والاسترداد. */
'use strict';
const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter(t => now - t < windowMs);
  arr.push(now); buckets.set(key, arr);
  return arr.length <= max;
}
const fails = new Map();
function failKey(scope, id, ip) { return `${scope}:${String(id || '').toLowerCase()}|${ip}`; }
function isLocked(scope, id, ip) {
  const rec = fails.get(failKey(scope, id, ip));
  return rec && rec.lockedUntil > Date.now() ? rec : null;
}
function recordFail(scope, id, ip, maxFails, lockMs) {
  const k = failKey(scope, id, ip);
  const rec = fails.get(k) || { count: 0, lockedUntil: 0 };
  rec.count += 1;
  if (rec.count >= maxFails) { rec.lockedUntil = Date.now() + lockMs; rec.count = 0; }
  fails.set(k, rec);
}
function clearFails(scope, id, ip) { fails.delete(failKey(scope, id, ip)); }
module.exports = { rateLimit, isLocked, recordFail, clearFails };
