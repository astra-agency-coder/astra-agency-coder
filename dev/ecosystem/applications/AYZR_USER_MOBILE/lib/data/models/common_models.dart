/// النماذج المشتركة — العقود المرجعية من الشاشات/المتحكمات والاختبارات:
/// الأخطاء تُصدَّر من ApiClient (مصدر وحيد) · PastTrade لمنحنى الأرباح ·
/// نماذج الرئيسية · المحادثات والتذاكر · المجتمع والأداء.
library;

export '../../core/network/api_client.dart'
    show AppFailure, NetworkFailure, AuthFailure, NotFoundFailure, ServerFailure;

import 'package:flutter/foundation.dart' show immutable;

/// صفقة سابقة لمنحنى الأرباح — direction: true = رابحة (pips >= 0) (profit_curve_test).
@immutable
class PastTrade {
  const PastTrade({
    required this.symbol,
    required this.direction,
    required this.pips,
  });

  final String symbol;
  final bool direction;
  final double pips;
}

/// تحويل أداء الملف الشخصي (خرائط الخادم) إلى صفقات منحنى الأرباح —
/// لا اختراع أرقام: pips غير الموجود يُتجاهل.
PastTrade pastTradeFromPerformance(Map<String, dynamic> j) => PastTrade(
      symbol: (j['symbol'] ?? 'XAUUSD').toString(),
      direction: ((j['pips'] ?? j['result_pips'] ?? 0) as num) >= 0,
      pips: ((j['pips'] ?? j['result_pips'] ?? 0) as num).toDouble(),
    );

/// مولد معرفات الرسائل المتفائلية (id فريد محلياً حتى يصل id الخادم).
class UniqueKeyGen {
  UniqueKeyGen._();
  static int _seq = 0;
  static String get next {
    _seq++;
    return 'local-${DateTime.now().millisecondsSinceEpoch}-$_seq';
  }
}

/// مرسل رسالة المحادثة (تذاكر الدعم / VIP).
enum ChatSender { user, support, analyst }

/// حالة الإرسال المتفائلي: sending → sent / failed.
enum MessageSendState { sending, sent, failed }

/// رسالة محادثة — النص الأصلي محفوظ دائماً + حالة الترجمة المركزية.
@immutable
class ChatMessageModel {
  const ChatMessageModel({
    required this.id,
    required this.text,
    required this.sender,
    required this.time,
    this.sendState = MessageSendState.sent,
    this.imageUrl,
    this.isMine = false,
    this.originalText,
    this.translationStatus,
  });

  final String id;
  final String text;
  final ChatSender sender;
  final DateTime time;
  final MessageSendState sendState;
  final String? imageUrl;
  final bool isMine;
  /// النص الأصلي كما كتبه المرسل (لا استبدال أبداً — المواصفة قسم 10).
  final String? originalText;
  /// حالة الترجمة المركزية: source/completed/queued/partial/needs_review.
  final String? translationStatus;

  bool get hasImage => imageUrl != null && imageUrl!.isNotEmpty;

  ChatMessageModel withState(MessageSendState s) => ChatMessageModel(
        id: id,
        text: text,
        sender: sender,
        time: time,
        sendState: s,
        imageUrl: imageUrl,
        isMine: isMine,
        originalText: originalText,
        translationStatus: translationStatus,
      );

  factory ChatMessageModel.fromJson(
    Map<String, dynamic> j, {
    ChatSender Function(Map<String, dynamic>)? senderOf,
  }) {
    final sender = senderOf?.call(j) ??
        ((j['sender'] == 'support' || j['sender'] == 'analyst')
            ? (j['sender'] == 'analyst'
                ? ChatSender.analyst
                : ChatSender.support)
            : ChatSender.user);
    final me = j['me'] == true || sender == ChatSender.user;
    return ChatMessageModel(
      id: (j['id'] ?? UniqueKeyGen.next).toString(),
      text: (j['text'] ?? j['message'] ?? '').toString(),
      sender: sender,
      time: DateTime.tryParse((j['created_at'] ?? j['time'] ?? '').toString()) ??
          DateTime.now(),
      sendState: MessageSendState.sent,
      imageUrl: j['image']?.toString(),
      isMine: me,
      originalText: j['text_original']?.toString(),
      translationStatus: j['translation_status']?.toString(),
    );
  }

  Map<String, dynamic> toWire() => {
        'id': id,
        'text': text,
        'message': text,
        'me': isMine,
        'sender': sender == ChatSender.user
            ? 'user'
            : (sender == ChatSender.analyst ? 'analyst' : 'support'),
        'created_at': time.toIso8601String(),
        if (imageUrl != null) 'image': imageUrl,
        if (originalText != null) 'text_original': originalText,
        if (translationStatus != null) 'translation_status': translationStatus,
      };
}

/// حالة تذكرة الدعم (عقد الخادم: open | answered | closed).
enum TicketStatus { open, answered, closed }

TicketStatus ticketStatusFrom(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'answered':
      return TicketStatus.answered;
    case 'closed':
      return TicketStatus.closed;
    default:
      return TicketStatus.open;
  }
}

@immutable
class TicketModel {
  const TicketModel({
    required this.id,
    required this.subject,
    required this.status,
    required this.createdAt,
    required this.updatedAt,
    this.lastMessage,
  });

  final String id;
  final String subject;
  final TicketStatus status;
  final DateTime createdAt;
  final DateTime updatedAt;
  final String? lastMessage;

  factory TicketModel.fromJson(Map<String, dynamic> j) => TicketModel(
        id: (j['id'] ?? '').toString(),
        subject: (j['subject'] ?? '').toString(),
        status: ticketStatusFrom(j['status']?.toString()),
        createdAt:
            DateTime.tryParse((j['created_at'] ?? '').toString()) ?? DateTime.now(),
        updatedAt:
            DateTime.tryParse((j['updated_at'] ?? '').toString()) ?? DateTime.now(),
        lastMessage: j['last_message']?.toString(),
      );
}

/// ملخص المجتمع للمستخدم الحالي (عقد /community/me).
@immutable
class CommunitySummary {
  const CommunitySummary({
    required this.publicId,
    required this.netPoints,
    required this.winRate,
    required this.streak,
    required this.trades,
  });

  final String publicId;
  final int netPoints;
  final int winRate;
  final int streak;
  final int trades;

  factory CommunitySummary.fromJson(Map<String, dynamic> j) => CommunitySummary(
        publicId: (j['public_id'] ?? '').toString(),
        netPoints: _toInt(j['net_points']),
        winRate: _toInt(j['win_rate']),
        streak: _toInt(j['streak']),
        trades: _toInt(j['trades']),
      );
}

/// متداول في قائمة الأفضل (عقد /community/top) — pips بديل صافي النقاط
/// كما تعرضه الشاشة، وinitials لأحرف الاسم.
@immutable
class CommunityTrader {
  const CommunityTrader({
    required this.rank,
    required this.id,
    required this.name,
    required this.publicId,
    required this.netPoints,
    required this.winRate,
    required this.streak,
    required this.tier,
  });

  final int rank;
  final String id;
  final String name;
  final String publicId;
  final int netPoints;
  final int winRate;
  final int streak;
  final String tier;

  /// النقاط كما تعرضها شاشة المجتمع (pips = net_points في العقد الحالي).
  int get pips => netPoints;

  /// عدد الصفقات غير متاح في عقد القائمة — يُعرض صفر صادقاً (لا اختراع).
  int get trades => 0;

  /// أحرف الاسم الأولى لرقم المستخدم.
  String get initials {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
    if (parts.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return (parts.first.substring(0, 1) + parts.last.substring(0, 1))
        .toUpperCase();
  }

  factory CommunityTrader.fromJson(Map<String, dynamic> j) => CommunityTrader(
        rank: _toInt(j['rank']),
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? j['username'] ?? '?').toString(),
        publicId: (j['public_id'] ?? '').toString(),
        netPoints: _toInt(j['net_points'] ?? j['pips']),
        winRate: _toInt(j['win_rate']),
        streak: _toInt(j['streak']),
        tier: (j['tier'] ?? 'free').toString(),
      );
}

/// أداء المستخدم (عقد /profile/performance).
@immutable
class PerformanceStats {
  const PerformanceStats({
    required this.netPoints,
    required this.winRate,
    required this.streak,
    required this.trades,
    required this.lastTrades,
  });

  final int netPoints;
  final int winRate;
  final int streak;
  final int trades;
  /// آخر الصفقات كـPastTrade — الخادم الحالي لا يرسل pips لكل صفقة
  /// (يرسل النتيجة فقط) → صفر صادق حتى تتوفر تغذية الأداء الكاملة (توثيق القيود).
  final List<PastTrade> lastTrades;

  factory PerformanceStats.fromJson(Map<String, dynamic> j) => PerformanceStats(
        netPoints: _toInt(j['net_points']),
        winRate: _toInt(j['win_rate']),
        streak: _toInt(j['streak']),
        trades: _toInt(j['trades']),
        lastTrades: (j['last_trades'] as List? ?? [])
            .whereType<Map>()
            .map((e) => pastTradeFromPerformance(Map<String, dynamic>.from(e)))
            .toList(),
      );
}

/// بانر الرئيسية (عقد /banners — استهداف لغوي من الخادم عبر ?lang=).
@immutable
class BannerModel {
  const BannerModel({
    required this.id,
    required this.title,
    this.subtitle = '',
    this.imageUrl,
    this.ctaLabel,
    this.ctaRoute,
    this.order = 0,
  });

  final String id;
  final String title;
  final String subtitle;
  final String? imageUrl;
  final String? ctaLabel;
  final String? ctaRoute;
  final int order;

  bool get hasCta => (ctaLabel ?? '').isNotEmpty;

  factory BannerModel.fromJson(Map<String, dynamic> j) => BannerModel(
        id: (j['id'] ?? '').toString(),
        title: (j['title'] ?? '').toString(),
        subtitle: (j['subtitle'] ?? '').toString(),
        imageUrl: (j['image_url'] ?? j['image'])?.toString(),
        ctaLabel: j['cta_label']?.toString(),
        ctaRoute: j['cta_route']?.toString(),
        order: _toInt(j['order']),
      );
}

/// جلسة السوق (عقد /market/session).
@immutable
class MarketSessionModel {
  const MarketSessionModel({
    required this.session,
    required this.phase,
    required this.active,
    this.detail,
  });

  final String session;
  final String phase;
  final bool active;
  final String? detail;

  /// اسم الجلسة كما تعرضه الشاشة (XAU/USD).
  String get name => session;
  bool get isActive => active;

  factory MarketSessionModel.fromJson(Map<String, dynamic> j) =>
      MarketSessionModel(
        session: (j['session'] ?? 'XAU/USD').toString(),
        phase: (j['phase'] ?? '').toString(),
        active: j['active'] == true || j['is_open'] == true,
        detail: j['detail']?.toString(),
      );
}

/// الخبر القادم (عقد /news/upcoming) — قد يرد فارغاً.
@immutable
class NewsModel {
  const NewsModel({
    required this.title,
    this.time,
    this.impact,
  });

  final String title;
  final String? time;
  final String? impact;

  /// موعد النشر كـDateTime (عد تنازلي في الشاشة).
  DateTime? get publishedAt => DateTime.tryParse(time ?? '');

  factory NewsModel.fromJson(Map<String, dynamic> j) => NewsModel(
        title: (j['title'] ?? j['event'] ?? '').toString(),
        time: (j['time'] ?? j['published_at'])?.toString(),
        impact: j['impact']?.toString(),
      );
}

/// أرقام المنصة (عقد /stats/platform).
@immutable
class PlatformStatsModel {
  const PlatformStatsModel({
    required this.users,
    required this.totalProfits,
    required this.avgVipProfit,
  });

  final int users;
  final int totalProfits;
  final int avgVipProfit;

  /// أسماء الشاشة (home_screen) لنفس القيم الثلاث.
  int get usersCount => users;
  int get totalUserProfits => totalProfits;
  int get avgVipProfitPercent => avgVipProfit;

  factory PlatformStatsModel.fromJson(Map<String, dynamic> j) =>
      PlatformStatsModel(
        users: _toInt(j['users'] ?? j['users_count']),
        totalProfits: _toInt(j['total_profits']),
        avgVipProfit: _toInt(j['avg_vip_profit']),
      );
}

int _toInt(dynamic v) => v is int ? v : int.tryParse('${v ?? ''}') ?? 0;
