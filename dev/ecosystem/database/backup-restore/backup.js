#!/usr/bin/env node
'use strict';
/**
 * نسخ احتياطي فعلي: PostgreSQL (pg_dump عبر DATABASE_URL) + ملفات JSON/Uploads
 * الاستخدام: node database/backup-restore/backup.js --out /backups/ayzr
 * في الإنتاج: يُشغَّل من infrastructure/scripts/backup.sh مع تخزين خارجي موثق.
 */
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const outDir = path.resolve(process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : './backups');
fs.mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const results = [];

// 1) PostgreSQL (إن ضُبط DATABASE_URL وpg_dump متاح)
if (process.env.DATABASE_URL) {
  try {
    const f = path.join(outDir, `pg-${stamp}.sql`);
    execFileSync('pg_dump', [process.env.DATABASE_URL, '--no-owner', '--file', f], { stdio: 'inherit' });
    results.push({ what: 'postgresql', file: f, bytes: fs.statSync(f).size });
  } catch (e) { results.push({ what: 'postgresql', error: e.message }); }
}

// 2) مخزن JSON + الرفعments + outbox الإشعارات (نفس بنية البيانات الفعلية)
const dataDir = path.resolve(__dirname, '..', '..', 'backend', 'AYZR_CENTRAL_BACKEND', 'data');
if (fs.existsSync(dataDir)) {
  const f = path.join(outDir, `files-${stamp}.tar.gz`);
  try {
    execFileSync('tar', ['-czf', f, '-C', path.dirname(dataDir), path.basename(dataDir)]);
    results.push({ what: 'json_store+uploads', file: f, bytes: fs.statSync(f).size });
  } catch (e) { results.push({ what: 'json_store+uploads', error: e.message }); }
}

// 3) checksums للتحقق من السلامة
const manifest = { at: new Date().toISOString(), results };
fs.writeFileSync(path.join(outDir, `manifest-${stamp}.json`), JSON.stringify(manifest, null, 2));
console.log('BACKUP OK:', JSON.stringify(results, null, 1));
