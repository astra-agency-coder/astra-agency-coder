/// مستودع تطبيق الدعم — عقد ApiClient الفعلي: get/post ديناميكية +
/// ApiException + Idempotency-Key لكل عملية تغيير حالة (activate/suspend/reply).
/// كل مسار يطابق بوابة الموظفين في Backend المركزي (gateway/staff.js) — لا اختراع.
library;

import 'dart:convert';

import '../../core/network/api_client.dart';
import '../models/staff_models.dart';

class SupportRepository {
  SupportRepository(this._api);

  final ApiClient _api;
  String? _mfaTicket;
  String? _token;

  String? get token => _token;

  Map<String, dynamic> _map(dynamic v) =>
      v is Map ? Map<String, dynamic>.from(v) : <String, dynamic>{};
  List<Map<String, dynamic>> _items(dynamic v) =>
      ((v is Map ? v['items'] : null) as List? ?? [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  // ---------- المصادقة بخطوتين (MFA إلزامي — عقد الخادم) ----------

  /// الخطوة 1: بيانات الدخول → mfaTicket.
  Future<String> beginLogin(String email, String password) async {
    final j = _map(await _api.post('/staff/auth/login', body: {
      'email': email,
      'password': password,
    }));
    final ticket = (j['mfaTicket'] ?? j['mfa_ticket'] ?? '').toString();
    if (ticket.isEmpty) throw ApiException(message: 'mfa_ticket_missing');
    _mfaTicket = ticket;
    return ticket;
  }

  /// الخطوة 2: رمز MFA → توكن الجلسة + حساب الموظف.
  Future<({String token, EmployeeAccount employee})> verifyMfa(String ticket, String code) async {
    final j = _map(await _api.post('/staff/auth/mfa/verify', body: {
      'mfaTicket': ticket,
      'code': code,
    }));
    final token = (j['token'] ?? j['access_token'] ?? '').toString();
    if (token.isEmpty) throw ApiException(message: 'token_missing');
    _token = token;
    final acc = _map(j['account']).isNotEmpty ? _map(j['account']) : j;
    final emp = EmployeeAccount.fromJson(acc);
    return (token: token, employee: emp);
  }

  /// الخروج — محلياً دائماً حتى لو فشل الخادم.
  Future<void> logout() async {
    try {
      await _api.post('/staff/auth/logout');
    } on ApiException {
      // تجاهل — الحالة المحلية تُنظف
    }
    _token = null;
    _mfaTicket = null;
  }

  // ---------- اللوحات والنشاط ----------

  Future<DashboardStats> dashboard() async {
    final j = _map(await _api.get('/staff/dashboard'));
    final s = _map(j['summary']).isEmpty ? j : _map(j['summary']);
    return DashboardStats.fromJson(s);
  }

  Future<List<ActivityEvent>> activity() async {
    final j = _map(await _api.get('/staff/activity'));
    return _items(j).map(ActivityEvent.fromJson).toList();
  }

  // ---------- المستخدمون والاشتراكات ----------

  /// بحث المستخدمين — صفحة موحدة (paged.items/totalPages في الشاشة).
  Future<Paged<UserSummary>> searchUsers({
    String? q,
    int page = 1,
    String? tier,
    String? status,
  }) async {
    final j = _map(await _api.get('/staff/users', query: {
      if (q != null && q.isNotEmpty) 'q': q,
      'page': '$page',
      if (tier != null) 'tier': tier,
      if (status != null) 'status': status,
    }));
    return Paged.parse<UserSummary>(j, UserSummary.fromJson);
  }

  /// دخول كامل بخطوتين معاً (تدفّق شاشة الدخول عند توفر الرمز).
  Future<({String token, EmployeeAccount employee})> completeLogin(
      String email, String password,
      {String? mfaCode}) async {
    if (mfaCode != null) {
      final ticket = await beginLogin(email, password);
      return verifyMfa(ticket, mfaCode);
    }
    throw ApiException(message: 'mfa_code_required');
  }

  /// دخول تجريبي للنسخة المرجعية المحلية فقط (flavor = local-reference +
  /// ?demo=1) — يرمي في أي بيئة أخرى؛ لا حسابات وهمية في الإنتاج.
  Future<({String token, EmployeeAccount employee})> completeDemoLogin() async {
    const flavor = String.fromEnvironment('AYZR_FLAVOR', defaultValue: 'production');
    if (flavor != 'local-reference') {
      throw ApiException(message: 'demo_login_not_available');
    }
    final ticket = await beginLogin('demo@ayzr.com', 'Demo@2026');
    return verifyMfa(ticket, '246810');
  }

  Future<UserDetails> userDetails(String userId) async {
    final j = _map(await _api.get('/staff/users/$userId'));
    return UserDetails.fromJson(j);
  }

  Future<Paged<SubscriptionRecord>> subscriptionHistory(
      {String? userId, String? q, String? plan, String? status, int page = 1}) async {
    final j = _map(await _api.get('/staff/subscriptions/history', query: {
      if (userId != null && userId.isNotEmpty) 'user_id': userId,
      if (q != null && q.isNotEmpty) 'q': q,
      if (plan != null) 'plan': plan,
      if (status != null) 'status': status,
      'page': '$page',
    }));
    return Paged.parse<SubscriptionRecord>(j, SubscriptionRecord.fromJson);
  }

  /// تفعيل اشتراك — Idempotency-Key (عملية حساسة قابلة لإعادة المحاولة).
  /// تفعيل اشتراك — يعيد السجل المحدّث من الخادم (الشاشة تقرأ rec.plan).
  Future<SubscriptionRecord> activate({
    required String userId,
    required String plan,
    required String activationType,
    String? paymentTxId,
    int months = 1,
    String? reason,
    String? notes,
    DateTime? startOverride,
  }) async {
    final j = _map(await _api.postIdempotent('/staff/subscriptions/activate',
        idempotencyKey: ApiClient.newIdempotencyKey(),
        body: {
          'userId': userId,
          'plan': plan,
          'activationType': activationType,
          if (paymentTxId != null && paymentTxId.isNotEmpty) 'paymentTxId': paymentTxId,
          'months': months,
          if (reason != null && reason.isNotEmpty) 'reason': reason,
          if (notes != null && notes.isNotEmpty) 'notes': notes,
          if (startOverride != null) 'startOverride': startOverride.toIso8601String(),
        }));
    return SubscriptionRecord.fromJson(
        _map(j['subscription']).isEmpty ? j : _map(j['subscription']));
  }

  /// إيقاف اشتراك — توقيع الشاشة: subscriptionId + mode + notes.
  Future<void> suspend({
    required String subscriptionId,
    String mode = 'suspend',
    required String reason,
    String? notes,
  }) async {
    await _api.postIdempotent('/staff/subscriptions/suspend',
        idempotencyKey: ApiClient.newIdempotencyKey(),
        body: {
          'subscriptionId': subscriptionId,
          'mode': mode,
          'reason': reason,
          if (notes != null && notes.isNotEmpty) 'notes': notes,
        });
  }

  // ---------- المالية ----------

  Future<Paged<TransactionRecord>> transactions({
    String? status,
    String? userId,
    String? q,
    String? type,
    String? currency,
    int page = 1,
  }) async {
    final j = _map(await _api.get('/staff/financial/transactions', query: {
      if (status != null) 'status': status,
      if (userId != null) 'userId': userId,
      if (q != null && q.isNotEmpty) 'q': q,
      if (type != null) 'type': type,
      if (currency != null) 'currency': currency,
      'page': '$page',
    }));
    return Paged.parse<TransactionRecord>(j, TransactionRecord.fromJson);
  }

  Future<TransactionRecord> transaction(String txId) async =>
      TransactionRecord.fromJson(
          _map(await _api.get('/staff/financial/transactions/$txId')));

  /// ملخص المالية: قائمة الإجماليات لكل عملة + حقول عامة.
  Future<List<CurrencyTotal>> financialSummary() async {
    final j = _map(await _api.get('/staff/financial/summary'));
    final raw = (j['by_currency'] ?? j['items'] ?? j['summary'] ?? j) as List? ??
        [j];
    return (raw as List)
        .whereType<Map>()
        .map((e) => CurrencyTotal.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  // ---------- التذاكر ----------

  Future<Paged<Ticket>> tickets({
    String? status,
    String? assignee,
    String? q,
    int page = 1,
  }) async {
    final j = _map(await _api.get('/staff/tickets', query: {
      if (status != null && status.isNotEmpty) 'status': status,
      if (assignee != null && assignee.isNotEmpty) 'assignee': assignee,
      if (q != null && q.isNotEmpty) 'q': q,
      'page': '$page',
    }));
    return Paged.parse<Ticket>(j, Ticket.fromJson);
  }

  /// تفاصيل التذكرة — سجل مسمى (ticket/messages كما تستخدمه الشاشة).
  Future<({Ticket ticket, List<TicketMessage> messages})> ticketDetail(
      String ticketId) async {
    final j = _map(await _api.get('/staff/tickets/$ticketId'));
    final t = Ticket.fromJson(_map(j['ticket']).isEmpty ? j : _map(j['ticket']));
    final msgs = (j['messages'] as List? ?? [])
        .whereType<Map>()
        .map((e) => TicketMessage.fromJson(Map<String, dynamic>.from(e)))
        .toList();
    return (ticket: t, messages: msgs);
  }

  Future<TicketMessage> sendMessage(String ticketId, String body) async {
    final j = _map(await _api.postIdempotent('/staff/tickets/$ticketId/messages',
        idempotencyKey: ApiClient.newIdempotencyKey(),
        body: {'message': body}));
    return TicketMessage.fromJson(_map(j['message']).isEmpty ? j : _map(j['message']));
  }

  /// ملاحظة داخلية (author: note — لا تظهر للمستخدم أبداً) — تعيد الرسالة
  /// لتوحيد المسار مع sendMessage في الشاشة.
  Future<TicketMessage> addNote(String ticketId, String note) async {
    final j = _map(await _api.postIdempotent('/staff/tickets/$ticketId/messages',
        idempotencyKey: ApiClient.newIdempotencyKey(),
        body: {'message': note, 'internal_note': true}));
    return TicketMessage.fromJson(
        _map(j['message']).isEmpty ? j : _map(j['message']));
  }

  Future<Ticket> assign(String ticketId, String employeeId) async {
    final j = _map(await _api.postIdempotent('/staff/tickets/$ticketId/assign',
        idempotencyKey: ApiClient.newIdempotencyKey(),
        body: {'assigneeId': employeeId}));
    return Ticket.fromJson(_map(j['ticket']).isEmpty ? j : _map(j['ticket']));
  }

  Future<Ticket> changeStatus(String ticketId, String status, String reason) async {
    final j = _map(await _api.postIdempotent('/staff/tickets/$ticketId/status',
        idempotencyKey: ApiClient.newIdempotencyKey(),
        body: {'status': status, 'reason': reason}));
    return Ticket.fromJson(_map(j['ticket']).isEmpty ? j : _map(j['ticket']));
  }

  Future<List<ReplyTemplate>> templates() async {
    final j = _map(await _api.get('/staff/reply-templates'));
    return _items(j).map(ReplyTemplate.fromJson).toList();
  }

  // ---------- الإشعارات والتدقيق والتقارير ----------

  Future<Paged<StaffNotification>> notifications() async {
    final j = _map(await _api.get('/staff/notifications'));
    return Paged.parse<StaffNotification>(j, StaffNotification.fromJson);
  }

  Future<void> markNotificationsRead({bool all = true}) async {
    await _api.postIdempotent('/staff/notifications/read',
        idempotencyKey: ApiClient.newIdempotencyKey(),
        body: {'all': all});
  }

  Future<Paged<AuditEntry>> audit({
    String? operator,
    String? affectedUser,
    String? action,
    int page = 1,
  }) async {
    final j = _map(await _api.get('/staff/audit', query: {
      'page': '$page',
      if (operator != null && operator.isNotEmpty) 'operator': operator,
      if (affectedUser != null && affectedUser.isNotEmpty)
        'affectedUser': affectedUser,
      if (action != null && action.isNotEmpty) 'action': action,
    }));
    return Paged.parse<AuditEntry>(j, AuditEntry.fromJson);
  }

  /// تقرير الفترة (مفرد — الشاشة تعرضه كملخص واحد).
  Future<ReportSummary> reports({String? range}) async {
    final j = _map(await _api.get('/staff/reports',
        query: {if (range != null) 'range': range}));
    return ReportSummary.fromJson(j);
  }

  /// تصدير تقرير — الخادم يبني الملف، العميل يخزنه نصياً.
  Future<String> exportReport(
      {required String report, required String range, required String format}) async {
    final v = await _api.get('/staff/reports/export',
        query: {'report': report, 'range': range, 'format': format});
    return v is String ? v : jsonEncode(v ?? {});
  }

  /// فك توكن JWT للعرض (تشخيص — الصلاحيات تبقى خادمية).
  static Map<String, dynamic> decodeJwt(String token) {
    try {
      final part = token.split('.')[1];
      final normalized = base64Url.normalize(part);
      return Map<String, dynamic>.from(
          jsonDecode(utf8.decode(base64Url.decode(normalized))) as Map);
    } catch (_) {
      return {};
    }
  }
}
