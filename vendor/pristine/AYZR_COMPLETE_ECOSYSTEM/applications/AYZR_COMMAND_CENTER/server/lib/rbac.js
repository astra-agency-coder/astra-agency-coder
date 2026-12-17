'use strict';
/**
 * محرك الأدوار والصلاحيات (RBAC) — التنفيذ على الخادم هو الحماية الفعلية.
 * الصلاحيات على مستوى الوحدة/الإجراء وليس على مستوى اسم الدور فقط.
 * دور OWNER مستقل: يتجاوز فحوصات الصلاحيات لكنه لا يتجاوز CSRF ولا إعادة التحقق ولا التدقيق.
 */

// كتالوج الصلاحيات المعتمد (وحدة.إجراء). امتداد مباشر لصلاحيات support backend الموجودة.
const PERMISSIONS = [
  // Overview
  'overview.view', 'analytics.view',
  // Users
  'users.read', 'users.write', 'users.suspend', 'users.sessions',
  // Subscriptions (نفس صلاحيات support backend الموجودة + إدارية)
  'subscriptions.view', 'subscriptions.activate_pro', 'subscriptions.activate_vip',
  'subscriptions.suspend', 'subscriptions.pricing', 'subscriptions.manual',
  // Finance (نفس financial.view الموجودة + إدارية)
  'financial.view', 'financial.verify', 'financial.export', 'financial.providers', 'ledger.view',
  // Support (نفس صلاحيات support backend)
  'tickets.view', 'tickets.reply', 'tickets.assign', 'tickets.change_status', 'tickets.internal_notes',
  'reports.view', 'reports.export',
  // Analysts & Recommendations
  'analysts.read', 'analysts.write', 'recommendations.read', 'recommendations.write',
  // MCP & AI
  'mcp.read', 'mcp.tokens', 'mcp.clients', 'mcp.limits',
  // Market Data
  'market.read', 'market.ops',
  // Notifications
  'notifications.send', 'notifications.templates',
  // Content
  'content.read', 'content.write',
  // Apps
  'apps.read', 'apps.write', 'apps.flags',
  // Staff & Roles
  'staff.read', 'staff.write', 'staff.sessions', 'roles.manage',
  // Security & Audit (نفس audit.view الموجودة)
  'security.read', 'security.policies', 'audit.view', 'audit.export',
  // Settings & Ops
  'settings.read', 'settings.write', 'ops.read', 'ops.maintenance', 'ops.backups',
  // Translation & Localization (مسار Backend المركزي)
  'translations.manage', 'translations.review',
  // Global
  'search.global',
];

// الأدوار الافتراضية. owner غير مدرج عمداً: حساب المالك خارج هذا النظام (محمي في الخادم).
const DEFAULT_ROLES = [
  { id: 'super_admin', nameAr: 'Super Admin مساعد', builtin: true, permissions: PERMISSIONS.filter(p => !['security.policies', 'ops.maintenance', 'roles.manage'].includes(p)) },
  { id: 'finance_manager', nameAr: 'مدير مالي', builtin: true, permissions: ['overview.view', 'analytics.view', 'users.read', 'subscriptions.view', 'subscriptions.activate_pro', 'subscriptions.activate_vip', 'subscriptions.suspend', 'subscriptions.manual', 'financial.view', 'financial.verify', 'financial.export', 'ledger.view', 'reports.view', 'reports.export', 'tickets.view', 'search.global', 'settings.read', 'ops.read', 'audit.view'] },
  { id: 'support_manager', nameAr: 'مدير دعم', builtin: true, permissions: ['overview.view', 'users.read', 'users.suspend', 'subscriptions.view', 'tickets.view', 'tickets.reply', 'tickets.assign', 'tickets.change_status', 'tickets.internal_notes', 'reports.view', 'reports.export', 'notifications.templates', 'staff.read', 'search.global', 'settings.read', 'audit.view'] },
  { id: 'support_agent', nameAr: 'موظف دعم', builtin: true, permissions: ['overview.view', 'tickets.view', 'tickets.reply', 'tickets.assign', 'tickets.change_status', 'tickets.internal_notes', 'users.read', 'subscriptions.view'] },
  { id: 'subscription_manager', nameAr: 'مدير اشتراكات', builtin: true, permissions: ['overview.view', 'users.read', 'subscriptions.view', 'subscriptions.activate_pro', 'subscriptions.suspend', 'financial.view', 'reports.view', 'search.global', 'audit.view'] },
  { id: 'analyst_manager', nameAr: 'مدير محللين', builtin: true, permissions: ['overview.view', 'analysts.read', 'analysts.write', 'recommendations.read', 'recommendations.write', 'users.read', 'search.global', 'audit.view'] },
  { id: 'content_manager', nameAr: 'مدير محتوى', builtin: true, permissions: ['overview.view', 'content.read', 'content.write', 'notifications.templates', 'apps.read', 'search.global'] },
  { id: 'technical_operator', nameAr: 'مشغل تقني', builtin: true, permissions: ['overview.view', 'mcp.read', 'mcp.limits', 'market.read', 'market.ops', 'apps.read', 'apps.flags', 'ops.read', 'ops.backups', 'security.read', 'settings.read', 'search.global', 'audit.view'] },
  { id: 'auditor', nameAr: 'مراجع (قراءة فقط)', builtin: true, permissions: ['overview.view', 'analytics.view', 'users.read', 'subscriptions.view', 'financial.view', 'ledger.view', 'reports.view', 'tickets.view', 'recommendations.read', 'analysts.read', 'mcp.read', 'market.read', 'content.read', 'apps.read', 'staff.read', 'security.read', 'audit.view', 'audit.export', 'settings.read', 'ops.read'] },
];

function rolePermissions(roles, store) {
  const set = new Set();
  for (const rid of roles || []) {
    const role = (store.data.roles || []).find(r => r.id === rid);
    if (role) (role.permissions || []).forEach(p => set.add(p));
  }
  return [...set];
}

function hasPermission(account, perm, store) {
  if (!account) return false;
  if (account.isOwner) return true; // المالك يتجاوز فحوصات الصلاحيات
  const extra = new Set(account.extraPermissions || []);
  for (const p of rolePermissions(account.roles, store)) extra.add(p);
  for (const p of account.revokedPermissions || []) extra.delete(p);
  return extra.has(perm);
}

// حماية المالك: عمليات لا يجوز تنفيذها على حساب المالك مهما كانت الصلاحيات (حتى من المالك نفسه عبر مسارات عادية)
const OWNER_IMMUTABLE = ['delete', 'disable', 'demote', 'role_change', 'mfa_disable'];

function isOwnerAccount(account) { return !!(account && account.isOwner); }

module.exports = { PERMISSIONS, DEFAULT_ROLES, rolePermissions, hasPermission, OWNER_IMMUTABLE, isOwnerAccount };
