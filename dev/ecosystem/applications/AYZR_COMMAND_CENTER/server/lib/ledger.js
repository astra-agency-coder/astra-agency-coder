'use strict';
/**
 * السجل المالي غير القابل للتعديل (Immutable Financial Ledger) — Append-Only بسلسلة hash.
 * القاعدة المعتمدة: أي تصحيح مالي = قيد تصحيح/عكس منفصل يشار إلى القيد الأصلي، وليس إعادة كتابة التاريخ المالي.
 * لا يوجد أي مسار API لتعديل أو حذف القيود. الأرصدة والملخصات تُحسب من القيود نفسها لكل عملة (لا خلط عملات).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const GENESIS = 'AYZR-LEDGER-GENESIS';

class Ledger {
  constructor(filePath) { this.filePath = filePath; this.seq = 0; this.lastHash = GENESIS; this._loaded = false; }

  _ensure() {
    if (this._loaded) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (fs.existsSync(this.filePath)) {
      const lines = fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean);
      for (const line of lines) {
        try { const e = JSON.parse(line); this.seq = Math.max(this.seq, e.seq); this.lastHash = e.hash; } catch { }
      }
    }
    this._loaded = true;
  }

  /**
   * أنواع القيود: payment_confirmed (دفع مكتمل) | recharge_confirmed (تعبئة مكتملة)
   * | adjustment (تصحيح بإشارة موجبة/سالبة) | reversal (عكس قيد أصلي)
   * direction: 'in' (دخل منظومة) | 'out' (خروج/تعويض). العملة إلزامية والمبالغ لا تُجمع بين عملات أبداً.
   */
  append({ at, type, direction, currency, amount, refTransactionId, refLedgerSeq, subscriptionId, actorId, actorName, reason, correlationId }) {
    this._ensure();
    const amt = Number(amount);
    if (!isFinite(amt) || amt === 0) throw new Error('ledger_amount_invalid');
    if (!currency) throw new Error('ledger_currency_required');
    const seq = ++this.seq;
    const rec = {
      seq, at: at || new Date().toISOString(), type, direction, currency,
      amount: Math.round(amt * 1e8) / 1e8,
      refTransactionId: refTransactionId || null, refLedgerSeq: refLedgerSeq || null,
      subscriptionId: subscriptionId || null, actorId: actorId || null, actorName: actorName || null,
      reason: reason || null, correlationId: correlationId || null,
    };
    rec.prevHash = this.lastHash;
    rec.hash = crypto.createHash('sha256').update(this.lastHash + JSON.stringify({ ...rec, hash: null, prevHash: null })).digest('hex');
    fs.appendFileSync(this.filePath, JSON.stringify(rec) + '\n', 'utf8');
    this.lastHash = rec.hash;
    return rec;
  }

  read({ currency, type, from, to, limit = 100, offset = 0 } = {}) {
    this._ensure();
    if (!fs.existsSync(this.filePath)) return { items: [], total: 0 };
    let items = fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean)
      .map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).reverse();
    const total = items.length;
    if (currency) items = items.filter(e => e.currency === currency);
    if (type) items = items.filter(e => e.type === type);
    if (from) items = items.filter(e => e.at >= from);
    if (to) items = items.filter(e => e.at <= to);
    return { items: items.slice(offset, offset + limit), total };
  }

  // ملخص لكل عملة على حدة: إجمالي الدخل/الخروج/الصافي + عدد القيود (لا تجميع بين عملات)
  summary() {
    this._ensure();
    if (!fs.existsSync(this.filePath)) return { currencies: [] };
    const byCur = {};
    for (const line of fs.readFileSync(this.filePath, 'utf8').split('\n').filter(Boolean)) {
      let e; try { e = JSON.parse(line); } catch { continue; }
      if (e.type === 'adjustment' || e.type === 'reversal') {
        byCur[e.currency] = byCur[e.currency] || { currency: e.currency, inflow: 0, outflow: 0, entries: 0 };
        if (e.direction === 'in') byCur[e.currency].inflow += e.amount; else byCur[e.currency].outflow += Math.abs(e.amount);
        byCur[e.currency].entries++;
        continue;
      }
      byCur[e.currency] = byCur[e.currency] || { currency: e.currency, inflow: 0, outflow: 0, entries: 0 };
      if (e.direction === 'in') byCur[e.currency].inflow += e.amount; else byCur[e.currency].outflow += e.amount;
      byCur[e.currency].entries++;
    }
    const currencies = Object.values(byCur).map(c => ({
      ...c, net: Math.round((c.inflow - c.outflow) * 1e8) / 1e8,
      inflow: Math.round(c.inflow * 1e8) / 1e8, outflow: Math.round(c.outflow * 1e8) / 1e8,
    }));
    return { currencies };
  }

  verify() {
    this._ensure();
    if (!fs.existsSync(this.filePath)) return { valid: true, entries: 0 };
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

module.exports = { Ledger, GENESIS };
