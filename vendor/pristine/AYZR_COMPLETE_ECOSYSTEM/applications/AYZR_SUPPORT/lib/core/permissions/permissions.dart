library;

import 'package:flutter/material.dart';

/// Role & permission model for AYZR Support.
///
/// RULES (non-negotiable):
/// 1. Permissions are assigned **server-side**; the app only renders what the
///    server granted in `/staff/auth/me`. UI guards here are convenience —
///    every staff endpoint MUST enforce them again on the backend.
/// 2. Super Admin stays in the main administration system of AYZR and is NOT
///    modeled as a staff role of this app.
/// 3. Never assume every support employee has every permission.

/// Staff roles supported by the app (server may extend — unknown roles are
/// preserved as raw strings and simply grant nothing extra client-side).
enum StaffRole { agent, operator, manager }

StaffRole? staffRoleFromServer(String? raw) {
  switch ((raw ?? '').trim().toLowerCase()) {
    case 'agent':
    case 'support_agent':
      return StaffRole.agent;
    case 'operator':
    case 'subscription_operator':
      return StaffRole.operator;
    case 'manager':
    case 'senior_support':
      return StaffRole.manager;
    default:
      return null;
  }
}

/// Granular permissions. Server grants a list of these codes.
enum Permission {
  /// View tickets within the agent's scope.
  ticketsView('tickets.view'),
  ticketsReply('tickets.reply'),
  ticketsAssign('tickets.assign'),
  ticketsChangeStatus('tickets.change_status'),
  ticketsInternalNotes('tickets.internal_notes'),
  usersSearch('users.search'),
  usersViewDetails('users.view_details'),
  subscriptionsView('subscriptions.view'),
  subscriptionsActivatePro('subscriptions.activate_pro'),
  subscriptionsActivateVip('subscriptions.activate_vip'),
  subscriptionsSuspend('subscriptions.suspend'),
  financialView('financial.view'),
  auditView('audit.view'),
  reportsView('reports.view'),
  reportExport('reports.export');

  const Permission(this.code);
  final String code;

  static Permission? fromServer(String? raw) {
    for (final p in Permission.values) {
      if (p.code == (raw ?? '').trim().toLowerCase()) return p;
    }
    return null;
  }
}

/// The authenticated employee snapshot delivered by the server.
class EmployeeAccount {
  const EmployeeAccount({
    required this.id,
    required this.name,
    required this.email,
    required this.permissions,
    this.roles = const [],
    this.displayNameAr,
  });

  final String id;
  final String name;
  final String email;
  final String? displayNameAr;
  final List<StaffRole> roles;
  final List<Permission> permissions;

  /// UI helper — roles the employee actually holds.
  bool get isOperator =>
      permissions.contains(Permission.subscriptionsActivatePro) ||
      permissions.contains(Permission.subscriptionsActivateVip) ||
      permissions.contains(Permission.subscriptionsSuspend);
  bool get isManager => roles.contains(StaffRole.manager);

  bool can(Permission p) => permissions.contains(p);

  static EmployeeAccount fromJson(Map<String, dynamic> j) {
    final perms = (j['permissions']?.map((e) => e.toString()) ?? <String>[])
        .map((e) => Permission.fromServer(e))
        .whereType<Permission>()
        .toList();
    final roles = (j['roles']?.map((e) => e.toString()) ?? <String>[])
        .map((e) => staffRoleFromServer(e))
        .whereType<StaffRole>()
        .toList();
    return EmployeeAccount(
      id: (j['id'] ?? j['_id'] ?? '').toString(),
      name: (j['name'] ?? '').toString(),
      email: (j['email'] ?? '').toString(),
      displayNameAr: (j['displayNameAr'] ?? j['display_name_ar'])?.toString(),
      roles: roles,
      permissions: perms,
    );
  }
}

/// Server-side default role templates (documented in PERMISSIONS_MATRIX_AR.md).
/// The client never grants these by itself — they exist so the reference
/// server and backend docs stay consistent.
List<Permission> defaultRolePermissions(StaffRole role) => switch (role) {
      StaffRole.agent => [
          Permission.ticketsView,
          Permission.ticketsReply,
          Permission.ticketsAssign,
          Permission.ticketsChangeStatus,
          Permission.ticketsInternalNotes,
          Permission.usersSearch,
          Permission.usersViewDetails,
          Permission.subscriptionsView,
        ],
      StaffRole.operator => [
          ...defaultRolePermissions(StaffRole.agent),
          Permission.subscriptionsActivatePro,
          Permission.subscriptionsActivateVip,
          Permission.subscriptionsSuspend,
          Permission.financialView,
        ],
      StaffRole.manager => [
          ...defaultRolePermissions(StaffRole.operator),
          Permission.auditView,
          Permission.reportsView,
          Permission.reportExport,
        ],
    };

/// Invisible-until-permitted widget: renders only when the employee holds
/// [permission]. Used for actions (buttons), NOT for data secrecy — the
/// server is the enforcement point.
class PermissionGuard extends StatelessWidget {
  const PermissionGuard({
    super.key,
    required this.permission,
    required this.child,
  });

  final Permission permission;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final employee = context.employee;
    if (employee == null) return const SizedBox.shrink();
    return employee.can(permission) ? child : const SizedBox.shrink();
  }
}

/// Accessor mixin/extension — the session provider exposes the employee.
extension EmployeeContextX on BuildContext {
  EmployeeAccount? get employee {
    try {
      return EmployeeScope.of(this);
    } catch (_) {
      return null;
    }
  }
}

/// Lightweight InheritedWidget scope for the current employee.
class EmployeeScope extends InheritedWidget {
  const EmployeeScope({
    super.key,
    required this.employee,
    required super.child,
  });

  final EmployeeAccount? employee;

  static EmployeeAccount? of(BuildContext context) =>
      context
          .dependOnInheritedWidgetOfExactType<EmployeeScope>()
          ?.employee;

  @override
  bool updateShouldNotify(EmployeeScope oldWidget) =>
      oldWidget.employee != employee;
}
