#!/usr/bin/env node
'use strict';
/** إنشاء حساب المالك الأول — تفاعلي بلا كلمات مرور ثابتة داخل المشروع (أمر التنفيذ قسم 28). */
'use strict';
const readline = require('readline');
const crypto = require('crypto');
const path = require('path');
const store = require('../src/core/store');
const cryptoCore = require('../src/core/crypto');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((r) => rl.question(q, r));

(async () => {
  store.load();
  if (store.data.accounts.some(a => a.role === 'owner')) {
    console.error('حساب مالك موجود بالفعل — لأمان الإنتاج لا يُنشأ ثانٍ بهذا المسار.');
    process.exit(1);
  }
  const username = (await ask('اسم المالك (username): ')).trim().toLowerCase();
  if (!/^[a-z0-9_.]{3,24}$/.test(username)) { console.error('اسم غير صالح'); process.exit(1); }
  const email = (await ask('بريد الاسترداد: ')).trim().toLowerCase();
  const password = (await ask('كلمة مرور قوية (>=12): '));
  if (password.length < 12) { console.error('كلمة المرور قصيرة (>=12)'); process.exit(1); }
  const mfaSecret = crypto.randomBytes(20).toString('hex');
  const salt = crypto.randomBytes(16).toString('hex');
  store.data.accounts.push({
    id: 'owner-root', username, role: 'owner', status: 'active', state: 'active',
    displayName: 'AYZR Owner', recoveryEmail: email,
    passwordSalt: salt, passwordHash: cryptoCore.hashPassword(password, salt),
    mfaSecret, mfaEnabled: true, createdAt: new Date().toISOString(),
  });
  store.data.owner = { mfaEnabled: true, createdAt: new Date().toISOString() };
  store.save();
  console.log('\nOK owner created:', username);
  console.log('MFA Secret (أدخله في تطبيق المصادقة):', mfaSecret);
  rl.close();
  process.exit(0);
})();
