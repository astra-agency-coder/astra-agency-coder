/// نماذج تطبيق المحلل — العقود من المتحكمات والشاشات (controllers.dart /
/// create_sheets.dart / analyst_workspace.dart) وعقد Backend المركزي
/// (gateway/analyst.js). التوطين: نص القناة بلغة الطالب مع الأصل محفوظاً.
library;

export 'signal_guard.dart' show SignalAction, SignalActionGuard, SignalValidator;

/// اتجاه الصفقة — قيمة تداولية محمية.
enum TradeDirection { buy, sell }

TradeDirection directionFromServer(String? raw) =>
    (raw ?? '').toUpperCase() == 'SELL' ? TradeDirection.sell : TradeDirection.buy;

/// حالات التوصية على جانب المحلل.
enum RecommendationStatus {
  active,
  tp1Hit,
  tp2Hit,
  tp3Completed,
  slHit,
  closedManual,
  beSecured,
  beHit;

  static RecommendationStatus from(String? raw) {
    switch ((raw ?? '').toLowerCase()) {
      case 'tp1':
      case 'tp1_hit':
        return RecommendationStatus.tp1Hit;
      case 'tp2':
      case 'tp2_hit':
        return RecommendationStatus.tp2Hit;
      case 'tp3':
      case 'completed':
        return RecommendationStatus.tp3Completed;
      case 'sl':
      case 'sl_hit':
        return RecommendationStatus.slHit;
      case 'closed':
      case 'closed_manual':
        return RecommendationStatus.closedManual;
      case 'be_secured':
        return RecommendationStatus.beSecured;
      case 'be_hit':
      case 'safe_exit':
        return RecommendationStatus.beHit;
      default:
        return RecommendationStatus.active;
    }
  }
}

/// مقاطع الجمهور المستهدف — enum أصلي (free/pro/vipGold) من عقد الشاشات؛
/// الخادم يستقبل نصوص all|pro|vip عبر wireId.
enum AudienceSegment {
  free,
  pro,
  vipGold;

  String get wireId => switch (this) {
        AudienceSegment.free => 'all',
        AudienceSegment.pro => 'pro',
        AudienceSegment.vipGold => 'vip',
      };
}

/// خريطة حالات الخادم → النطاق (عقد الاختبارات).
RecommendationStatus statusFromServer(String? raw) => RecommendationStatus.from(raw);

/// خريطة نص الخادم → مقطع (all→free، vip→vipGold — عقد الخادم).
AudienceSegment audienceFromServer(String? raw) {
  final t = (raw ?? '').toUpperCase().replaceAll('_', ' ').trim();
  if (t == 'PRO') return AudienceSegment.pro;
  if (t == 'VIP' || t == 'VIP GOLD' || t == 'GOLD') return AudienceSegment.vipGold;
  return AudienceSegment.free;
}

/// أدوار الحسابات على جانب المحلل.
enum AccountRole { analyst, owner, staff, trader, user }

/// خريطة الأدوار — analyst يبقى analyst؛ owner/صلاحيات كاملة.
AccountRole roleFromServer(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'analyst':
      return AccountRole.analyst;
    case 'owner':
      return AccountRole.owner;
    case 'staff':
      return AccountRole.staff;
    default:
      return AccountRole.trader; // المستخدم المرجعي: trader (domain_test)
  }
}

/// حساب المحلل (عقد /analyst/me).
class AnalystUserModel {
  const AnalystUserModel({
    required this.id,
    required this.name,
    required this.username,
    required this.role,
    this.email,
    this.language,
    this.canBoostCounters = true,
  });

  final String id;
  final String name;
  final String username;
  final AccountRole role;
  final String? email;
  final String? language;
  /// صلاحية تعزيز العدادات (الخادم يملك القرار النهائي دائماً).
  final bool canBoostCounters;

  bool get isAnalyst =>
      role == AccountRole.analyst || role == AccountRole.owner;

  /// اسم القناة المعروض في بطاقة القناة (اسم المحلل).
  String get channelName => name;

  /// سطر الوصف تحت اسم القناة.
  String get channelSubtitle => 'Gold Analyst · AYZR';

  factory AnalystUserModel.fromJson(Map<String, dynamic> j) {
    final u = (j['user'] as Map?)?.cast<String, dynamic>() ?? j;
    return AnalystUserModel(
      id: (u['id'] ?? '').toString(),
      name: (u['name'] ?? u['displayName'] ?? '').toString(),
      username: (u['username'] ?? '').toString(),
      role: roleFromServer(u['role']?.toString()),
      email: u['email']?.toString(),
      language: u['language']?.toString(),
      canBoostCounters: u['can_boost_counters'] != false,
    );
  }
}

/// توصية كما يراها المحلل (نفس الأرقام المنظمة من الخادم حرفياً).
class AnalystRecommendation {
  const AnalystRecommendation({
    required this.id,
    required this.symbol,
    required this.direction,
    required this.status,
    required this.createdAt,
    this.watermark = '',
    this.likes = 0,
    this.registrations = 0,
    this.audiences = const [],
    this.entry,
    this.tp1,
    this.tp2,
    this.tp3,
    double? sl,
    double? stopLoss,
    this.securedAt,
    this.lastHitPips,
    this.note,
    this.editedAt,
    this.timeline = const [],
  })  : sl = sl ?? stopLoss;

  final String id;
  final String symbol;
  final TradeDirection direction;
  final RecommendationStatus status;
  final DateTime createdAt;
  final String watermark;
  final int likes;
  final int registrations;
  final List<AudienceSegment> audiences;
  final double? entry;
  final double? tp1;
  final double? tp2;
  final double? tp3;
  final double? sl;
  /// سعر التأمين (سعر لا طابع زمني).
  final double? securedAt;
  /// نقاط آخر هدف محقق (يظهر على البطاقة والصف المستهدف).
  final int? lastHitPips;
  final String? note;
  final String? editedAt;
  final List<Map<String, dynamic>> timeline;

  /// عدد الأهداف المحققة — يقود مكون التقدم.
  int get targetsHit {
    switch (status) {
      case RecommendationStatus.tp3Completed:
        return 3;
      case RecommendationStatus.tp2Hit:
        return 2;
      case RecommendationStatus.tp1Hit:
        return 1;
      default:
        return 0;
    }
  }

  /// الحالات النهائية (البطاقة تعرض live = !isTerminal && != beSecured).
  bool get isTerminal =>
      status == RecommendationStatus.tp3Completed ||
      status == RecommendationStatus.slHit ||
      status == RecommendationStatus.closedManual ||
      status == RecommendationStatus.beHit;

  /// اسم بديل من عقد المتحكمات.
  double? get stopLoss => sl;

  AnalystRecommendation copyWith({
    RecommendationStatus? status,
    int? likes,
    int? registrations,
    double? entry,
    double? tp1,
    double? tp2,
    double? tp3,
    double? sl,
    double? securedAt,
    String? note,
  }) =>
      AnalystRecommendation(
        id: id,
        symbol: symbol,
        direction: direction,
        status: status ?? this.status,
        createdAt: createdAt,
        watermark: watermark,
        likes: likes ?? this.likes,
        registrations: registrations ?? this.registrations,
        audiences: audiences,
        entry: entry ?? this.entry,
        tp1: tp1 ?? this.tp1,
        tp2: tp2 ?? this.tp2,
        tp3: tp3 ?? this.tp3,
        sl: sl ?? this.sl,
        securedAt: securedAt ?? this.securedAt,
        note: note ?? this.note,
        editedAt: editedAt,
        timeline: timeline,
      );

  static double? _d(dynamic v) =>
      v == null ? null : (v is num ? v.toDouble() : double.tryParse('$v'));

  static int _i(dynamic v) => v is int ? v : int.tryParse('${v ?? ''}') ?? 0;

  factory AnalystRecommendation.fromJson(Map<String, dynamic> j) =>
      AnalystRecommendation(
        id: (j['id'] ?? '').toString(),
        symbol: (j['symbol'] ?? 'XAUUSD').toString(),
        direction: directionFromServer(j['direction']?.toString()),
        status: RecommendationStatus.from(j['status']?.toString()),
        createdAt:
            DateTime.tryParse((j['created_at'] ?? '').toString()) ?? DateTime.now(),
        watermark: (j['watermark'] ?? '').toString(),
        likes: _i(j['likes']),
        registrations: _i(j['registrations']),
        audiences: (j['audiences_raw'] as List? ?? j['audiences'] as List? ?? [])
            .map((e) => audienceFromServer(e?.toString()))
            .toList(),
        entry: _d(j['entry']),
        tp1: _d(j['tp1']),
        tp2: _d(j['tp2']),
        tp3: _d(j['tp3']),
        sl: _d(j['sl']),
        securedAt: _d(j['secured_at']),
        lastHitPips: j['last_hit_pips'] == null ? null : _i(j['last_hit_pips']),
        note: j['note']?.toString(),
        editedAt: j['edited_at']?.toString(),
        timeline: (j['timeline'] as List? ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList(),
      );
}

/// عنصر القناة: رسالة نصية أو توصية (عقد /analyst/channel).
class ChannelItem {
  const ChannelItem({
    required this.id,
    required this.isRecommendation,
    required this.createdAt,
    this.text,
    this.textOriginal,
    this.translationStatus,
    this.analystName,
    this.audiences = const [],
    this.recommendation,
  });

  final String id;
  final bool isRecommendation;
  final DateTime createdAt;
  /// نص الرسالة بلغة الطالب (خدمة التوطين المركزية).
  final String? text;
  /// النص الأصلي كما كتبه المحلل — محفوظ دائماً.
  final String? textOriginal;
  final String? translationStatus;
  final String? analystName;
  final List<AudienceSegment> audiences;
  final AnalystRecommendation? recommendation;

  /// رسالة نصية (لا توصية) — يقود العرض في خلاصة القناة.
  bool get isMessage => !isRecommendation;

  factory ChannelItem.recommendation(AnalystRecommendation rec) =>
      ChannelItem(
        id: rec.id,
        isRecommendation: true,
        createdAt: rec.createdAt,
        audiences: rec.audiences,
        recommendation: rec,
      );

  factory ChannelItem.fromJson(Map<String, dynamic> j) {
    final kind = (j['kind'] ?? '').toString();
    final isRec = kind == 'recommendation' || j['entry'] != null;
    assert(true);
    final segs = (j['audiences'] as List? ?? [])
        .map((e) => audienceFromServer(e?.toString()))
        .toList();
    return ChannelItem(
      id: (j['id'] ?? '').toString(),
      isRecommendation: isRec,
      createdAt:
          DateTime.tryParse((j['created_at'] ?? '').toString()) ?? DateTime.now(),
      text: j['text']?.toString(),
      textOriginal: (j['text_original'] ?? j['text'])?.toString(),
      translationStatus: j['translation_status']?.toString(),
      analystName: j['analyst_name']?.toString(),
      audiences: segs,
      recommendation:
          isRec ? AnalystRecommendation.fromJson(Map<String, dynamic>.from(j)) : null,
    );
  }
}

/// محادثة VIP (عقد /analyst/vip/conversations).
class ConversationModel {
  const ConversationModel({
    required this.id,
    required this.subscriberName,
    required this.unreadCount,
    this.lastMessage,
    this.lastMessageTime,
    this.avatarUrl,
  });

  final String id;
  final String subscriberName;
  final int unreadCount;
  final String? lastMessage;
  final DateTime? lastMessageTime;
  final String? avatarUrl;

  /// أحرف الاسم الأولى لدائرة المشترك.
  String get initials {
    final parts = subscriberName.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
    if (parts.isEmpty) return '?';
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return (parts.first.substring(0, 1) + parts.last.substring(0, 1)).toUpperCase();
  }

  factory ConversationModel.fromJson(Map<String, dynamic> j) =>
      ConversationModel(
        id: (j['id'] ?? j['conversation_id'] ?? '').toString(),
        subscriberName: (j['user_name'] ?? j['name'] ?? j['subscriber_name'] ?? 'مشترك')
            .toString(),
        unreadCount: j['unread'] is int
            ? j['unread'] as int
            : int.tryParse('${j['unread'] ?? 0}') ?? 0,
        lastMessage: j['last_message']?.toString(),
        lastMessageTime: DateTime.tryParse((j['last_at'] ?? '').toString()),
        avatarUrl: j['avatar_url']?.toString(),
      );
}

/// رسائل المحادثة — رسائل المشترك تحمل النص الأصلي + الترجمة العربية المساعدة
/// (originalText/translationAr حسب عقد الخادم قسم 10).
enum ChatSender { analyst, user }

enum MessageSendState { sending, sent, failed }

class ChatMessageModel {
  const ChatMessageModel({
    required this.id,
    required this.text,
    required this.sender,
    required this.time,
    this.sendState = MessageSendState.sent,
    this.originalText,
    this.translationAr,
    this.translationStatus,
  });

  final String id;
  final String text;
  final ChatSender sender;
  final DateTime time;
  final MessageSendState sendState;
  /// للرسائل الواردة من المشترك: النص الأصلي كما كتبه (لا استبدال).
  final String? originalText;
  /// الترجمة العربية المساعدة للمحلل (من خدمة التوطين).
  final String? translationAr;
  final String? translationStatus;

  ChatMessageModel withState(MessageSendState s) => ChatMessageModel(
        id: id,
        text: text,
        sender: sender,
        time: time,
        sendState: s,
        originalText: originalText,
        translationAr: translationAr,
        translationStatus: translationStatus,
      );

  factory ChatMessageModel.fromJson(Map<String, dynamic> j) => ChatMessageModel(
        id: (j['id'] ?? LocalId.next).toString(),
        text: (j['text'] ?? j['message'] ?? '').toString(),
        sender: j['sender'] == 'analyst' || j['me'] == true
            ? ChatSender.analyst
            : ChatSender.user,
        time: DateTime.tryParse((j['created_at'] ?? '').toString()) ??
            DateTime.now(),
        originalText: (j['text_original'] ?? j['text'])?.toString(),
        translationAr: (j['translation_ar'] ?? j['translationAr'])?.toString(),
        translationStatus: j['translation_ar_status']?.toString() ??
            j['translation_status']?.toString(),
      );
}

/// معرفات محلية للرسائل المتفائلية.
class LocalId {
  LocalId._();
  static int _seq = 0;
  static String get next {
    _seq++;
    return 'local-${DateTime.now().millisecondsSinceEpoch}-$_seq';
  }
}

/// تسمية المستوى (استخدام موحد) — من عقد المشترك.
String tierLabelFrom(String tier) => switch (tier.toUpperCase()) {
      'VIP' => 'VIP',
      'PRO' => 'PRO',
      'PLUS' => 'PLUS',
      _ => 'FREE',
    };
