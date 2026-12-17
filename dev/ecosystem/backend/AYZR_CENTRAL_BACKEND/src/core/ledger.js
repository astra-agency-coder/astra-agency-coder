'use strict';
/** السجل المالي المركزي — Append-Only بسلسلة SHA-256. التصحيح بقيد منفصل فقط؛ لا تعديل ولا حذف عبر أي مسار API. */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cfg = require('../config');
const GENESIS = 'AYZR-CENTRAL-LEDGER-GENESIS';

class Ledger {
  constructor(filePath = cfg.LEDGER_LOG_PATH) { this.filePath = filePath; this.seq = 0; this.lastHash = GENESIS; this._loaded = false; }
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
  append({ at, type, direction, currency, amount, refTransactionId, subscriptionId, actorName, reason, correlationId, app }) {
    this._ensure();
    const amt = Number(amount);
    if (!isFinite(amt) || amt === 0) throw new Error('ledger_amount_invalid');
    if (!currency) throw new Error('ledger_currency_required');
    const seq = ++this.seq;
    const rec = { seq, at: at || new Date().toISOString(), type, direction, currency, amount: Math.round(amt * 1e8) / 1e8, refTransactionId: refTransactionId || null, subscriptionId: subscriptionId || null, actorName: actorName || null, reason: reason || null, correlationId: correlationId || null, app: app || 'central' };
    rec.prevHash = this.lastHash;
    rec.hash = crypto.createHash('sha256').update(this.lastHash + JSON.stringify({ ...rec, hash: null, prevHash: null })).digest('hex');
    fs.appendFileSync(this.filePath, JSON.stringify(rec) + '\n', 'utf8');
    this.lastHash = rec.hash;
    return rec;
  }
  read({ currency, type, from, to, limit = 100, offset = 0 } = {}) {
    this._ensure();
    if (!fs.existsSync(this.filePath)) return { items: [], total: 0 };
    let items = fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).reverse();
    const total = items.length;
    if (currency) items = items.filter(e => e.currency === currency);
    if (type) items = items.filter(e => e.type === type);
    if (from) items = items.filter(e => e.at >= from);
    if (to) items = items.filter(e => e.at <= to);
    return { items: items.slice(offset, offset + limit), total };
  }
  summary() {
    this._ensure();
    if (!fs.existsSync(this.filePath)) return { currencies: [] };
    const byCur = {};
    for (const line of fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean)) {
      let e; try { e = JSON.parse(line); } catch { continue; }
      byCur[e.currency] = byCur[e.currency] || { currency: e.currency, inflow: 0, outflow: 0, entries: 0 };
      if (e.direction === 'in') byCur[e.currency].inflow += e.amount; else byCur[e.currency].outflow += Math.abs(e.amount);
      byCur[e.currency].entries++;
    }
    return { currencies: Object.values(byCur).map(c => ({ ...c, inflow: Math.round(c.inflow * 1e8) / 1e8, outflow: Math.round(c.outflow * 1e8) / 1e8, net: Math.round((c.inflow - c.outflow) * 1e8) / 1e8 })) };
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
module.exports = { Ledger, GENESIS };
