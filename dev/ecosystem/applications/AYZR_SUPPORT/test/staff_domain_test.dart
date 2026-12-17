import 'package:flutter_test/flutter_test.dart';

import 'package:ayzr_support_app/core/permissions/permissions.dart';
import 'package:ayzr_support_app/core/utils/formatters.dart';
import 'package:ayzr_support_app/data/models/staff_models.dart';
import 'package:ayzr_support_app/data/repositories/support_repository.dart';

void main() {
  group('EmployeeAccount permissions (server-granted only)', () {
    test('operator role grants subscription ops, not audit', () {
      final emp = EmployeeAccount.fromJson({
        'id': 'emp-2',
        'name': 'خالد',
        'email': 'operator@ayzr.com',
        'roles': ['operator'],
        'permissions': defaultRolePermissions(StaffRole.operator)
            .map((p) => p.code),
      });
      expect(emp.can(Permission.subscriptionsActivateVip), isTrue);
      expect(emp.can(Permission.subscriptionsActivatePro), isTrue);
      expect(emp.can(Permission.financialView), isTrue);
      expect(emp.can(Permission.auditView), isFalse); // manager-only
      expect(emp.can(Permission.reportExport), isFalse);
    });

    test('agent cannot activate or suspend subscriptions', () {
      final emp = EmployeeAccount.fromJson({
        'id': 'emp-1',
        'name': 'سارة',
        'email': 'agent@ayzr.com',
        'roles': ['agent'],
        'permissions': defaultRolePermissions(StaffRole.agent)
            .map((p) => p.code),
      });
      expect(emp.can(Permission.ticketsReply), isTrue);
      expect(emp.can(Permission.subscriptionsActivatePro), isFalse);
      expect(emp.can(Permission.subscriptionsSuspend), isFalse);
      expect(emp.can(Permission.financialView), isFalse);
      expect(emp.isOperator, isFalse);
    });

    test('manager holds everything below it', () {
      final emp = EmployeeAccount.fromJson({
        'id': 'emp-3',
        'name': 'منى',
        'email': 'manager@ayzr.com',
        'roles': ['manager'],
        'permissions': defaultRolePermissions(StaffRole.manager)
            .map((p) => p.code),
      });
      expect(emp.can(Permission.auditView), isTrue);
      expect(emp.can(Permission.reportsView), isTrue);
      expect(emp.can(Permission.ticketsView), isTrue);
      expect(emp.isOperator, isTrue);
    });

    test('unknown permission codes are ignored (no client-side granting)',
        () {
      final emp = EmployeeAccount.fromJson({
        'id': 'x',
        'name': 'x',
        'email': 'x@x.com',
        'roles': [],
        'permissions': ['totally.unknown', 'super.admin'],
      });
      expect(emp.permissions, isEmpty);
      expect(emp.can(Permission.ticketsView), isFalse);
    });
  });

  group('Financial parsing (server truth, defensive)', () {
    test('transaction status mapping covers only real server states', () {
      expect(txStatusFromServer('pending'), TxStatus.pending);
      expect(txStatusFromServer('confirming'), TxStatus.confirming);
      expect(txStatusFromServer('completed'), TxStatus.completed);
      expect(txStatusFromServer('failed'), TxStatus.failed);
      expect(txStatusFromServer('expired'), TxStatus.expired);
      expect(txStatusFromServer('cancelled'), TxStatus.cancelled);
      // Unknown state falls back to pending — never invents a new status.
      expect(txStatusFromServer('invented_state'), TxStatus.pending);
    });

    test('TransactionRecord.fromJSON maps user + timeline safely', () {
      final tx = TransactionRecord.fromJson({
        'id': 'tx-3310',
        'type': 'payment',
        'status': 'completed',
        'currency': 'USDT',
        'amount': 19,
        'verification': 'verified',
        'user': {'id': 'u-1004', 'name': 'مريم', 'publicId': 'AYZ-65120'},
        'network': 'TRC20',
        'txid': '0xabc',
        'createdAt': '2026-06-20T05:30:00Z',
        'timeline': [
          {'text': 'created', 'at': '2026-06-20T05:30:00Z'},
        ],
      });
      expect(tx.userName, 'مريم');
      expect(tx.type, TxType.payment);
      expect(tx.verification, ConfirmState.verified);
      expect(tx.timeline, hasLength(1));
      expect(tx.subscriptionId, isNull);
    });
  });

  group('Ticket parsing', () {
    test('staff ticket states map to real catalog', () {
      expect(ticketStatusFromServer('new'), TicketStatusStaff.newT);
      expect(ticketStatusFromServer('waiting_staff'),
          TicketStatusStaff.waitingStaff);
      expect(ticketStatusFromServer('closed'), TicketStatusStaff.closed);
      expect(ticketStatusFromServer('answered'),
          TicketStatusStaff.waitingStaff); // legacy alias keeps meaning
      expect(ticketStatusFromServer('anything'),
          TicketStatusStaff.open); // safe default
    });

    test('message author classification (internal note never shown as user msg)',
        () {
      final note = TicketMessage.fromJson({
        'id': 'n1',
        'body': 'داخلي',
        'author': 'note',
        'createdAt': '2026-12-15T07:40:00Z',
      });
      expect(note.author, MsgAuthor.note);
      final staff = TicketMessage.fromJson({
        'id': 'm2',
        'body': 'رد',
        'author': 'staff',
      });
      expect(staff.author, MsgAuthor.staff);
    });
  });

  group('Formatting (LTR-safe financial values)', () {
    test('crypto precision vs fiat precision', () {
      expect(Fmt.amount(19, 'USDT'), contains('19.00'));
      expect(Fmt.amount(0.0042, 'BTC'), contains('0.0042'));
      expect(Fmt.amount(120, 'USD'), contains('120.00'));
    });

    test('txid shortening keeps verbatim ends', () {
      final long = 'b8f1c2e3d4a59677869584bf2a1c0d9e8f7a6b5c';
      final short = Fmt.txShort(long);
      expect(short.startsWith('b8f1c2e3'), isTrue);
      expect(short.endsWith('6b5c'), isTrue);
      expect(Fmt.txShort('short123'), 'short123');
    });

    test('integer grouping is LTR (never Arabic digits grouping)', () {
      expect(Fmt.count(12500), '12,500');
    });
  });

  group('Pagination helper', () {
    test('parses items/page/totalPages defensively', () {
      final p = Paged.parse<UserSummary>({
        'items': [
          {'id': 'u-1', 'name': 'أ', 'tier': 'pro', 'state': 'active'},
          {'id': 'u-2', 'name': 'ب', 'tier': 'vip', 'state': 'active'},
        ],
        'page': 2,
        'totalPages': 5,
      }, UserSummary.fromJson);
      expect(p.items, hasLength(2));
      expect(p.page, 2);
      expect(p.totalPages, 5);
      expect(p.hasMore, isTrue);
    });
  });

  group('Subscription records', () {
    test('plans limited to Free/Pro/VIP Gold (no Plus invented)', () {
      expect(subPlanFromServer('pro'), SubPlan.pro);
      expect(subPlanFromServer('VIP'), SubPlan.vip);
      expect(subPlanFromServer('free'), SubPlan.free);
      expect(subPlanFromServer('plus'), SubPlan.free); // unknown → free
      expect(subStateFromServer('suspended'), SubStateStaff.suspended);
      expect(subStateFromServer('cancelled'), SubStateStaff.cancelled);
    });
  });
}
