'use strict';
/** الأدوار والصلاحيات المركزية — التنفيذ على الخادم حصراً. الأدوار: trader/analyst/staff/owner. */
'use strict';

const PERMISSIONS = [
  'trader.read', 'trader.recommendations', 'trader.tickets', 'trader.chat', 'trader.notifications', 'trader.profile',
  'analyst.channel', 'analyst.publish', 'analyst.manage_rec', 'analyst.vip_chat', 'analyst.audience',
  'staff.dashboard', 'staff.users', 'staff.subscriptions', 'staff.financial', 'staff.tickets', 'staff.audit', 'staff.reports',
  'admin.read', 'admin.write', 'admin.users', 'admin.subscriptions', 'admin.financial', 'admin.staff', 'admin.security',
  'admin.notifications', 'admin.ads', 'admin.disclaimer', 'admin.channels', 'admin.content', 'admin.settings', 'admin.ops',
];

const ROLE_PERMISSIONS = {
  owner: PERMISSIONS,
  staff: ['staff.dashboard', 'staff.users', 'staff.subscriptions', 'staff.financial', 'staff.tickets', 'staff.audit', 'staff.reports'],
  analyst: ['trader.read', 'analyst.channel', 'analyst.publish', 'analyst.manage_rec', 'analyst.vip_chat', 'analyst.audience'],
  trader: ['trader.read', 'trader.recommendations', 'trader.tickets', 'trader.chat', 'trader.notifications', 'trader.profile'],
};

function hasPerm(account, perm) {
  if (!account) return false;
  if (account.role === 'owner') return true;
  return (ROLE_PERMISSIONS[account.role] || []).includes(perm);
}
module.exports = { PERMISSIONS, ROLE_PERMISSIONS, hasPerm };
