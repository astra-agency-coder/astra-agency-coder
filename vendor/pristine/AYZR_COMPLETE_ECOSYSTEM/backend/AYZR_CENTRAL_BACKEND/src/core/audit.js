'use strict';
/** سجل التدقيق المركزي — Append-Only بسلسلة SHA-256 (نفس نمط Command Center لضمان توافق الفحص). */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cfg = require('../config');
const GENESIS = 'AYZR-CENTRAL-GENESIS';

class AuditLog {
  constructor(filePath = cfg.AUDIT_LOG_PATH) { this.filePath = filePath; this.seq = 0; this.lastHash = GENESIS; this._loaded = false; }
  _ensure() {
    if (this._loaded) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (fs.existsSync(this.filePath)) {
      for (const line of fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean)) {
        try { const e = JSON.parse(line); this.seq = Math.max(this.seq, e.seq); this.lastHash = e.hash; } catch { }
      }
    }
    this._loaded = true;
  }
  append(entry) {
    this._ensure();
    const seq = ++this.seq;
    const rec = {
      seq, at: entry.at || new Date().toISOString(),
      actorType: entry.actorType || 'system', actorId: entry.actorId || null, actorName: entry.actorName || null,
      action: entry.action, targetType: entry.targetType || null, targetId: entry.targetId || null,
      reason: entry.reason || null, before: entry.before === undefined ? null : entry.before, after: entry.after === undefined ? null : entry.after,
      result: entry.result || 'success', ip: entry.ip || null, ua: entry.ua || null, app: entry.app || 'central', correlationId: entry.correlationId || null,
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
    let items = fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).reverse();
    const total = items.length;
    if (action) items = items.filter(e => e.action === action);
    if (actor) items = items.filter(e => (e.actorName || '').includes(actor) || e.actorId === actor);
    if (target) items = items.filter(e => (e.targetName || '').includes(target) || e.targetId === target);
    if (result) items = items.filter(e => e.result === result);
    if (from) items = items.filter(e => e.at >= from);
    if (to) items = items.filter(e => e.at <= to);
    return { items: items.slice(offset, offset + limit), total };
  }
  verify() {
    this._ensure();
    if (!fs.existsSync(this.filePath)) return { valid: true, entries: 0 };
    let prev = GENESIS, n = 0;
    for (const line of fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean)) {
      let e; try { e = JSON.parse(line); } catch { return { valid: false, entries: n, brokenAt: n + 1 }; }
      const expected = crypto.createHash('sha256').update(prev + JSON.stringify({ ...e, hash: null, prevHash: null })).digest('hex');
      if (e.prevHash !== prev || e.hash !== expected) return { valid: false, entries: n, brokenAt: e.seq };
      prev = e.hash; n++;
    }
    return { valid: true, entries: n };
  }
}
module.exports = { AuditLog, GENESIS };
