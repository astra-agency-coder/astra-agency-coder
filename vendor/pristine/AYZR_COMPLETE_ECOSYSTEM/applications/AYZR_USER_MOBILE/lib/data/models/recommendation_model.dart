/// نماذج التوصيات — العقد المرجعي من اختبارات النطاق (test/domain_test.dart)
/// وعقد recView في Backend المركزي. الأرقام المنظمة تمر كما هي؛ النص الحر
/// (note) بلغة المستخدم مع الأصل محفوظاً (noteOriginal) وحالة الترجمة.
library;

import 'user_model.dart';

/// اتجاه الصفقة — قيمة تداولية محمية لا تُعدل أبداً.
enum TradeDirection { buy, sell }

TradeDirection directionFromServer(String? raw) =>
    (raw ?? '').toUpperCase() == 'SELL' ? TradeDirection.sell : TradeDirection.buy;

/// حالات التوصية المتوافقة مع تطبيق المستخدم (عقد الخادم).
enum RecommendationStatus {
  active,
  tp1Hit,
  tp2Hit,
  tp3Completed,
  slHit,
  closedManual,
  beSecured,
  beHit;

  @Deprecated('استخدم statusFromServer — تغطي الصيغ المتعددة من الخادم')
  static RecommendationStatus from(String? raw) => statusFromServer(raw);
}

/// خريطة حالات الخادم إلى النطاق — تغطي الصيغ القديمة والجديدة (domain_test).
RecommendationStatus statusFromServer(String? raw) {
  switch ((raw ?? '').toLowerCase()) {
    case 'tp1':
    case 'tp1_hit':
      return RecommendationStatus.tp1Hit;
    case 'tp2':
    case 'tp2_hit':
      return RecommendationStatus.tp2Hit;
    case 'tp3':
    case 'tp3_hit':
    case 'completed':
      return RecommendationStatus.tp3Completed;
    case 'sl':
    case 'sl_hit':
      return RecommendationStatus.slHit;
    case 'closed':
    case 'closed_manual':
      return RecommendationStatus.closedManual;
    case 'be_secured':
    case 'be_secured_hit':
      return RecommendationStatus.beSecured;
    case 'be_hit':
    case 'safe_exit':
      return RecommendationStatus.beHit;
    default:
      return RecommendationStatus.active; // مجهول → نشط (لا انهيار أبداً)
  }
}

/// حدث في الشريط الزمني — التسمية بلغة المستخدم (labelLocalized من خدمة
/// التوطين المركزية) مع الأصل والخريطة الثلاثية محفوظة (تصحيح F6).
class TimelineEntry {
  const TimelineEntry({
    required this.kind,
    required this.time,
    this.label,
    this.labelLocalized,
    this.labelOriginal,
    this.labelsI18n,
    this.detail,
  });

  final String kind;
  final DateTime time;
  final String? label;
  final String? labelLocalized;
  final String? labelOriginal;
  final Map<String, String>? labelsI18n;
  final String? detail;

  String displayLabel() => labelLocalized ?? label ?? labelOriginal ?? kind;

  factory TimelineEntry.fromJson(Map<String, dynamic> j) {
    final i18n = j['labels_i18n'];
    return TimelineEntry(
      kind: (j['kind'] ?? '').toString(),
      time: DateTime.tryParse((j['time'] ?? '').toString()) ?? DateTime.now(),
      label: j['label']?.toString(),
      labelLocalized: (j['label_localized'] ?? j['label'])?.toString(),
      labelOriginal: j['label_original']?.toString() ?? j['label']?.toString(),
      labelsI18n: i18n is Map
          ? i18n.map((k, v) => MapEntry(k.toString(), v.toString()))
          : null,
      detail: j['detail']?.toString(),
    );
  }
}

/// اسم بديل من عقد شاشة التفاصيل — نفس النوع.
typedef TimelineEvent = TimelineEntry;

class RecommendationModel {
  const RecommendationModel({
    required this.id,
    this.symbol = 'XAUUSD',
    required this.direction,
    required this.status,
    required this.createdAt,
    this.watermark = '',
    this.likes = 0,
    this.registrations = 0,
    this.liked = false,
    this.registered = false,
    this.entry,
    this.tp1,
    this.tp2,
    this.tp3,
    double? sl,
    double? stopLoss,
    this.securedAt,
    this.resultPips,
    this.audience,
    this.analystName,
    this.note,
    this.noteOriginal,
    this.noteTranslationStatus,
    this.timeline = const [],
    this.isLocked = false,
    bool linked = false,
    bool? isLinkedCopy,
  })  : sl = sl ?? stopLoss,
        _linked = isLinkedCopy ?? linked;

  final String id;
  /// الرمز — XAUUSD افتراضياً (domain_test: fromJson بدون symbol).
  final String symbol;
  /// اتجاه الصفقة — محمي من أي تعديل (المواصفة قسم 4).
  final TradeDirection direction;
  final RecommendationStatus status;
  final DateTime createdAt;
  final String watermark;
  final int likes;
  final int registrations;
  final bool liked;
  final bool registered;
  final double? entry;
  final double? tp1;
  final double? tp2;
  final double? tp3;
  /// وقف الخسارة — قيمة تداولية محمية (العقد الأصلي: sl).
  final double? sl;
  /// سعر التأمين (سعر لا طابع زمني — العقد الأصلي وخادم AYZR).
  final double? securedAt;
  final int? resultPips;
  /// الجمهور المستهدف كـمستوى اشتراك — null للجميع (بلا شارة).
  final SubscriptionTier? audience;
  final String? analystName;
  /// ملاحظة المحلل بلغة المستخدم (من خدمة التوطين المركزية).
  final String? note;
  /// النص الأصلي كما كتبه المحلل — محفوظ دائماً.
  final String? noteOriginal;
  final String? noteTranslationStatus;
  final List<TimelineEntry> timeline;
  final bool isLocked;
  final bool _linked;

  /// نسخة «مرتبطة بتوصية #X» عند تعديل محتوى توصية معروضة (اسم عقد
  /// linked_edit_test: linked — اسم المتحكمات: isLinkedCopy).
  bool get isLinkedCopy => _linked;

  /// اسم بديل من عقد المتحكمات (signals_controller).
  double? get stopLoss => sl;

  bool get isBuy => direction == TradeDirection.buy;

  /// عدد الأهداف المحققة — يقود مكون التقدم (domain_test).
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

  /// الحالات الجارية فقط (domain_test): نشطة أو هدف أو مؤمنة.
  bool get isActive =>
      status == RecommendationStatus.active ||
      status == RecommendationStatus.tp1Hit ||
      status == RecommendationStatus.tp2Hit ||
      status == RecommendationStatus.beSecured;

  RecommendationModel copyWith({
    int? likes,
    bool? liked,
    int? registrations,
    bool? registered,
    bool? isLinkedCopy,
    bool? linked,
    RecommendationStatus? status,
    double? entry,
    double? tp1,
    double? tp2,
    double? tp3,
    double? sl,
    double? stopLoss,
    String? symbol,
    TradeDirection? direction,
    String? note,
    SubscriptionTier? audience,
    List<TimelineEntry>? timeline,
    String? noteTranslationStatus,
    String? noteOriginal,
    String? watermark,
  }) =>
      RecommendationModel(
        id: id,
        symbol: symbol ?? this.symbol,
        direction: direction ?? this.direction,
        status: status ?? this.status,
        createdAt: createdAt,
        watermark: watermark ?? this.watermark,
        likes: likes ?? this.likes,
        registrations: registrations ?? this.registrations,
        liked: liked ?? this.liked,
        registered: registered ?? this.registered,
        entry: entry ?? this.entry,
        tp1: tp1 ?? this.tp1,
        tp2: tp2 ?? this.tp2,
        tp3: tp3 ?? this.tp3,
        sl: sl ?? stopLoss ?? this.sl,
        securedAt: securedAt,
        resultPips: resultPips,
        audience: audience ?? this.audience,
        analystName: analystName,
        note: note ?? this.note,
        noteOriginal: noteOriginal ?? this.noteOriginal,
        noteTranslationStatus: noteTranslationStatus ?? this.noteTranslationStatus,
        timeline: timeline ?? this.timeline,
        isLocked: isLocked,
        linked: isLinkedCopy ?? linked ?? _linked,
      );

  static double? _d(dynamic v) =>
      v == null ? null : (v is num ? v.toDouble() : double.tryParse('$v'));

  static int _i(dynamic v) =>
      v is int ? v : int.tryParse('${v ?? ''}') ?? 0;

  factory RecommendationModel.fromJson(Map<String, dynamic> j) =>
      RecommendationModel(
        id: (j['id'] ?? '').toString(),
        symbol: (j['symbol'] ?? 'XAUUSD').toString(),
        direction: directionFromServer(j['direction']?.toString()),
        status: statusFromServer(j['status']?.toString()),
        createdAt:
            DateTime.tryParse((j['created_at'] ?? '').toString()) ?? DateTime.now(),
        watermark: (j['watermark'] ?? '').toString(),
        likes: _i(j['likes']),
        registrations: _i(j['registrations']),
        liked: j['liked'] == true,
        registered: j['registered'] == true,
        entry: _d(j['entry']),
        tp1: _d(j['tp1']),
        tp2: _d(j['tp2']),
        tp3: _d(j['tp3']),
        sl: _d(j['sl']),
        // سعر التأمين من الخادم (رقم) — إن وصل نص ISO تاريخي يُتجاهل صادقاً
        securedAt: _d(j['secured_at']),
        resultPips: j['result_pips'] == null ? null : _i(j['result_pips']),
        // audience: 'all'/null → بلا شارة؛ غير ذلك مستوى اشتراك
        audience: (j['audience'] == null ||
                (j['audience'] ?? '').toString() == 'all' ||
                (j['audience'] ?? '').toString().isEmpty)
            ? null
            : tierFromServer(j['audience']?.toString()),
        analystName: j['analyst_name']?.toString(),
        note: j['note']?.toString(),
        noteOriginal: j['note_original']?.toString(),
        noteTranslationStatus: j['note_translation_status']?.toString(),
        timeline: (j['timeline'] as List? ?? [])
            .whereType<Map>()
            .map((e) => TimelineEntry.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        isLocked: j['is_locked'] == true,
        linked: j['is_linked_copy'] == true,
      );
}
