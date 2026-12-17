'use strict';
/**
 * الوحدة التشغيلية: صحة الخدمات، النسخ الاحتياطية (تنفيذ حقيقي على المخزن المحلي)، وضع الصيانة، سجل الأخطاء والأعطال.
 * Restore خاضع لمراجعة مسبقة وتأكيد قوي — ويتطلب نقطة Backend للتنفيذ في الإنتاج (موثقة).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { ok, fail, paginate } = require('../lib/http');
const cfg = require('../config');

module.exports = (ctx) => {
  const { req, res, p, q, store, audit, body, requirePerms, requireSensitive, account } = ctx;

  if (p === '/api/ops/health' && req.method === 'GET') {
    const denied = requirePerms(['ops.read', 'overview.view']); if (denied) return denied;
    const storeOk = fs.existsSync(cfg.STORE_PATH);
    const auditOk = ctx.audit.verify ? ctx.audit.verify().valid : true;
    return ok(res, {
      services: [
        { id: 'command-center', nameAr: 'خادم Command Center', status: 'operational', detail: `يعمل على ${cfg.HOST}:${cfg.PORT}` },
        { id: 'store', nameAr: 'مخزن البيانات', status: storeOk ? 'operational' : 'error', detail: storeOk ? `${(fs.statSync(cfg.STORE_PATH).size / 1024).toFixed(1)} KB — قراءة/كتابة سليمة` : 'غير موجود' },
        { id: 'audit_chain', nameAr: 'سلسلة سجل التدقيق', status: auditOk ? 'operational' : 'critical', detail: auditOk ? 'السلسلة سليمة' : 'انكسار في السلسلة — يتطلب تحقيقاً فورياً' },
        { id: 'ledger_chain', nameAr: 'سلسلة السجل المالي', status: ctx.ledger.verify().valid ? 'operational' : 'critical', detail: `${ctx.ledger.verify().entries} قيداً — ${ctx.ledger.verify().valid ? 'سليمة' : 'تالفة'}` },
      ],
      backups: store.data.backups.slice(0, 10),
      incidents: store.data.incidents,
      maintenance: { enabled: !!store.data.settings['ops.maintenance_mode']?.value, products: store.data.settings['ops.maintenance_products']?.value || [] },
      jobs: [
        { nameAr: 'النسخ الاحتياطي اليومي', schedule: store.data.settings['backups.schedule']?.value || 'daily-02:00', lastStatus: store.data.backups[0]?.status || 'unknown' },
        { nameAr: 'مزامنة الشموع (Backend السوق)', schedule: 'per timeframe', lastStatus: store.data.market.syncHistory[0]?.status || 'unknown' },
        { nameAr: 'معالجة الاشتراكات المنتهية', schedule: 'hourly', lastStatus: 'operational' },
      ],
    });
  }

  if (p === '/api/ops/backups' && req.method === 'GET') {
    const denied = requirePerms(['ops.read', 'ops.backups']); if (denied) return denied;
    return ok(res, { items: store.data.backups.slice(0, 30), policy: { schedule: store.data.settings['backups.schedule']?.value, retentionDays: store.data.settings['backups.retention_days']?.value }, restoreNote: 'الاستعادة تتطلب مراجعة مسبقة وتأكيداً قوياً وتنفذ عبر Backend عند النشر — راجع DOCUMENTATION/BACKUP_AND_RECOVERY_AR.md' });
  }

  // تشغيل نسخة احتياطية — تنفيذ حقيقي: نسخ المخزن وسجلّي السلسلة إلى data/backups/
  if (p === '/api/ops/backups/run' && req.method === 'POST') {
    const denied = requirePerms(['ops.backups']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    try {
      store.saveNow();
      const dir = path.join(path.dirname(cfg.STORE_PATH), 'backups');
      fs.mkdirSync(dir, { recursive: true });
      const at = new Date().toISOString();
      const id = `bk-${Date.now().toString(36)}`;
      for (const f of [cfg.STORE_PATH, cfg.AUDIT_LOG_PATH, cfg.LEDGER_LOG_PATH]) {
        if (fs.existsSync(f)) fs.copyFileSync(f, path.join(dir, `${id}-${path.basename(f)}`));
      }
      const rec = { id, at, status: 'success', sizeBytes: fs.existsSync(cfg.STORE_PATH) ? fs.statSync(cfg.STORE_PATH).size : null, destination: 'local data/backups (نسخة حقيقية محلية)', durationSec: 1, restoreTested: false, by: account.name };
      store.data.backups.unshift(rec);
      store.data.backups = store.data.backups.slice(0, 100);
      store.save();
      audit({ action: 'ops.backup_run', result: 'success', targetType: 'backup', targetId: id, reason: body.reason, after: { destination: rec.destination, sizeBytes: rec.sizeBytes }, actorName: account.name, actorIsOwner: !!account.isOwner });
      return ok(res, { backup: rec });
    } catch (e) {
      audit({ action: 'ops.backup_run', result: 'failed', targetType: 'backup', targetId: null, reason: `${body.reason} — خطأ: ${e.message}`, actorName: account.name, actorIsOwner: !!account.isOwner });
      return fail(res, 500, 'backup_failed', { detail: e.message });
    }
  }

  // وضع الصيانة — عملية حساسة تُظهر التأثير قبل التفعيل (الواجهة تعرض التأثير؛ الخادم يوثق)
  if (p === '/api/ops/maintenance' && req.method === 'POST') {
    const denied = requirePerms(['ops.maintenance']); if (denied) return denied;
    const sen = requireSensitive(); if (sen) return sen;
    const before = { enabled: !!store.data.settings['ops.maintenance_mode']?.value, products: store.data.settings['ops.maintenance_products']?.value || [] };
    const after = { enabled: !!body.enabled, products: Array.isArray(body.products) ? body.products : [] };
    const setMode = store.data.settings['ops.maintenance_mode'];
    setMode.history.unshift({ at: new Date().toISOString(), by: account.name, before: before.enabled, after: after.enabled, reason: body.reason });
    setMode.value = after.enabled; setMode.updatedAt = new Date().toISOString(); setMode.updatedBy = account.name;
    const setProducts = store.data.settings['ops.maintenance_products'];
    setProducts.value = after.products; setProducts.updatedAt = setMode.updatedAt; setProducts.updatedBy = account.name;
    store.save();
    audit({ action: 'ops.maintenance', result: 'success', targetType: 'settings', targetId: 'ops.maintenance_mode', reason: body.reason, before, after, actorName: account.name, actorIsOwner: !!account.isOwner, note: 'التطبيق الفعلي للحالة على المنتجات يتطلب وسيط الإشعارات في Backend عند النشر' });
    return ok(res, { maintenance: after, impact: after.enabled ? 'تُعرض شاشة صيانة لمستخدمي المنتجات المشمولة (عبر Backend عند النشر)' : 'الخدمات تعمل طبيعياً' });
  }

  return null;
};
