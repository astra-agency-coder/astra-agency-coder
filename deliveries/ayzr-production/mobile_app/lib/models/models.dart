/// AYZR domain models — parsed from the NestJS API responses.

class AyzrUser {
  AyzrUser({
    required this.id,
    required this.fullName,
    required this.email,
    required this.role,
    required this.tier,
    this.tierExpiresAt,
    this.preferredLang = 'ar',
    this.themeMode = 'dark',
  });

  final String id;
  final String fullName;
  final String email;
  final String role;
  final String tier; // FREE | PRO | VIP_GOLD
  final DateTime? tierExpiresAt;
  final String preferredLang;
  final String themeMode;

  bool get isVip => tier == 'VIP_GOLD';
  bool get isPro => tier == 'PRO' || tier == 'VIP_GOLD';

  factory AyzrUser.fromMap(Map<String, dynamic> m) => AyzrUser(
        id: m['id'] as String,
        fullName: (m['fullName'] ?? '') as String,
        email: (m['email'] ?? '') as String,
        role: (m['role'] ?? 'USER') as String,
        tier: (m['tier'] ?? 'FREE') as String,
        tierExpiresAt: m['tierExpiresAt'] == null
            ? null
            : DateTime.tryParse(m['tierExpiresAt'] as String),
        preferredLang: (m['preferredLang'] ?? 'ar') as String,
        themeMode: (m['themeMode'] ?? 'dark') as String,
      );
}

class NotificationPrefs {
  NotificationPrefs({
    this.notifyNewSignals = true,
    this.notifyTpHits = true,
    this.notifyBreakEven = true,
    this.notifyDailyReports = true,
    this.notifyAnalystBroadcasts = true,
  });

  bool notifyNewSignals;
  bool notifyTpHits;
  bool notifyBreakEven;
  bool notifyDailyReports;
  bool notifyAnalystBroadcasts;

  factory NotificationPrefs.fromMap(Map<String, dynamic>? m) => NotificationPrefs(
        notifyNewSignals: m?['notifyNewSignals'] as bool? ?? true,
        notifyTpHits: m?['notifyTpHits'] as bool? ?? true,
        notifyBreakEven: m?['notifyBreakEven'] as bool? ?? true,
        notifyDailyReports: m?['notifyDailyReports'] as bool? ?? true,
        notifyAnalystBroadcasts: m?['notifyAnalystBroadcasts'] as bool? ?? true,
      );

  Map<String, dynamic> toMap() => {
        'notifyNewSignals': notifyNewSignals,
        'notifyTpHits': notifyTpHits,
        'notifyBreakEven': notifyBreakEven,
        'notifyDailyReports': notifyDailyReports,
        'notifyAnalystBroadcasts': notifyAnalystBroadcasts,
      };
}

class Signal {
  Signal({
    required this.id,
    required this.symbol,
    required this.direction,
    required this.status,
    required this.entryPrice,
    required this.tp1Price,
    required this.tp2Price,
    required this.tp3Price,
    required this.slPrice,
    required this.breakEvenPrice,
    required this.pipsResult,
    required this.minTier,
    required this.publishedAt,
    required this.likes,
    required this.registrations,
    this.likedByMe = false,
    this.registeredByMe = false,
    this.watermark = '',
    this.analystNoteAr,
    this.analystNoteEn,
    this.timeline = const [],
    this.myLotSize,
    this.myRealizedPips,
  });

  final String id;
  final String symbol;
  final String direction; // BUY | SELL
  final String status;
  final double entryPrice;
  final double tp1Price;
  final double? tp2Price;
  final double? tp3Price;
  final double slPrice;
  final double? breakEvenPrice;
  final int pipsResult;
  final String minTier;
  final DateTime publishedAt;
  final int likes;
  final int registrations;
  final bool likedByMe;
  final bool registeredByMe;
  final String watermark;
  final String? analystNoteAr;
  final String? analystNoteEn;
  final List<SignalUpdate> timeline;
  final double? myLotSize;
  final int? myRealizedPips;

  bool get isBuy => direction == 'BUY';

  bool get isClosed =>
      status == 'SL_HIT' || status == 'CLOSED_MANUAL' || status == 'TP3_HIT' || status == 'BE_HIT';

  /// Per-level state for the approved UI badges (REACHED / ACTIVE / TARGET).
  String levelStateFor(double? level, int levelIndex) {
    if (level == null) return 'target';
    final hit = switch (levelIndex) {
      1 => status != 'ACTIVE',
      2 => status == 'TP2_HIT' || status == 'TP3_HIT' || status == 'BREAK_EVEN_SECURED' || status == 'SL_HIT' || status == 'CLOSED_MANUAL',
      3 => status == 'TP3_HIT',
      _ => false,
    };
    if (hit) return 'hit';
    final activeFirst = levelIndex == 1 && status == 'ACTIVE';
    final activeSecond = levelIndex == 2 && (status == 'TP1_HIT' || status == 'BREAK_EVEN_SECURED');
    final activeThird = levelIndex == 3 && (status == 'TP2_HIT' || status == 'TP1_HIT');
    return (activeFirst || activeSecond || activeThird) ? 'active' : 'target';
  }

  factory Signal.fromMap(Map<String, dynamic> m) => Signal(
        id: m['id'] as String,
        symbol: (m['symbol'] ?? 'XAUUSD') as String,
        direction: (m['direction'] ?? 'BUY') as String,
        status: (m['status'] ?? 'ACTIVE') as String,
        entryPrice: _d(m['entryPrice']),
        tp1Price: _d(m['tp1Price']),
        tp2Price: m['tp2Price'] == null ? null : _d(m['tp2Price']),
        tp3Price: m['tp3Price'] == null ? null : _d(m['tp3Price']),
        slPrice: _d(m['slPrice']),
        breakEvenPrice: m['breakEvenPrice'] == null ? null : _d(m['breakEvenPrice']),
        pipsResult: (m['pipsResult'] ?? 0) as int,
        minTier: (m['minTier'] ?? 'VIP_GOLD') as String,
        publishedAt: DateTime.tryParse(m['publishedAt'] as String? ?? '') ?? DateTime.now(),
        likes: (m['likes'] ?? 0) as int,
        registrations: (m['registrations'] ?? 0) as int,
        likedByMe: (m['likedByMe'] ?? false) as bool,
        registeredByMe: (m['registeredByMe'] ?? false) as bool,
        watermark: (m['watermark'] ?? '') as String,
        analystNoteAr: m['analystNoteAr'] as String?,
        analystNoteEn: m['analystNoteEn'] as String?,
        timeline: m['timeline'] is List
            ? (m['timeline'] as List)
                .map((e) => SignalUpdate.fromMap(Map<String, dynamic>.from(e as Map)))
                .toList()
            : const [],
        myLotSize: m['myRegistration'] == null
            ? null
            : ((m['myRegistration'] as Map)['lotSize'] as num?)?.toDouble(),
        myRealizedPips: m['myRegistration'] == null
            ? null
            : (m['myRegistration'] as Map)['realizedPips'] as int?,
      );

  static double _d(dynamic v) => (v as num?)?.toDouble() ?? 0;
}

class SignalUpdate {
  SignalUpdate({
    required this.id,
    required this.eventType,
    required this.messageAr,
    required this.messageEn,
    required this.createdAt,
  });

  final String id;
  final String eventType;
  final String messageAr;
  final String messageEn;
  final DateTime createdAt;

  factory SignalUpdate.fromMap(Map<String, dynamic> m) => SignalUpdate(
        id: (m['id'] ?? '') as String,
        eventType: (m['eventType'] ?? '') as String,
        messageAr: (m['messageAr'] ?? '') as String,
        messageEn: (m['messageEn'] ?? '') as String,
        createdAt: DateTime.tryParse(m['createdAt'] as String? ?? '') ?? DateTime.now(),
      );
}

class Broadcast {
  Broadcast({
    required this.id,
    required this.titleAr,
    required this.titleEn,
    required this.bodyAr,
    required this.bodyEn,
    required this.category,
    required this.analystName,
    required this.createdAt,
    required this.fires,
    required this.likes,
    this.myReaction,
  });

  final String id;
  final String titleAr;
  final String titleEn;
  final String bodyAr;
  final String bodyEn;
  final String category;
  final String analystName;
  final DateTime createdAt;
  final int fires;
  final int likes;
  final String? myReaction; // fire | like | null

  factory Broadcast.fromMap(Map<String, dynamic> m) => Broadcast(
        id: m['id'] as String,
        titleAr: (m['titleAr'] ?? '') as String,
        titleEn: (m['titleEn'] ?? '') as String,
        bodyAr: (m['bodyAr'] ?? '') as String,
        bodyEn: (m['bodyEn'] ?? '') as String,
        category: (m['category'] ?? 'announcement') as String,
        analystName: (m['analystName'] ?? '') as String,
        createdAt: DateTime.tryParse(m['createdAt'] as String? ?? '') ?? DateTime.now(),
        fires: (m['fires'] ?? 0) as int,
        likes: (m['likes'] ?? 0) as int,
        myReaction: m['myReaction'] as String?,
      );
}

class PromoBanner {
  PromoBanner({
    required this.id,
    required this.titleAr,
    required this.titleEn,
    this.subtitleAr,
    this.subtitleEn,
    this.ctaTextAr,
    this.ctaTextEn,
    this.actionUrl,
  });

  final String id;
  final String titleAr;
  final String titleEn;
  final String? subtitleAr;
  final String? subtitleEn;
  final String? ctaTextAr;
  final String? ctaTextEn;
  final String? actionUrl;

  factory PromoBanner.fromMap(Map<String, dynamic> m) => PromoBanner(
        id: m['id'] as String,
        titleAr: (m['titleAr'] ?? '') as String,
        titleEn: (m['titleEn'] ?? '') as String,
        subtitleAr: m['subtitleAr'] as String?,
        subtitleEn: m['subtitleEn'] as String?,
        ctaTextAr: m['ctaTextAr'] as String?,
        ctaTextEn: m['ctaTextEn'] as String?,
        actionUrl: m['actionUrl'] as String?,
      );
}

class DailyReport {
  DailyReport({
    required this.id,
    required this.reportDate,
    required this.summaryAr,
    required this.summaryEn,
    this.supportLevels,
    this.resistanceLevels,
    this.outlookAr,
    this.outlookEn,
  });

  final String id;
  final DateTime reportDate;
  final String summaryAr;
  final String summaryEn;
  final String? supportLevels;
  final String? resistanceLevels;
  final String? outlookAr;
  final String? outlookEn;

  List<String> get supports =>
      (supportLevels ?? '').split(RegExp(r'[|,؛;]')).map((e) => e.trim()).where((e) => e.isNotEmpty).toList();

  List<String> get resistances =>
      (resistanceLevels ?? '').split(RegExp(r'[|,؛;]')).map((e) => e.trim()).where((e) => e.isNotEmpty).toList();

  factory DailyReport.fromMap(Map<String, dynamic> m) => DailyReport(
        id: m['id'] as String,
        reportDate: DateTime.tryParse(m['reportDate'] as String? ?? '') ?? DateTime.now(),
        summaryAr: (m['summaryAr'] ?? '') as String,
        summaryEn: (m['summaryEn'] ?? '') as String,
        supportLevels: m['supportLevels'] as String?,
        resistanceLevels: m['resistanceLevels'] as String?,
        outlookAr: m['outlookAr'] as String?,
        outlookEn: m['outlookEn'] as String?,
      );
}

class Ticket {
  Ticket({
    required this.id,
    required this.subject,
    required this.status,
    required this.priorityWeight,
    required this.userName,
    required this.userTier,
    required this.lastMessageAt,
    required this.messageCount,
    this.lastMessageText,
  });

  final String id;
  final String subject;
  final String status;
  final int priorityWeight;
  final String userName;
  final String userTier;
  final DateTime lastMessageAt;
  final int messageCount;
  final String? lastMessageText;

  factory Ticket.fromMap(Map<String, dynamic> m) => Ticket(
        id: m['id'] as String,
        subject: (m['subject'] ?? '') as String,
        status: (m['status'] ?? 'OPEN') as String,
        priorityWeight: (m['priorityWeight'] ?? 1) as int,
        userName: ((m['user'] as Map?)?['fullName'] ?? '') as String,
        userTier: ((m['user'] as Map?)?['tier'] ?? 'FREE') as String,
        lastMessageAt: DateTime.tryParse(m['lastMessageAt'] as String? ?? '') ?? DateTime.now(),
        messageCount: (m['messageCount'] ?? 0) as int,
        lastMessageText:
            ((m['lastMessage'] as Map?)?['messageText'] ?? '') as String?,
      );
}

class TicketMessage {
  TicketMessage({
    required this.id,
    required this.messageText,
    required this.senderName,
    required this.senderRole,
    required this.createdAt,
  });

  final String id;
  final String messageText;
  final String senderName;
  final String senderRole;
  final DateTime createdAt;

  bool get fromStaff => senderRole != 'USER';

  factory TicketMessage.fromMap(Map<String, dynamic> m) => TicketMessage(
        id: m['id'] as String,
        messageText: (m['messageText'] ?? '') as String,
        senderName: ((m['sender'] as Map?)?['fullName'] ?? '') as String,
        senderRole: ((m['sender'] as Map?)?['role'] ?? 'USER') as String,
        createdAt: DateTime.tryParse(m['createdAt'] as String? ?? '') ?? DateTime.now(),
      );
}

class LedgerEntry {
  LedgerEntry({
    required this.signalId,
    required this.symbol,
    required this.direction,
    required this.status,
    required this.realizedPips,
    required this.registeredAt,
    required this.outcome,
  });

  final String signalId;
  final String symbol;
  final String direction;
  final String status;
  final int realizedPips;
  final DateTime registeredAt;
  final String outcome; // WIN | LOSS | SECURED | PENDING

  factory LedgerEntry.fromMap(Map<String, dynamic> m) => LedgerEntry(
        signalId: (m['signalId'] ?? '') as String,
        symbol: (m['symbol'] ?? '') as String,
        direction: (m['direction'] ?? '') as String,
        status: (m['status'] ?? '') as String,
        realizedPips: (m['realizedPips'] ?? 0) as int,
        registeredAt: DateTime.tryParse(m['registeredAt'] as String? ?? '') ?? DateTime.now(),
        outcome: (m['outcome'] ?? 'PENDING') as String,
      );
}

class Ledger {
  Ledger({
    required this.month,
    required this.trades,
    required this.wins,
    required this.losses,
    required this.winRate,
    required this.netPips,
    required this.streak,
    required this.bestTradePips,
    required this.entries,
  });

  final String month;
  final int trades;
  final int wins;
  final int losses;
  final double winRate;
  final int netPips;
  final int streak;
  final int bestTradePips;
  final List<LedgerEntry> entries;

  factory Ledger.fromMap(Map<String, dynamic> m) => Ledger(
        month: (m['month'] ?? '') as String,
        trades: (m['trades'] ?? 0) as int,
        wins: (m['wins'] ?? 0) as int,
        losses: (m['losses'] ?? 0) as int,
        winRate: ((m['winRate'] ?? 0) as num).toDouble(),
        netPips: (m['netPips'] ?? 0) as int,
        streak: (m['streak'] ?? 0) as int,
        bestTradePips: (m['bestTradePips'] ?? 0) as int,
        entries: m['entries'] is List
            ? (m['entries'] as List)
                .map((e) => LedgerEntry.fromMap(Map<String, dynamic>.from(e as Map)))
                .toList()
            : const [],
      );
}

class SessionPulse {
  SessionPulse({required this.session, required this.nextEvents});

  final Map<String, dynamic> session;
  final List<EconomicEvent> nextEvents;

  factory SessionPulse.fromMap(Map<String, dynamic> m) => SessionPulse(
        session: Map<String, dynamic>.from(m['session'] as Map),
        nextEvents: m['nextEvents'] is List
            ? (m['nextEvents'] as List)
                .map((e) => EconomicEvent.fromMap(Map<String, dynamic>.from(e as Map)))
                .toList()
            : const [],
      );
}

class EconomicEvent {
  EconomicEvent({
    required this.id,
    required this.titleAr,
    required this.titleEn,
    required this.currency,
    required this.impact,
    required this.eventTime,
    required this.secondsRemaining,
  });

  final String id;
  final String titleAr;
  final String titleEn;
  final String currency;
  final String impact;
  final DateTime eventTime;
  final int secondsRemaining;

  factory EconomicEvent.fromMap(Map<String, dynamic> m) => EconomicEvent(
        id: (m['id'] ?? '') as String,
        titleAr: (m['titleAr'] ?? '') as String,
        titleEn: (m['titleEn'] ?? '') as String,
        currency: (m['currency'] ?? 'USD') as String,
        impact: (m['impact'] ?? 'HIGH') as String,
        eventTime: DateTime.tryParse(m['eventTime'] as String? ?? '') ?? DateTime.now(),
        secondsRemaining: (m['secondsRemaining'] ?? 0) as int,
      );
}
