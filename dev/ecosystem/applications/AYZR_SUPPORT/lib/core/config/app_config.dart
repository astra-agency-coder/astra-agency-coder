/// Application configuration for **AYZR Support** (independent staff app).
///
/// All values come from `--dart-define` at build time. No secret keys are
/// ever embedded in code. The app talks ONLY to the staff surface (`/staff/*`)
/// of the existing AYZR backend — user-facing endpoints of AYZR User are not
/// used here.
abstract final class AppConfig {
  /// Base URL of the AYZR backend REST API.
  ///
  /// Example: flutter run --dart-define=API_BASE_URL=http://127.0.0.1:8901
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://api.ayzr.example.com',
  );

  /// Socket.IO server URL for live ticket/notification updates.
  static const String socketUrl = String.fromEnvironment(
    'SOCKET_URL',
    defaultValue: 'https://api.ayzr.example.com',
  );

  /// Build flavor (production / staging / local-reference).
  static const String flavor =
      String.fromEnvironment('AYZR_FLAVOR', defaultValue: 'production');

  /// Idle session timeout (minutes) — must mirror the server policy.
  static const int idleTimeoutMinutes =
      int.fromEnvironment('STAFF_IDLE_TIMEOUT_MIN', defaultValue: 30);
}

/// REST endpoints used by AYZR Support — the **staff surface** of the
/// existing AYZR backend.
///
/// ⚠️ INTEGRATION NOTE — READ BEFORE SHIPPING:
/// The backend source project was NOT part of the provided inputs, and the
/// audited AYZR system currently exposes employee endpoints only for the
/// user-side support flow (`/support/tickets*` in AYZR User's catalog).
/// Staff administration endpoints below follow the SAME contract style as
/// that audited catalog (`/auth/*`, `/support/*`, `/stats/*`). The exact
/// path of every entry MUST be confirmed against the real backend and
/// adjusted in this single catalog (one place only); screens and
/// repositories read endpoints exclusively from here. The full request/
/// response contract of every entry is documented in
/// DOCUMENTATION/API_INTEGRATION_AR.md, and `reference_server/` ships a
/// local development server implementing this exact contract.
abstract final class Endpoints {
  // --- Employee auth + session -------------------------------------------
  /// POST {email, password} → {mfaRequired:true, mfaTicket} | {token, employee}
  static const String staffLogin = '/staff/auth/login';
  /// POST {mfaTicket, code} → {token, employee}   (MFA step — TOTP/OTP)
  static const String staffMfaVerify = '/staff/auth/mfa/verify';
  /// GET → current employee + roles + permissions (server-side source of truth)
  static const String staffMe = '/staff/auth/me';
  /// POST → invalidates the session server-side too
  static const String staffLogout = '/staff/auth/logout';
  /// POST {currentPassword, newPassword} → rotate password (audit-logged)
  static const String staffPassword = '/staff/auth/password';

  // --- Dashboard -----------------------------------------------------------
  static const String staffDashboard = '/staff/dashboard'; // GET → DashboardStats
  static const String staffActivity = '/staff/activity'; // GET → ActivityEvent[]

  // --- User management ------------------------------------------------------
  /// GET ?q=&page=&pageSize=&tier=&status=&expiring= → paged users
  static const String staffUsers = '/staff/users';
  /// GET → full user profile (+ subscription + financial summary per scope)
  static String staffUser(String id) => '/staff/users/$id';

  // --- Subscription management ---------------------------------------------
  /// GET ?userId=&plan=&status=&from=&to=&operator= → SubscriptionRecord[]
  static const String staffSubscriptions = '/staff/subscriptions';
  /// POST {userId, plan, months, activationType, paymentTxId?, reason, notes}
  /// Headers: Idempotency-Key → {subscription}
  static const String staffActivate = '/staff/subscriptions/activate';
  /// POST {subscriptionId, mode: suspend|cancelAtEnd|fix, reason, notes}
  /// Headers: Idempotency-Key → {subscription}
  static const String staffSuspend = '/staff/subscriptions/suspend';

  // --- Financial records (READ-ONLY for support staff) ----------------------
  /// GET ?userId=&type=&currency=&network=&status=&txId=&from=&to=&page=
  static const String staffTransactions = '/staff/financial/transactions';
  static String staffTransaction(String id) =>
      '/staff/financial/transactions/$id';
  /// GET → per-currency summaries (never mixes currencies into one total)
  static const String staffFinancialSummary = '/staff/financial/summary';

  // --- Support center ---------------------------------------------------------
  /// GET ?status=&assignedTo=&q=&page= → paged tickets (staff scope)
  static const String staffTickets = '/staff/tickets';
  static String staffTicket(String id) => '/staff/tickets/$id';
  /// GET / POST {body, internal:false} → TicketMessage
  static String staffTicketMessages(String id) => '/staff/tickets/$id/messages';
  /// POST {assigneeId|null} → ticket
  static String staffTicketAssign(String id) => '/staff/tickets/$id/assign';
  /// POST {status, reason} → ticket (audit-logged)
  static String staffTicketStatus(String id) => '/staff/tickets/$id/status';
  /// GET / POST {body} → internal note (never shown to the user)
  static String staffTicketNotes(String id) => '/staff/tickets/$id/notes';
  /// GET → reply templates grouped by category (server-managed)
  static const String staffTemplates = '/staff/reply-templates';

  // --- Notifications ----------------------------------------------------------
  /// GET ?page=&unread= → StaffNotification[]
  static const String staffNotifications = '/staff/notifications';
  /// POST {ids?|all:true} → mark read
  static const String staffNotificationsRead = '/staff/notifications/read';

  // --- Audit log ---------------------------------------------------------------
  /// GET ?operator=&affectedUser=&action=&from=&to=&page= → AuditEntry[]
  static const String staffAudit = '/staff/audit';

  // --- Reports -----------------------------------------------------------------
  /// GET ?from=&to=&scope= → ReportSummary
  static const String staffReports = '/staff/reports';
  /// POST {report, from, to, format: csv|pdf} → export job (audit-logged)
  static const String staffReportExport = '/staff/reports/export';
}

/// Socket.IO event names for the staff surface (same integration note).
abstract final class SocketEvents {
  static const String ticketNew = 'staff:ticket:new';
  static const String ticketMessage = 'staff:ticket:message';
  static const String ticketUpdated = 'staff:ticket:updated';
  static const String notification = 'staff:notification';
  static const String dashboardUpdated = 'staff:dashboard:updated';

  /// Client → server
  static const String joinChannel = 'join'; // room: 'staff' | 'ticket:<id>'
}
