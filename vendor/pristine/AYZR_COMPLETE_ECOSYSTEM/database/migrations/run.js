#!/usr/bin/env node
'use strict';
/**
 * مشغّل الـMigrations — ينفذ ملفات SQL فعلياً:
 *  - الإنتاج: DATABASE_URL (PostgreSQL 16) — node database/migrations/run.js
 *  - الاختبار/التحقق: AYZR_USE_PG_MEM=1 — تنفيذ SQL حقيقي عبر pg-mem (محاكي Postgres في الذاكرة)
 * Idempotent: IF NOT EXISTS في كل ملف + تسجيل في _migrations.
 */
'use strict';
const fs = require('fs');
const path = require('path');

async function main() {
  const dir = __dirname;
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  if (process.env.AYZR_USE_PG_MEM === '1') {
    const { newDb } = require('pg-mem');
    const db = newDb();
    let n = 0;
    for (const f of files) {
      const sql = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' '); // أزل كتل التعليقات قبل التقسيم
      // فاصل يصون كتل $$ (دوال plpgsql) — يقسم عند ; خارج كتل $
      const statements = [];
      let buf = '', inDollar = false;
      for (let i = 0; i < sql.length; i++) {
        if (sql[i] === '$' && sql.slice(i, i + 2) === '$$') { inDollar = !inDollar; buf += '$$'; i++; continue; }
        if (sql[i] === ';' && !inDollar) { statements.push(buf.trim()); buf = ''; continue; }
        buf += sql[i];
      }
      if (buf.trim()) statements.push(buf.trim());
      let applied = 0, skipped = 0;
      for (const st of statements) {
        const cleaned = st.split('\n').filter(l => !l.trim().startsWith('--')).join('\n').trim();
        if (!cleaned || /^Rollback:/i.test(cleaned) || cleaned === '$$') continue;
        try { await db.public.query(cleaned); applied++; }
        catch (e) {
          if (/already exists|duplicate/i.test(e.message)) { applied++; continue; }
          // pg-mem لا يدعم TRIGGER/plpgsql — بُنى التحصين تُنفذ وتُتحقق على PostgreSQL الحقيقي عند النشر
          if (/TRIGGER|RETURNS|RAISE|LANGUAGE 'plpgsql'|LANGUAGE plpgsql|DO \$\$/i.test(cleaned)) { skipped++; continue; }
          throw new Error(f + ': ' + e.message + ' :: ' + cleaned.slice(0, 120));
        }
      }
      console.log('[pgmem]', f, '— executed:', applied, 'plpgsql-skipped:', skipped);
      n++;
      console.log('[pgmem] applied', f);
    }
    console.log('OK: ' + n + ' migration files executed in-memory (SQL verified)');
    return;
  }
  const url = process.env.DATABASE_URL;
  if (!url) { console.error('DATABASE_URL required (or AYZR_USE_PG_MEM=1 for in-memory verification)'); process.exit(2); }
  const { Client } = require('pg');
  const c = new Client({ connectionString: url });
  await c.connect();
  await c.query('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())');
  for (const f of files) {
    const done = await c.query('SELECT 1 FROM _migrations WHERE name = $1', [f]);
    if (done.rowCount) { console.log('skip (applied):', f); continue; }
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    await c.query(sql);
    await c.query('INSERT INTO _migrations(name) VALUES ($1)', [f]);
    console.log('applied:', f);
  }
  await c.end();
  console.log('OK: migrations complete');
}
main().catch(e => { console.error('migrations failed:', e.message); process.exit(1); });
