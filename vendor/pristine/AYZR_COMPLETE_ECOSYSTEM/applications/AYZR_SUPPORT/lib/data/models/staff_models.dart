/// نماذج تطبيق الدعم — العقد المرجعي من test/staff_domain_test.dart:
/// حساب الموظف من core/permissions (مصدر وحيد — لا تكرار) · المالية
/// (TxStatus/TxType/TransactionRecord) · التذاكر (TicketStatusStaff/MsgAuthor) ·
/// ترقيم Paged · خطط Free/Pro/VIP Gold فقط (لا Plus مُختلق).
library;

export '../../core/permissions/permissions.dart'
    show EmployeeAccount, StaffRole, Permission, defaultRolePermissions;

import 'package:flutter/foundation.dart' show immutable;

import '../../core/permissions/permissions.dart';

// ---------- المالية (عقد /staff/financial/*) ----------

/// حالة المعاملة — كتالوج الخادم الحقيقي حصراً؛ المجهول → pending (لا اختراع).
enum TxStatus { pending, confirming, completed, failed, expired, cancelled }

TxStatus txStatusFromServer(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'confirming':
      return TxStatus.confirming;
    case 'completed':
      return TxStatus.completed;
    case 'failed':
      return TxStatus.failed;
    case 'expired':
      return TxStatus.expired;
    case 'cancelled':
      return TxStatus.cancelled;
    default:
      return TxStatus.pending;
  }
}

/// نوع المعاملة.
enum TxType { payment, recharge, refund, adjustment }

TxType txTypeFromServer(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'recharge':
      return TxType.recharge;
    case 'refund':
      return TxType.refund;
    case 'adjustment':
      return TxType.adjustment;
    default:
      return TxType.payment;
  }
}

/// حالة التحقق اليدوي.
enum ConfirmState { unverified, verifying, verified, rejected }

ConfirmState confirmStateFrom(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'verifying':
      return ConfirmState.verifying;
    case 'verified':
      return ConfirmState.verified;
    case 'rejected':
      return ConfirmState.rejected;
    default:
      return ConfirmState.unverified;
  }
}

/// قيد زمني في مسار المعاملة.
@immutable
class TxTimelineEntry {
  const TxTimelineEntry({required this.text, required this.at});

  final String text;
  final DateTime at;

  factory TxTimelineEntry.fromJson(Map<String, dynamic> j) => TxTimelineEntry(
        text: (j['text'] ?? '').toString(),
        at: DateTime.tryParse((j['at'] ?? '').toString()) ?? DateTime.now(),
      );
}

/// معاملة مالية كما تعرضها الشاشة المالية — المستخدم من الكائن المتداخل.
@immutable
class TransactionRecord {
  const TransactionRecord({
    required this.id,
    required this.type,
    required this.status,
    required this.currency,
    required this.amount,
    required this.verification,
    required this.createdAt,
    this.userName,
    this.userId,
    this.network,
    this.txid,
    this.subscriptionId,
    this.walletAddress,
    this.confirmedAt,
    this.timeline = const [],
  });

  final String id;
  final TxType type;
  final TxStatus status;
  final String currency;
  final num amount;
  final ConfirmState verification;
  final DateTime createdAt;
  final String? userName;
  final String? userId;
  final String? network;
  final String? txid;
  final String? subscriptionId;
  final String? walletAddress;
  /// وقت تأكيد المعاملة (الشاشة المالية).
  final DateTime? confirmedAt;
  final List<TxTimelineEntry> timeline;

  factory TransactionRecord.fromJson(Map<String, dynamic> j) {
    final user = (j['user'] as Map?)?.cast<String, dynamic>();
    return TransactionRecord(
      id: (j['id'] ?? '').toString(),
      type: txTypeFromServer(j['type']?.toString()),
      status: txStatusFromServer(j['status']?.toString()),
      currency: (j['currency'] ?? 'USDT').toString(),
      amount: (j['amount'] as num?) ?? 0,
      verification: confirmStateFrom(
          j['verification']?.toString() ?? j['status']?.toString()),
      createdAt: DateTime.tryParse((j['createdAt'] ?? j['created_at'] ?? '').toString()) ??
          DateTime.now(),
      userName: (user?['name'] ?? j['user_name'] ?? '')?.toString(),
      userId: (user?['id'] ?? j['user_id'])?.toString(),
      network: j['network']?.toString(),
      txid: (j['txid'] ?? j['txId'])?.toString(),
      walletAddress: (j['wallet_address'] ?? j['walletAddress'])?.toString(),
      confirmedAt: DateTime.tryParse(
          (j['confirmed_at'] ?? j['confirmedAt'] ?? '').toString()),
      subscriptionId: (j['subscription_id'] ?? j['subscriptionId'])?.toString(),
      timeline: (j['timeline'] as List? ?? [])
          .whereType<Map>()
          .map((e) => TxTimelineEntry.fromJson(Map<String, dynamic>.from(e)))
          .toList(),
    );
  }
}

// ---------- التذاكر (عقد /staff/tickets) ----------

/// حالة التذكرة — كتالوج الخادم: new | waiting_staff | closed
/// (answered لقب تاريخي يحمل معنى waiting_staff — الاختبار المرجعي).
enum TicketStatusStaff { open, newT, inProgress, waitingStaff, waitingUser, closed }

TicketStatusStaff ticketStatusFromServer(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'new':
      return TicketStatusStaff.newT;
    case 'in_progress':
    case 'inprogress':
      return TicketStatusStaff.inProgress;
    case 'waiting_staff':
    case 'answered':
      return TicketStatusStaff.waitingStaff;
    case 'waiting_user':
    case 'waiting_user_reply':
      return TicketStatusStaff.waitingUser;
    case 'closed':
      return TicketStatusStaff.closed;
    default:
      return TicketStatusStaff.open;
  }
}

/// تصنيف مرسل الرسالة — الملاحظة الداخلية لا تعرض أبداً كرسالة مستخدم.
enum MsgAuthor { user, staff, note }

MsgAuthor msgAuthorFrom(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'staff':
      return MsgAuthor.staff;
    case 'note':
      return MsgAuthor.note;
    default:
      return MsgAuthor.user;
  }
}

@immutable
class TicketMessage {
  const TicketMessage({
    required this.id,
    required this.author,
    String? body,
    required this.createdAt,
    this.authorName,
    this.imageUrl,
    bool sent = true,
    String? text,
  })  : body = body ?? text ?? '',
        _sent = sent;

  final String id;
  final MsgAuthor author;
  final String body;
  final DateTime createdAt;
  final String? authorName;
  final String? imageUrl;
  /// حالة الإرسال المتفائلي (رسائل المحلي قبل تأكيد الخادم).
  final bool _sent;

  bool get sent => _sent;
  String get text => body;

  bool get isNote => author == MsgAuthor.note;
  bool get isStaff => author == MsgAuthor.staff;
  bool get isUser => author == MsgAuthor.user;

  TicketMessage withSent(bool s) => TicketMessage(
        id: id,
        author: author,
        body: body,
        createdAt: createdAt,
        authorName: authorName,
        imageUrl: imageUrl,
        sent: s,
      );

  factory TicketMessage.fromJson(Map<String, dynamic> j) => TicketMessage(
        id: (j['id'] ?? '').toString(),
        author: msgAuthorFrom(j['author']?.toString()),
        body: (j['body'] ?? j['text'] ?? j['message'] ?? '').toString(),
        createdAt: DateTime.tryParse(
                (j['createdAt'] ?? j['created_at'] ?? '').toString()) ??
            DateTime.now(),
        authorName: j['author_name']?.toString() ?? j['authorName']?.toString(),
        imageUrl: j['image_url']?.toString() ?? j['image']?.toString(),
      );
}

/// أولوية التذكرة.
enum TicketPriority { low, normal, high }

TicketPriority ticketPriorityFrom(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'high':
      return TicketPriority.high;
    case 'low':
      return TicketPriority.low;
    default:
      return TicketPriority.normal;
  }
}

/// تذكرة كما تعرضها شاشة الدعم.
@immutable
class Ticket {
  const Ticket({
    required this.id,
    required this.userId,
    required this.userName,
    required this.subject,
    required this.status,
    required this.priority,
    required this.createdAt,
    required this.updatedAt,
    this.assigneeName,
    this.lastMessage,
  });

  final String id;
  final String userId;
  final String userName;
  final String subject;
  final TicketStatusStaff status;
  final TicketPriority priority;
  final DateTime createdAt;
  final DateTime updatedAt;
  final String? assigneeName;
  final String? lastMessage;

  factory Ticket.fromJson(Map<String, dynamic> j) => Ticket(
        id: (j['id'] ?? '').toString(),
        userId: (j['user_id'] ?? j['userId'] ?? '').toString(),
        userName: (j['user_name'] ?? j['userName'] ?? j['name'] ?? '').toString(),
        subject: (j['subject'] ?? '').toString(),
        status: ticketStatusFromServer(j['status']?.toString()),
        priority: ticketPriorityFrom(j['priority']?.toString()),
        createdAt: DateTime.tryParse((j['created_at'] ?? j['createdAt'] ?? '').toString()) ??
            DateTime.now(),
        updatedAt: DateTime.tryParse((j['updated_at'] ?? j['updatedAt'] ?? '').toString()) ??
            DateTime.now(),
        assigneeName: j['assignee_name']?.toString() ?? j['assigneeName']?.toString(),
        lastMessage: j['last_message']?.toString(),
      );
}

/// اسم الاستخدام في شاشة التذاكر (نفس العقد).
typedef TicketStaff = Ticket;

// ---------- المستخدمون ----------

/// أنواع أحداث النشاط الحي على لوحة الموظفين (dashboard_screen).
enum ActivityKind {
  newUser,
  newTicket,
  newMessage,
  subscriptionActivated,
  subscriptionSuspended,
  rechargeLogged,
  txStatusUpdated;
}

ActivityKind activityKindFrom(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'new_user':
    case 'newuser':
      return ActivityKind.newUser;
    case 'new_ticket':
    case 'newticket':
      return ActivityKind.newTicket;
    case 'new_message':
    case 'newmessage':
      return ActivityKind.newMessage;
    case 'subscription_activated':
      return ActivityKind.subscriptionActivated;
    case 'subscription_suspended':
      return ActivityKind.subscriptionSuspended;
    case 'recharge_logged':
      return ActivityKind.rechargeLogged;
    case 'tx_status_updated':
      return ActivityKind.txStatusUpdated;
    default:
      return ActivityKind.newMessage;
  }
}

/// قيد نشاط حي (/staff/activity).
@immutable
class ActivityEntry {
  const ActivityEntry({
    required this.kind,
    required this.text,
    required this.at,
    this.meta = const {},
  });

  final ActivityKind kind;
  final String text;
  final DateTime at;
  final Map<String, dynamic> meta;

  /// اسم المشغّل إن ورد في meta (الشاشة تعرضه تحت النص).
  String? get operatorName => meta['operator']?.toString() ?? meta['operatorName']?.toString();

  factory ActivityEntry.fromJson(Map<String, dynamic> j) => ActivityEntry(
        kind: activityKindFrom(j['kind']?.toString() ?? j['type']?.toString()),
        text: (j['text'] ?? j['message'] ?? '').toString(),
        at: DateTime.tryParse((j['at'] ?? j['created_at'] ?? '').toString()) ??
            DateTime.now(),
        meta: j is Map
            ? Map<String, dynamic>.from({
                ...(j['meta'] is Map
                    ? Map<String, dynamic>.from(j['meta'] as Map)
                    : <String, dynamic>{}),
                if (j['operator'] != null) 'operator': j['operator'],
                if (j['operatorName'] != null) 'operatorName': j['operatorName'],
              })
            : const {},
      );
}

/// حالة الحساب (شاشة المستخدمين: active/suspended/banned).
enum AccountState { active, suspended, banned }

AccountState accountStateFrom(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'suspended':
      return AccountState.suspended;
    case 'banned':
    case 'closed':
      return AccountState.banned;
    default:
      return AccountState.active;
  }
}

/// مستوى المستخدم من جانب الدعم.
enum UserTier { free, pro, vipGold }

UserTier userTierFrom(String? raw) {
  final t = (raw ?? '').toUpperCase().replaceAll('_', ' ').trim();
  if (t == 'PRO') return UserTier.pro;
  if (t == 'VIP' || t == 'VIP GOLD') return UserTier.vipGold;
  return UserTier.free;
}

/// ملخص مستخدم (عقد /staff/users + Paged).
@immutable
class UserSummary {
  const UserSummary({
    required this.id,
    required this.name,
    required this.tier,
    required this.state,
    this.email,
    this.publicId,
    this.expiry,
    this.country,
    this.language,
    this.registeredAt,
    this.openTickets = 0,
  });

  final String id;
  final String name;
  final UserTier tier;
  final AccountState state;
  final String? email;
  final String? publicId;
  /// تاريخ انتهاء الاشتراك (شاشة المستخدمين: Fmt.date).
  final DateTime? expiry;
  final String? country;
  final String? language;
  final DateTime? registeredAt;
  final int openTickets;

  bool get isActive => state == AccountState.active;
  bool get hasOpenTickets => openTickets > 0;

  factory UserSummary.fromJson(Map<String, dynamic> j) => UserSummary(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? j['username'] ?? '').toString(),
        tier: userTierFrom(j['tier']?.toString()),
        state: accountStateFrom(j['state']?.toString()),
        email: j['email']?.toString(),
        publicId: j['public_id']?.toString() ?? j['publicId']?.toString(),
        expiry: DateTime.tryParse((j['expiry'] ?? '').toString()),
        country: j['country']?.toString(),
        language: j['language']?.toString(),
        registeredAt:
            DateTime.tryParse((j['registered_at'] ?? j['createdAt'] ?? '').toString()),
        openTickets: _i(j['open_tickets'] ?? j['openTickets']),
      );
}

/// تفاصيل مستخدم (شاشة UserDetails).
class UserDetails {
  const UserDetails({
    required this.user,
    this.subscription,
    this.lastLoginAt,
    this.lastActivity,
    this.financial = const FinancialSummary(),
  });

  final UserSummary user;
  final SubscriptionRecord? subscription;
  /// وقت آخر دخول/نشاط (شاشة التفاصيل: Fmt.dateTime).
  final DateTime? lastLoginAt;
  final DateTime? lastActivity;
  /// ملخص مالي مختصر للمستخدم (بطاقة المالية في التفاصيل).
  final FinancialSummary financial;

  /// اسم الاستخدام في شاشة التفاصيل (d.summary.id).
  UserSummary get summary => user;

  factory UserDetails.fromJson(Map<String, dynamic> j) => UserDetails(
        user: UserSummary.fromJson(j),
        subscription: j['subscription'] is Map
            ? SubscriptionRecord.fromJson(
                Map<String, dynamic>.from(j['subscription'] as Map))
            : null,
        lastLoginAt:
            DateTime.tryParse((j['last_login_at'] ?? j['lastLoginAt'] ?? '').toString()),
        lastActivity:
            DateTime.tryParse((j['last_activity'] ?? j['lastActivity'] ?? '').toString()),
        financial: j['financial'] is Map
            ? FinancialSummary.fromJson(Map<String, dynamic>.from(j['financial'] as Map))
            : const FinancialSummary(),
      );
}

// ---------- الاشتراكات (خطط Free/Pro/VIP Gold فقط — لا Plus مُختلق) ----------

enum SubPlan { free, pro, vip }

SubPlan subPlanFromServer(String? raw) {
  final t = (raw ?? '').toUpperCase().replaceAll('_', ' ').trim();
  if (t == 'PRO') return SubPlan.pro;
  if (t == 'VIP' || t == 'VIP GOLD') return SubPlan.vip;
  return SubPlan.free; // المجهول وplus → free (لا اختراع خطط)
}

enum SubStateStaff { active, suspended, cancelled, expired }

SubStateStaff subStateFromServer(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'suspended':
      return SubStateStaff.suspended;
    case 'cancelled':
      return SubStateStaff.cancelled;
    case 'expired':
      return SubStateStaff.expired;
    default:
      return SubStateStaff.active;
  }
}

@immutable
class SubscriptionRecord {
  const SubscriptionRecord({
    required this.id,
    required this.userId,
    required this.plan,
    this.state = SubStateStaff.active,
    required this.start,
    required this.expiry,
    this.activationType,
    this.activatedBy,
    this.autoRenew = false,
    this.userName = '',
    this.activationMethod,
    this.changes = const <ChangeEntry>[],
    this.tier = UserTier.free,
  });

  final String id;
  final String userId;
  final SubPlan plan;
  final SubStateStaff state;
  final DateTime start;
  final DateTime expiry;
  final String? activationType;
  final String? activatedBy;
  final bool autoRenew;
  /// اسم المستخدم المرتبط (شاشة السجل تعرضه مباشرة).
  final String userName;
  /// طريقة التفعيل كما تعرضها شاشة السجل (paid | manual | …).
  final String? activationMethod;
  /// سجل التغييرات على الاشتراك (شاشة السجل: changes).
  final List<ChangeEntry> changes;
  /// مستوى المستخدم (free افتراضياً — الشاشة تعرضه غير شرطي).
  final UserTier tier;

  bool get manuallyActivated => activationType == 'manual';

  factory SubscriptionRecord.fromJson(Map<String, dynamic> j) =>
      SubscriptionRecord(
        id: (j['id'] ?? '').toString(),
        userId: (j['user_id'] ?? j['userId'] ?? '').toString(),
        plan: subPlanFromServer(j['plan']?.toString()),
        state: subStateFromServer(j['state']?.toString()),
        start: DateTime.tryParse((j['start'] ?? '').toString()) ?? DateTime.now(),
        expiry: DateTime.tryParse((j['expiry'] ?? '').toString()) ?? DateTime.now(),
        activationType: j['activation_type']?.toString() ?? j['activationType']?.toString(),
        activatedBy: j['activated_by']?.toString() ?? j['activatedBy']?.toString(),
        autoRenew: j['auto_renew'] == true || j['autoRenew'] == true,
        userName: (j['user_name'] ?? j['userName'] ?? '').toString(),
        tier: userTierFrom(j['tier']?.toString()),
        activationMethod:
            (j['activation_method'] ?? j['activationMethod'])?.toString(),
        changes: (j['changes'] as List? ?? [])
            .whereType<Map>()
            .map((e) => ChangeEntry.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
      );
}

// ---------- الترقيم واللوحات والتدقيق ----------

/// اسم بديل مستخدم في الشاشات (نفس ملخص المستخدم).
typedef User = UserSummary;

/// اسم الاستخدام في لوحة النشاط (dashboard_screen).
typedef ActivityEvent = ActivityEntry;

/// قالب رد جاهز (عقد /staff/reply-templates).
class ReplyTemplate {
  const ReplyTemplate({
    required this.id,
    required this.title,
    required this.body,
  });

  final String id;
  final String title;
  final String body;

  factory ReplyTemplate.fromJson(Map<String, dynamic> j) => ReplyTemplate(
        id: (j['id'] ?? '').toString(),
        title: (j['title_ar'] ?? j['titleAr'] ?? j['title'] ?? '').toString(),
        body: (j['body_ar'] ?? j['bodyAr'] ?? j['body'] ?? '').toString(),
      );
}

/// قيد تغيير على الاشتراك (شاشة السجل: text/operatorName/at).
class ChangeEntry {
  const ChangeEntry({
    required this.text,
    required this.at,
    this.operatorName,
  });

  final String text;
  final DateTime at;
  final String? operatorName;

  factory ChangeEntry.fromJson(Map<String, dynamic> j) => ChangeEntry(
        text: (j['text'] ?? j['change'] ?? '').toString(),
        at: DateTime.tryParse((j['at'] ?? '').toString()) ?? DateTime.now(),
        operatorName: (j['operator'] ?? j['operatorName'])?.toString(),
      );
}

/// آخر معاملة مرجعية (users_screen: بطاقة المالية).
class LastTransactionInfo {
  const LastTransactionInfo({required this.id, this.amount, this.currency});

  final String id;
  final num? amount;
  final String? currency;

  factory LastTransactionInfo.fromJson(Map<String, dynamic> j) =>
      LastTransactionInfo(
        id: (j['id'] ?? '').toString(),
        amount: j['amount'] is num ? j['amount'] as num : null,
        currency: j['currency']?.toString(),
      );
}

/// ملخص مالي للمستخدم في تفاصيله (users_screen: بطاقات العدادات).
class FinancialSummary {
  const FinancialSummary({
    this.rechargesCount = 0,
    this.paymentsCount = 0,
    this.paymentsSuccess = 0,
    this.paymentsPending = 0,
    this.paymentsFailed = 0,
    this.rechargesTotal = 0,
    this.byCurrency = const [],
    this.lastTransaction,
  });

  final int rechargesCount;
  final int paymentsCount;
  final int paymentsSuccess;
  final int paymentsPending;
  final int paymentsFailed;
  final num rechargesTotal;
  final List<CurrencyTotal> byCurrency;
  /// آخر معاملة كما تعرضها البطاقة (id مرجعي — من الخادم عند توفره).
  final LastTransactionInfo? lastTransaction;

  factory FinancialSummary.fromJson(Map<String, dynamic> j) => FinancialSummary(
        rechargesCount: _i(j['recharges_count'] ?? j['rechargesCount']),
        paymentsCount: _i(j['payments_count'] ?? j['paymentsCount']),
        paymentsSuccess: _i(j['payments_success'] ?? j['paymentsSuccess']),
        paymentsPending: _i(j['payments_pending'] ?? j['paymentsPending']),
        paymentsFailed: _i(j['payments_failed'] ?? j['paymentsFailed']),
        rechargesTotal: (j['recharges_total'] ?? j['rechargesTotal'] ?? 0) is num
            ? (j['recharges_total'] ?? j['rechargesTotal'] ?? 0) as num
            : 0,
        byCurrency: (j['by_currency'] as List? ?? [])
            .whereType<Map>()
            .map((e) => CurrencyTotal.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        lastTransaction: j['last_transaction'] is Map || j['lastTransaction'] is Map
            ? LastTransactionInfo.fromJson(Map<String, dynamic>.from(
                (j['last_transaction'] ?? j['lastTransaction']) as Map))
            : null,
      );
}

/// أداء عضو الفريق في تقرير الفترة (reports_screen: name/received/resolved).
class TeamStat {
  const TeamStat({
    required this.name,
    this.received = 0,
    this.resolved = 0,
  });

  final String name;
  final int received;
  final int resolved;

  factory TeamStat.fromJson(Map<String, dynamic> j) => TeamStat(
        name: (j['name'] ?? j['operator'] ?? '').toString(),
        received: _i(j['received']),
        resolved: _i(j['resolved']),
      );
}

/// إجمالي لكل عملة (شاشة المالية).
class CurrencyTotal {
  const CurrencyTotal({
    required this.currency,
    this.total = 0,
    this.count = 0,
    this.pending = 0,
  });

  final String currency;
  final num total;
  final int count;
  final int pending;

  /// حقول الشاشة المالية (إجماليات الشحن).
  num get rechargeTotal => total;
  int get rechargeCount => count;
  /// حقول شاشة التقارير لكل عملة.
  num get rechargesTotal => total;
  int get rechargesCount => count;
  int get pendingCount => pending;
  int get failedCount => 0; // الخادم الحالي لا يرسل failed لكل عملة — صفر صادق

  factory CurrencyTotal.fromJson(Map<String, dynamic> j) => CurrencyTotal(
        currency: (j['currency'] ?? '').toString(),
        total: (j['total'] ?? j['amount'] ?? 0) is num
            ? (j['total'] ?? j['amount'] ?? 0) as num
            : num.tryParse('${j['total'] ?? 0}') ?? 0,
        count: _i(j['count']),
        pending: _i(j['pending']),
      );
}

/// صفحة موحدة — تحليل دفاعي (الاختبار المرجعي).
class Paged<T> {
  const Paged({
    required this.items,
    required this.page,
    required this.totalPages,
    this.total = 0,
  });

  final List<T> items;
  final int page;
  final int totalPages;
  final int total;

  bool get hasMore => page < totalPages;

  static Paged<T> parse<T>(
    Map<String, dynamic> j,
    T Function(Map<String, dynamic>) fromJson,
  ) =>
      Paged<T>(
        items: (j['items'] as List? ?? [])
            .whereType<Map>()
            .map((e) => fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        page: j['page'] is int ? j['page'] as int : int.tryParse('${j['page'] ?? 1}') ?? 1,
        totalPages: j['totalPages'] is int
            ? j['totalPages'] as int
            : int.tryParse('${j['totalPages'] ?? 1}') ?? 1,
        total: j['total'] is int ? j['total'] as int : int.tryParse('${j['total'] ?? 0}') ?? 0,
      );
}

/// أرقام لوحة الموظفين (عقد /staff/dashboard).
@immutable
class DashboardStats {
  const DashboardStats({
    required this.users,
    required this.activeSubscriptions,
    required this.openTickets,
    required this.myOpenTickets,
    this.revenueMonth = 0,
    this.totalUsers = 0,
    this.activeUsers = 0,
    this.proSubscriptions = 0,
    this.suspendedSubscriptions = 0,
    this.vipSubscriptions = 0,
    this.ticketsOpen = 0,
    this.ticketsInProgress = 0,
    this.ticketsAwaitingStaff = 0,
    this.ticketsClosed = 0,
    this.pendingReviews = 0,
    this.newUser = 0,
    this.newTicket = 0,
    this.newMessage = 0,
    this.subscriptionActivated = 0,
    this.subscriptionSuspended = 0,
    this.rechargeLogged = 0,
    this.txStatusUpdated = 0,
  });

  final int users;
  final int activeSubscriptions;
  final int openTickets;
  final int myOpenTickets;
  final int revenueMonth;
  // عدادات اللوحة الكاملة (dashboard_screen)
  final int totalUsers;
  final int activeUsers;
  final int proSubscriptions;
  final int suspendedSubscriptions;
  final int vipSubscriptions;
  final int ticketsOpen;
  final int ticketsInProgress;
  final int ticketsAwaitingStaff;
  final int ticketsClosed;
  final int pendingReviews;
  // نشاط اليوم (بث الحي — dashboard_screen)
  final int newUser;
  final int newTicket;
  final int newMessage;
  final int subscriptionActivated;
  final int subscriptionSuspended;
  final int rechargeLogged;
  final int txStatusUpdated;

  factory DashboardStats.fromJson(Map<String, dynamic> j) => DashboardStats(
        users: _i(j['users'] ?? j['users_total'] ?? j['total_users']),
        activeSubscriptions:
            _i(j['active_subscriptions'] ?? j['subscriptions_active']),
        openTickets: _i(j['open_tickets'] ?? j['tickets_open']),
        myOpenTickets: _i(j['my_open_tickets'] ?? j['my_tickets']),
        revenueMonth: _i(j['revenue_month'] ?? j['revenue']),
        totalUsers: _i(j['total_users'] ?? j['users_total'] ?? j['users']),
        activeUsers: _i(j['active_users']),
        proSubscriptions: _i(j['pro_subscriptions']),
        suspendedSubscriptions: _i(j['suspended_subscriptions']),
        vipSubscriptions: _i(j['vip_subscriptions']),
        ticketsOpen: _i(j['tickets_open'] ?? j['open_tickets']),
        ticketsInProgress: _i(j['tickets_in_progress']),
        ticketsAwaitingStaff: _i(j['tickets_awaiting_staff']),
        ticketsClosed: _i(j['tickets_closed']),
        pendingReviews: _i(j['pending_reviews']),
        newUser: _i(j['new_user']),
        newTicket: _i(j['new_ticket']),
        newMessage: _i(j['new_message']),
        subscriptionActivated: _i(j['subscription_activated']),
        subscriptionSuspended: _i(j['subscription_suspended']),
        rechargeLogged: _i(j['recharge_logged']),
        txStatusUpdated: _i(j['tx_status_updated']),
      );
}

/// تقرير (عقد /staff/reports).
@immutable
class ReportSummary {
  const ReportSummary({
    required this.id,
    required this.title,
    required this.period,
    this.newUsers = 0,
    this.activatedSubs = 0,
    this.closedTickets = 0,
    this.suspendedSubs = 0,
    this.proCount = 0,
    this.vipCount = 0,
    this.team = const [],
    this.byCurrency = const [],
    this.ticketsReceived = 0,
    this.ticketsResolved = 0,
    this.avgFirstResponseMin = 0,
    this.avgResolutionMin = 0,
  });

  final String id;
  final String title;
  final String period;
  final int newUsers;
  final int activatedSubs;
  final int closedTickets;
  final int suspendedSubs;
  final int proCount;
  final int vipCount;
  /// أداء أعضاء الفريق المسؤولون عن الفترة.
  final List<TeamStat> team;
  /// تجميع الإيرادات بالعملة (USDT/USD/…) — قائمة كما تعرضها الشاشة.
  final List<CurrencyTotal> byCurrency;
  final int ticketsReceived;
  final int ticketsResolved;
  final int avgFirstResponseMin;
  final int avgResolutionMin;

  factory ReportSummary.fromJson(Map<String, dynamic> j) => ReportSummary(
        id: (j['id'] ?? '').toString(),
        title: (j['title'] ?? '').toString(),
        period: (j['period'] ?? '').toString(),
        newUsers: _i(j['new_users'] ?? j['newUsers']),
        activatedSubs: _i(j['activated_subs'] ?? j['activatedSubs']),
        closedTickets: _i(j['closed_tickets'] ?? j['closedTickets']),
        suspendedSubs: _i(j['suspended_subs'] ?? j['suspendedSubs']),
        proCount: _i(j['pro_count'] ?? j['proCount']),
        vipCount: _i(j['vip_count'] ?? j['vipCount']),
        team: (j['team'] as List? ?? [])
            .whereType<Map>()
            .map((e) => TeamStat.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        byCurrency: (j['by_currency'] as List? ?? j['byCurrency'] as List? ?? [])
            .whereType<Map>()
            .map((e) => CurrencyTotal.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        ticketsReceived: _i(j['tickets_received'] ?? j['ticketsReceived']),
        ticketsResolved: _i(j['tickets_resolved'] ?? j['ticketsResolved']),
        avgFirstResponseMin: _i(j['avg_first_response_min'] ?? j['avgFirstResponseMin']),
        avgResolutionMin: _i(j['avg_resolution_min'] ?? j['avgResolutionMin']),
      );
}

/// قيد تدقيق (سلسلة hash المركزية).
@immutable
class AuditEntry {
  const AuditEntry({
    required this.id,
    required this.at,
    required this.actorName,
    required this.action,
    required this.result,
    this.reason,
    this.ip,
    this.affectedUserName,
    this.userId,
    this.oldValue,
    this.newValue,
  });

  final String id;
  final DateTime at;
  final String actorName;
  final String action;
  final String result;
  final String? reason;
  final String? ip;
  final String? affectedUserName;
  final String? userId;
  final String? oldValue;
  final String? newValue;

  /// اسم المشغّل كما تعرضه شاشة التدقيق.
  String get operatorName => actorName;

  AuditResult get outcome =>
      result == 'denied' || result == 'failed' ? AuditResult.denied : AuditResult.success;

  factory AuditEntry.fromJson(Map<String, dynamic> j) => AuditEntry(
        id: (j['id'] ?? j['at'] ?? '').toString(),
        at: DateTime.tryParse((j['at'] ?? j['created_at'] ?? '').toString()) ??
            DateTime.now(),
        actorName: (j['actorName'] ?? j['actor_name'] ?? j['actor'] ?? '').toString(),
        action: (j['action'] ?? '').toString(),
        result: (j['result'] ?? 'success').toString(),
        reason: j['reason']?.toString(),
        ip: j['ip']?.toString(),
        affectedUserName:
            (j['affectedUserName'] ?? j['affected_user_name'] ?? j['targetName'])?.toString(),
        userId: (j['userId'] ?? j['user_id'] ?? j['targetId'])?.toString(),
        oldValue: (j['oldValue'] ?? j['old_value'])?.toString(),
        newValue: (j['newValue'] ?? j['new_value'])?.toString(),
      );
}

enum AuditResult { success, denied }

/// إشعار داخلي للموظفين (In-App حسب قرار التسليم — بلا Push للموظفين).
enum StaffNotificationKind {
  ticket,
  subscription,
  system,
  newUser,
  newTicket,
  newMessage,
  userReply,
  slaBreached,
  reviewNeeded,
  subscriptionNeedsAction,
  approvalNeeded,
  subscriptionActivated,
  subscriptionSuspended,
  rechargeLogged,
  txStatusUpdated;
}

@immutable
class StaffNotification {
  const StaffNotification({
    required this.id,
    this.title = '',
    String? body,
    String? text,
    required this.at,
    this.kind = StaffNotificationKind.system,
    this.read = false,
    this.route,
    this.ticketId,
    this.userId,
  }) : body = body ?? text ?? '';

  final String id;
  final StaffNotificationKind kind;
  final String title;
  final String body;
  final DateTime at;
  final bool read;
  final String? route;
  /// نص الرسالة كما تستخدمه الشاشة (مرادف body).
  final String? ticketId;
  final String? userId;

  String get text => body;

  factory StaffNotification.fromJson(Map<String, dynamic> j) {
    StaffNotificationKind k = StaffNotificationKind.system;
    final rawKind = (j['kind'] ?? '').toString().toLowerCase();
    if (rawKind == 'ticket') k = StaffNotificationKind.ticket;
    if (rawKind == 'subscription') k = StaffNotificationKind.subscription;
    return StaffNotification(
      id: (j['id'] ?? '').toString(),
      kind: k,
      title: (j['title'] ?? '').toString(),
      body: (j['body'] ?? '').toString(),
      at: DateTime.tryParse((j['at'] ?? '').toString()) ?? DateTime.now(),
      read: j['read'] == true || j['readAt'] != null,
      route: j['route']?.toString(),
      ticketId: (j['ticket_id'] ?? j['ticketId'])?.toString(),
      userId: (j['user_id'] ?? j['userId'])?.toString(),
    );
  }
}

int _i(dynamic v) => v is int ? v : int.tryParse('${v ?? ''}') ?? 0;
