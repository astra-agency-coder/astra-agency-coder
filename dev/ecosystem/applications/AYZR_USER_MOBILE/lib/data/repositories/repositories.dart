/// المستودعات — طبقة الوصول الفعلية إلى Backend المركزي (gateway/user.js).
/// كل مسار يطابق عقد الخادم الموثق؛ لا اختراع endpoints. لغة الطلب تُمرر
/// حيث يوجد محتوى مترجم (banners) عبر langProvider من قارن DI.
library;

import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart' show MultipartFile;

import '../../core/network/api_client.dart';
import '../models/common_models.dart';
import '../models/recommendation_model.dart';
import '../models/user_model.dart';

/** قراءة بايتات مرفق مع حد أقصى أمان (تشاركه تذاكر الدعم ومحادثة VIP). */
Future<Uint8List?> multipartBytes(MultipartFile file,
    {int maxBytes = 1500 * 1024}) async {
  try {
    final builder = BytesBuilder(copy: false);
    await for (final chunk in file.finalize()) {
      builder.add(chunk);
      if (builder.length > maxBytes) return null;
    }
    return builder.takeBytes();
  } catch (_) {
    return null;
  }
}

/// مخزن الجلسة المحلي: توكنات + حساب مستعاد + لغة مختارة (reinstall-safe).
class SessionStore {
  static const _kToken = 'ayzr.token';
  static const _kRefresh = 'ayzr.refresh';
  static const _kUser = 'ayzr.user';

  String? token;
  String? refresh;
  String? _userJson;

  Future<void> load() async {
    // تخزين الخدمة يوفره DI (SharedPreferences غير متاح مباشرة هنا دون
    // async init) — الاستعادة الفعلية عبر AuthRepository.loadSession().
  }

  void save({String? accessToken, String? refreshToken, Map<String, dynamic>? user}) {
    if (accessToken != null) token = accessToken;
    if (refreshToken != null) refresh = refreshToken;
    if (user != null) _userJson = jsonEncode(user);
  }

  UserModel? restoreUser() {
    if (_userJson == null) return null;
    try {
      return UserModel.fromJson(
          Map<String, dynamic>.from(jsonDecode(_userJson!) as Map));
    } catch (_) {
      return null;
    }
  }

  void clear() {
    token = null;
    refresh = null;
    _userJson = null;
  }
}

/// المصادقة: دخول/تسجيل/استعادة جلسة/خروج — نفس عقد /auth/* المركزي.
class AuthRepository {
  AuthRepository(this._api, this.store);

  final ApiClient _api;
  final SessionStore store;

  Future<UserModel> login(String email, String password) async {
    final r = await _api.post<Map<String, dynamic>>('/auth/login', body: {
      'email': email,
      'username': email,
      'password': password,
      'device_id': 'mobile-${DateTime.now().millisecondsSinceEpoch}',
      'platform': 'android',
    });
    final j = r.data ?? <String, dynamic>{};
    store.save(
      accessToken: j['access_token']?.toString() ?? j['token']?.toString(),
      refreshToken: j['refresh_token']?.toString(),
      user: (j['user'] as Map?)?.cast<String, dynamic>(),
    );
    return UserModel.fromJson((j['user'] as Map?)?.cast<String, dynamic>() ?? {});
  }

  /// Guest Free Access (أمر التنفيذ قسم 6): جلسة ضيف فورية دون بيانات تسجيل.
  Future<UserModel> loginGuest(String language) async {
    final r = await _api.post<Map<String, dynamic>>('/auth/guest', body: {
      'language': language,
      'device_id': 'mobile-\${DateTime.now().millisecondsSinceEpoch}',
      'platform': 'android',
    });
    final j = r.data ?? <String, dynamic>{};
    store.save(
      accessToken: j['access_token']?.toString() ?? j['token']?.toString(),
      refreshToken: j['refresh_token']?.toString(),
      user: (j['user'] as Map?)?.cast<String, dynamic>(),
    );
    return UserModel.fromJson((j['user'] as Map?)?.cast<String, dynamic>() ?? {});
  }

  /// ترقية الضيف بربط حساب AYZR (جديد أو قائم) — نقل البيانات المسموح بها.
  Future<UserModel> linkGuest({required String mode, required String username, required String password, String? name, String? email}) async {
    final r = await _api.post<Map<String, dynamic>>('/auth/guest/link', body: {
      'mode': mode, 'username': username, 'password': password,
      if (name != null) 'name': name, if (email != null) 'email': email,
      'device_id': 'mobile-\${DateTime.now().millisecondsSinceEpoch}',
      'platform': 'android',
    });
    final j = r.data ?? <String, dynamic>{};
    store.save(
      accessToken: j['access_token']?.toString() ?? j['token']?.toString(),
      refreshToken: j['refresh_token']?.toString(),
      user: (j['user'] as Map?)?.cast<String, dynamic>(),
    );
    return UserModel.fromJson((j['user'] as Map?)?.cast<String, dynamic>() ?? {});
  }

  Future<UserModel> register(String name, String email, String password) async {
    final r = await _api.post<Map<String, dynamic>>('/auth/register', body: {
      'name': name,
      'email': email,
      'username': email,
      'password': password,
      'confirm_password': password,
      'phone': '+966500000000',
      'device_id': 'mobile-${DateTime.now().millisecondsSinceEpoch}',
      'platform': 'android',
    });
    final j = r.data ?? <String, dynamic>{};
    store.save(
      accessToken: j['access_token']?.toString() ?? j['token']?.toString(),
      refreshToken: j['refresh_token']?.toString(),
      user: (j['user'] as Map?)?.cast<String, dynamic>(),
    );
    return UserModel.fromJson((j['user'] as Map?)?.cast<String, dynamic>() ?? {});
  }

  /// استعادة الجلسة عند بدء التطبيق: توكن محفوظ → /profile يُعيد هوية الحساب
  /// (بما فيها لغة الحساب عبر /settings — تنفذها واجهة المزامنة).
  Future<UserModel?> restoreSession() async {
    if (store.token == null || store.token!.isEmpty) return null;
    try {
      final r = await _api.get<Map<String, dynamic>>('/profile');
      final u = (r.data?['user'] as Map?)?.cast<String, dynamic>();
      if (u == null) return null;
      store.save(user: u);
      final user = UserModel.fromJson(u);
      // لغة الحساب تُجلب هنا أيضاً — تسجيل دخول من جهاز جديد/إعادة تثبيت
      try {
        final s = await _api.get<Map<String, dynamic>>('/settings');
        final lang = ((s.data?['settings'] as Map?)?['language'] ?? '').toString();
        if (lang.isNotEmpty) return user.copyWith(language: lang);
      } on AppFailure {
        // لغة الجهاز تبقى إن تعذر الجلب — لا فشل واجهة
      }
      return user;
    } on AuthFailure {
      store.clear();
      return null;
    }
  }

  Future<void> logout() async {
    try {
      await _api.post('/auth/logout');
    } on AppFailure {
      // خروج محلي دائماً حتى لو فشل الخادم
    }
    store.clear();
  }
}

/// الرئيسية (U01): بانرات + جلسة السوق + خبر قادم + أرقام المنصة.
class HomeRepository {
  HomeRepository(this._api, {this.langProvider});

  final ApiClient _api;
  /// يوفره DI: لغة المستخدم الحالية لطلب البانرات بلغتها (استهداف لغوي).
  String Function()? langProvider;

  Future<List<BannerModel>> banners() async {
    final lang = langProvider?.call() ?? 'ar';
    final r = await _api.get<Map<String, dynamic>>('/banners',
        query: {'lang': lang, 'platform': 'android'});
    final items = (r.data?['items'] as List? ?? [])
        .whereType<Map>()
        .map((e) => BannerModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
    items.sort((a, b) => a.order.compareTo(b.order));
    return items;
  }

  Future<MarketSessionModel?> session() async {
    final r = await _api.get<Map<String, dynamic>>('/market/session');
    return MarketSessionModel.fromJson(r.data ?? {});
  }

  Future<NewsModel?> upcomingNews() async {
    final r = await _api.get<Map<String, dynamic>>('/news/upcoming');
    if (r.data == null || (r.data!['title'] ?? '').toString().isEmpty) return null;
    return NewsModel.fromJson(r.data!);
  }

  Future<PlatformStatsModel> stats() async {
    final r = await _api.get<Map<String, dynamic>>('/stats/platform');
    return PlatformStatsModel.fromJson(r.data ?? {});
  }
}

/// التوصيات (U03–U14): قائمة مرقّمة + تفاعل إعجاب/تسجيل متفائلي.
class RecommendationsRepository {
  RecommendationsRepository(this._api);

  final ApiClient _api;

  Future<List<RecommendationModel>> list({int page = 1}) async {
    final r = await _api.get<Map<String, dynamic>>('/recommendations',
        query: {'page': '$page', 'page_size': '20'});
    return (r.data?['items'] as List? ?? [])
        .whereType<Map>()
        .map((e) => RecommendationModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<RecommendationModel> byId(String id) async {
    final r = await _api.get<Map<String, dynamic>>('/recommendations/$id');
    return RecommendationModel.fromJson(r.data ?? {});
  }

  /// إعجاب: الخادم يرجع العدادات النهائية — لا تخمين.
  Future<RecommendationModel> toggleLike(String id, bool liked) async {
    final r = await _api.post<Map<String, dynamic>>('/recommendations/$id/like');
    final j = r.data ?? {};
    return RecommendationModel(
      id: id,
      symbol: (j['symbol'] ?? 'XAUUSD').toString(),
      direction: directionFromServer(j['direction']?.toString()),
      status: statusFromServer(j['status']?.toString()),
      createdAt: DateTime.now(),
      entry: null, tp1: null, tp2: null, tp3: null, stopLoss: null, securedAt: null,
      likes: j['likes'] is int ? j['likes'] as int : 0,
      liked: j['liked'] == true,
    );
  }

  Future<RecommendationModel> toggleRegister(String id, bool registered) async {
    final r = await _api.post<Map<String, dynamic>>('/recommendations/$id/register');
    final j = r.data ?? {};
    return RecommendationModel(
      id: id,
      symbol: (j['symbol'] ?? 'XAUUSD').toString(),
      direction: directionFromServer(j['direction']?.toString()),
      status: statusFromServer(j['status']?.toString()),
      createdAt: DateTime.now(),
      entry: null, tp1: null, tp2: null, tp3: null, stopLoss: null, securedAt: null,
      registrations:
          j['registrations'] is int ? j['registrations'] as int : 0,
      registered: j['registered'] == true,
    );
  }
}

/// المجتمع (U15) — قراءة فقط.
class CommunityRepository {
  CommunityRepository(this._api);

  final ApiClient _api;

  Future<CommunitySummary?> mySummary() async {
    final r = await _api.get<Map<String, dynamic>>('/community/me');
    return CommunitySummary.fromJson(r.data ?? {});
  }

  Future<List<CommunityTrader>> topTraders() async {
    final r = await _api.get<Map<String, dynamic>>('/community/top');
    return (r.data?['items'] as List? ?? [])
        .whereType<Map>()
        .map((e) => CommunityTrader.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }
}

/// أداء الملف الشخصي (U16/U17).
class ProfileRepository {
  ProfileRepository(this._api);

  final ApiClient _api;

  Future<PerformanceStats> performance() async {
    final r = await _api.get<Map<String, dynamic>>('/profile/performance');
    return PerformanceStats.fromJson(r.data ?? {});
  }
}

/// الإعدادات (U18): لغة الحساب + مفاتيح الإشعارات + الإشعار العام.
class SettingsRepository {
  SettingsRepository(this._api);

  final ApiClient _api;

  Future<Map<String, dynamic>> load() async {
    final r = await _api.get<Map<String, dynamic>>('/settings');
    final s = (r.data?['settings'] as Map?)?.cast<String, dynamic>() ?? {};
    return {
      'language': s['language']?.toString(),
      'notifications_enabled': s['notifications_enabled'] == true,
      'new_rec': s['new_rec'] ?? true,
      'tp_hit': s['tp_hit'] ?? true,
      'be_secured': s['be_secured'] ?? true,
      'analyst_updates': s['analyst_updates'] ?? true,
    };
  }

  Future<void> save(String key, dynamic value) async {
    await _api.put('/settings', body: {'settings': {key: value}});
  }

  Future<void> saveLanguage(String language) =>
      _api.put('/settings', body: {'settings': {'language': language}});
}

/// تذاكر الدعم (U19–U21) — إرسال نص + صورة كـdata URI (عقد الخادم: حقل
/// image_url نصي — لا مسار رفع ملفات؛ حد 1.5MB لتجنب حمولات ضخمة).
class SupportRepository {
  SupportRepository(this._api);

  final ApiClient _api;
  static const int _maxImageBytes = 1500 * 1024;

  Future<List<TicketModel>> tickets() async {
    final r = await _api.get<Map<String, dynamic>>('/support/tickets');
    return (r.data?['items'] as List? ?? [])
        .whereType<Map>()
        .map((e) => TicketModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<TicketModel> create(String subject, String message) async {
    final r = await _api.post<Map<String, dynamic>>('/support/tickets',
        body: {'subject': subject, 'message': message});
    return TicketModel.fromJson((r.data?['ticket'] as Map?)?.cast<String, dynamic>() ?? {});
  }

  Future<List<ChatMessageModel>> messages(String ticketId) async {
    final r = await _api.get<Map<String, dynamic>>('/support/tickets/$ticketId');
    return (r.data?['messages'] as List? ?? [])
        .whereType<Map>()
        .map((e) => ChatMessageModel.fromJson(
            Map<String, dynamic>.from(e),
            senderOf: (m) => m['me'] == true ? ChatSender.user : ChatSender.support))
        .toList();
  }

  Future<ChatMessageModel> sendMessage(String ticketId, String text) async {
    final r = await _api.post<Map<String, dynamic>>(
        '/support/tickets/$ticketId/messages',
        body: {'message': text});
    return ChatMessageModel.fromJson(
        (r.data?['message'] as Map?)?.cast<String, dynamic>() ?? {},
        senderOf: (_) => ChatSender.user);
  }

  Future<ChatMessageModel> sendImage(
      String ticketId, String text, MultipartFile image) async {
    final bytes = await _multipartBytes(image);
    final dataUri = bytes == null
        ? null
        : 'data:image/jpeg;base64,${base64Encode(bytes)}';
    final r = await _api.post<Map<String, dynamic>>(
        '/support/tickets/$ticketId/messages',
        body: {'message': text, if (dataUri != null) 'image_url': dataUri});
    return ChatMessageModel.fromJson(
        (r.data?['message'] as Map?)?.cast<String, dynamic>() ?? {},
        senderOf: (_) => ChatSender.user);
  }

  Future<Uint8List?> _multipartBytes(MultipartFile file) =>
      multipartBytes(file, maxBytes: _maxImageBytes);
}

/// مركز المساعدة — محتوى CMS عام (أسئلة شائعة) + قنوات الدعم + إخلاء المسؤولية.
/// كلها نقاط عامة لا تتطلب حساباً، لكنها تُستدعى بجلسة الضيف إن وُجدت.
class HelpRepository {
  HelpRepository(this._api);

  final ApiClient _api;

  Future<List<Map<String, dynamic>>> faq(String lang) async {
    final r = await _api.get<Map<String, dynamic>>('/public/cms/faq',
        query: {'lang': lang});
    return (r.data?['items'] as List? ?? [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Future<List<Map<String, dynamic>>> channels() async {
    final r = await _api.get<Map<String, dynamic>>('/support/channels');
    return (r.data?['items'] as List? ?? [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Future<String> disclaimer(String lang) async {
    final r = await _api.get<Map<String, dynamic>>('/disclaimer/current');
    final d = r.data ?? const {};
    return (lang == 'tr'
            ? (d['text_tr'] ?? d['text_en'])
            : lang == 'en'
                ? d['text_en']
                : d['text_ar']) as String? ??
        '';
  }
}

/// محادثة المحلل VIP (U22/U23) — النص الأصلي محفوظ دائماً + حالة الترجمة.
class VipChatRepository {
  VipChatRepository(this._api);

  final ApiClient _api;

  Future<List<ChatMessageModel>> messages() async {
    final r = await _api.get<Map<String, dynamic>>('/analyst/chat/messages');
    return (r.data?['messages'] as List? ?? [])
        .whereType<Map>()
        .map((e) => ChatMessageModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<ChatMessageModel> send(String text) async {
    final r = await _api.post<Map<String, dynamic>>('/analyst/chat/messages',
        body: {'message': text});
    return ChatMessageModel.fromJson(
        (r.data?['message'] as Map?)?.cast<String, dynamic>() ?? {},
        senderOf: (_) => ChatSender.user);
  }

  /// إرسال صورة في محادثة VIP — نفس مسار التذاكر (data URI محدود الحجم؛
  /// عقد الخادم: حقل image_url نصي — لا مسار رفع ملفات).
  Future<ChatMessageModel> sendImage(
      String text, MultipartFile image) async {
    final bytes = await multipartBytes(image);
    final dataUri =
        bytes == null ? null : 'data:image/jpeg;base64,${base64Encode(bytes)}';
    final r = await _api.post<Map<String, dynamic>>('/analyst/chat/messages',
        body: {'message': text, if (dataUri != null) 'image_url': dataUri});
    return ChatMessageModel.fromJson(
        (r.data?['message'] as Map?)?.cast<String, dynamic>() ?? {},
        senderOf: (_) => ChatSender.user);
  }
}
