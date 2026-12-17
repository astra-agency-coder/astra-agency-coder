#!/usr/bin/env node
'use strict';
/** استعادة فعلياً: pg-restore + untar — الاستخدام: node restore.js --manifest <file> (بيئة منفصلة للتحقق). */
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const manifestPath = process.argv.includes('--manifest') ? process.argv[process.argv.indexOf('--manifest') + 1] : null;
if (!manifestPath || !fs.existsSync(manifestPath)) { console.error('manifest required'); process.exit(2); }
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
for (const r of manifest.results || []) {
  if (r.error) { console.log('skip (had error):', r.what); continue; }
  if (!fs.existsSync(r.file)) { console.log('skip (missing):', r.file); continue; }
  if (r.what === 'postgresql') {
    if (!process.env.DATABASE_URL) { console.log('skip: DATABASE_URL not set'); continue; }
    execFileSync('psql', [process.env.DATABASE_URL, '--no-owner', '--file', r.file], { stdio: 'inherit' });
    console.log('restored:', r.what);
  } else {
    const dataDir = path.resolve(__dirname, '..', '..', 'backend', 'AYZR_CENTRAL_BACKEND');
    execFileSync('tar', ['-xzf', r.file, '-C', dataDir]);
    console.log('restored:', r.what);
  }
}
console.log('RESTORE OK — تحقق من السلامة عبر مقارنة checksums في الـmanifest ثم فحص /health');
