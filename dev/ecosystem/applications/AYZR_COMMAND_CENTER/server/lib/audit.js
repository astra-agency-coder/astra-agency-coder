'use strict';
/**
 * سجل التدقيق — Append-Only بسلسلة hash.
 * كل عملية إدارية مهمة تُسجل بـ: الفاعل، العملية، المستهدف، الوقت، IP والجهاز، السبب، القيم قبل/بعد، النتيجة، Correlation ID.
 * الحماية: سلسلة SHA-256 (كل قيد يحتوي hash السابق)؛ لا توجد أي مسارة تعديل أو حذف في الواجهة البرمجية.
 * التحقق من السلامة متاح عبر /api/security/audit/verify.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const GENESIS = 'AYZR-AUDIT-GENESIS';

class AuditLog {
  constructor(filePath) { this.filePath = filePath; this.seq = 0; this.lastHash = GENESIS; this._loaded = false; }

  _ensure() {
    if (this._loaded) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (fs.existsSync(this.filePath)) {
      const lines = fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean);
      for (const line of lines) {
        try { const e = JSON.parse(line); this.seq = Math.max(this.seq, e.seq); this.lastHash = e.hash; } catch { /* تخطي سطر تالف */ }
      }
    }
    this._loaded = true;
  }

  append(entry) {
    this._ensure();
    const seq = ++this.seq;
    const rec = {
      seq, at: entry.at || new Date().toISOString(),
      actorId: entry.actorId || null, actorName: entry.actorName || null, actorIsOwner: !!entry.actorIsOwner,
      action: entry.action, targetType: entry.targetType || null, targetId: entry.targetId || null, targetName: entry.targetName || null,
      reason: entry.reason || null, before: entry.before === undefined ? null : entry.before, after: entry.after === undefined ? null : entry.after,
      result: entry.result || 'success', ip: entry.ip || null, ua: entry.ua || null,
      correlationId: entry.correlationId || null, source: entry.source || 'command-center',
    };
    rec.prevHash = this.lastHash;
    rec.hash = crypto.createHash('sha256').update(this.lastHash + JSON.stringify({ ...rec, hash: null, prevHash: null })).digest('hex');
    fs.appendFileSync(this.filePath, JSON.stringify(rec) + '\n', 'utf8');
    this.lastHash = rec.hash;
    return rec;
  }

  read({ action, actor, target, from, to, result, limit = 100, offset = 0 } = {}) {
    this._ensure();
    if (!fs.existsSync(this.filePath)) return { items: [], total: 0 };
    const lines = fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean).reverse(); // الأحدث أولاً
    let items = [];
    for (const line of lines) {
      try { items.push(JSON.parse(line)); } catch { }
    }
    const total = items.length;
    if (action) items = items.filter(e => e.action === action);
    if (actor) items = items.filter(e => (e.actorName || '').includes(actor) || (e.actorId || '') === actor);
    if (target) items = items.filter(e => (e.targetName || '').includes(target) || (e.targetId || '') === target);
    if (result) items = items.filter(e => e.result === result);
    if (from) items = items.filter(e => e.at >= from);
    if (to) items = items.filter(e => e.at <= to);
    return { items: items.slice(offset, offset + limit), total };
  }

  // التحقق من سلامة السلسلة كاملة من البداية
  verify() {
    this._ensure();
    if (!fs.existsSync(this.filePath)) return { valid: true, entries: 0, brokenAt: null };
    const lines = fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean);
    let prev = GENESIS, n = 0;
    for (const line of lines) {
      let e; try { e = JSON.parse(line); } catch { return { valid: false, entries: n, brokenAt: n + 1, error: 'سطر غير قابل للتحليل' }; }
      const expected = crypto.createHash('sha256').update(prev + JSON.stringify({ ...e, hash: null, prevHash: null })).digest('hex');
      if (e.prevHash !== prev || e.hash !== expected) return { valid: false, entries: n, brokenAt: e.seq };
      prev = e.hash; n++;
    }
    return { valid: true, entries: n };
  }
}

module.exports = { AuditLog, GENESIS };
