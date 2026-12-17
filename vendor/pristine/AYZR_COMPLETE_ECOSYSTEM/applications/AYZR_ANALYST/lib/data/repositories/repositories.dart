/// مستودعات تطبيق المحلل — عقد Backend المركزي (gateway/analyst.js) حرفياً:
/// /analyst/me · /analyst/channel(+PATCH تحرير) · /analyst/audience ·
/// /analyst/recommendations(+hit-target|secure|targets|hit-sl|close|boost) ·
/// /analyst/vip/conversations(+رسائل). لا اختراع endpoints.
library;

import 'dart:convert';

import '../../core/network/api_client.dart';
import '../models/models.dart';

/// مخزن جلسة المحلل (توكنات + مستخدم مستعاد).
class AnalystSessionStore {
  String? token;
  String? refresh;
  String? _userJson;

  Future<void> load() async {
    // الاستعادة الفعلية عبر AnalystAuthRepository.restoreSession()
  }

  void save({String? accessToken, String? refreshToken, Map<String, dynamic>? user}) {
    if (accessToken != null) token = accessToken;
    if (refreshToken != null) refresh = refreshToken;
    if (user != null) _userJson = jsonEncode(user);
  }

  AnalystUserModel? get user {
    if (_userJson == null) return null;
    try {
      return AnalystUserModel.fromJson(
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

/// مصادقة المحلل: /auth/login (يرفض غير المحللين عبر isWrongApp) + /analyst/me.
class AnalystAuthRepository {
  AnalystAuthRepository(this._api, this.store);

  final ApiClient _api;
  final AnalystSessionStore store;

  Future<AnalystUserModel> login(String email, String password) async {
    final r = await _api.post<Map<String, dynamic>>('/auth/login', body: {
      'email': email,
      'username': email,
      'password': password,
      'device_id': 'analyst-${DateTime.now().millisecondsSinceEpoch}',
      'platform': 'analyst',
    });
    final j = r.data ?? <String, dynamic>{};
    store.save(
      accessToken: j['access_token']?.toString() ?? j['token']?.toString(),
      refreshToken: j['refresh_token']?.toString(),
      user: (j['user'] as Map?)?.cast<String, dynamic>(),
    );
    return AnalystUserModel.fromJson((j['user'] as Map?)?.cast<String, dynamic>() ?? {});
  }

  Future<AnalystUserModel?> restoreSession() async {
    if (store.token == null || store.token!.isEmpty) return null;
    try {
      final r = await _api.get<Map<String, dynamic>>('/analyst/me');
      final u = (r.data?['user'] as Map?)?.cast<String, dynamic>();
      if (u == null) return null;
      store.save(user: u);
      return AnalystUserModel.fromJson(u);
    } on AppFailure {
      return null;
    }
  }

  Future<void> logout() async {
    try {
      await _api.post('/auth/logout');
    } on AppFailure {
      // خروج محلي دائماً
    }
    store.clear();
  }
}

/// القناة والجمهور والنشر (A01–A03).
class ChannelRepository {
  ChannelRepository(this._api);

  final ApiClient _api;

  Future<List<ChannelItem>> feed() async {
    final r = await _api.get<Map<String, dynamic>>('/analyst/channel');
    final items = (r.data?['items'] as List? ?? [])
        .whereType<Map>()
        .map((e) => ChannelItem.fromJson(Map<String, dynamic>.from(e)))
        .toList();
    return items;
  }

  Future<List<AudienceSegment>> currentAudience() async {
    final r = await _api.get<Map<String, dynamic>>('/analyst/audience');
    final raw = (r.data?['audiences'] as List? ?? ['all']);
    return raw.map((e) => audienceFromServer(e?.toString())).toList();
  }

  Future<ChannelItem> publishMessage(String text) async {
    final r = await _api.post<Map<String, dynamic>>('/analyst/channel/message',
        body: {'text': text});
    final j = r.data ?? <String, dynamic>{};
    return ChannelItem.fromJson({
      'id': j['id'],
      'kind': 'message',
      'text': text,
      'created_at': j['created_at'],
    });
  }

  /// تحرير رسالة قناة منشورة — إصدار ترجمة جديد تلقائياً في الخادم (المواصفة 13).
  Future<void> editMessage(String id, String text) async {
    await _api.patch<Map<String, dynamic>>('/analyst/channel/messages/$id',
        body: {'text': text});
  }

  Future<AnalystRecommendation> publishRecommendation(
      AnalystRecommendation draft) async {
    final r = await _api.post<Map<String, dynamic>>('/analyst/recommendations',
        body: {
          'symbol': draft.symbol,
          'direction': draft.direction == TradeDirection.sell ? 'SELL' : 'BUY',
          'entry': draft.entry,
          'tp1': draft.tp1,
          'tp2': draft.tp2,
          'tp3': draft.tp3,
          'sl': draft.sl,
          'note': draft.note,
          'audiences': draft.audiences.map((a) => a.wireId).toList(),
        });
    return AnalystRecommendation.fromJson(r.data ?? {});
  }

  /// حفظ الجمهور المستهدف (PUT /analyst/audience — عقد الخادم).
  Future<void> saveAudience(List<AudienceSegment> segments) async {
    await _api.put<Map<String, dynamic>>('/analyst/audience', body: {
      'audiences': segments.map((s) => s.wireId).toList(),
    });
  }
}

/// صندوق VIP + المحادثات (A04/A05).
class InboxRepository {
  InboxRepository(this._api);

  final ApiClient _api;

  Future<List<ConversationModel>> conversations() async {
    final r = await _api.get<Map<String, dynamic>>('/analyst/vip/conversations');
    return (r.data?['items'] as List? ?? [])
        .whereType<Map>()
        .map((e) => ConversationModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<List<ChatMessageModel>> messages(String conversationId) async {
    final r = await _api.get<Map<String, dynamic>>(
        '/analyst/vip/conversations/$conversationId/messages');
    return (r.data?['messages'] as List? ?? [])
        .whereType<Map>()
        .map((e) => ChatMessageModel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<ChatMessageModel> send(String conversationId, String text) async {
    final r = await _api.post<Map<String, dynamic>>(
        '/analyst/vip/conversations/$conversationId/messages',
        body: {'text': text});
    return ChatMessageModel.fromJson(
        (r.data?['message'] as Map?)?.cast<String, dynamic>() ?? {});
  }
}

/// أدوات إدارة التوصية (A06–A10) — كل مسار يُرجع التوصية المحدّثة من الخادم.
class SignalToolsRepository {
  SignalToolsRepository(this._api);

  final ApiClient _api;

  Future<AnalystRecommendation> hitTarget(String id, int target) async {
    final r = await _api.post<Map<String, dynamic>>(
        '/analyst/recommendations/$id/hit-target',
        body: {'target': target});
    return AnalystRecommendation.fromJson(r.data ?? {});
  }

  Future<AnalystRecommendation> secure(String id, double price) async {
    final r = await _api.post<Map<String, dynamic>>(
        '/analyst/recommendations/$id/secure',
        body: {'price': price});
    return AnalystRecommendation.fromJson(r.data ?? {});
  }

  Future<AnalystRecommendation> editTargets({
    required String id,
    required double tp1,
    double? tp2,
    double? tp3,
    required double sl,
  }) async {
    final r = await _api.post<Map<String, dynamic>>(
        '/analyst/recommendations/$id/targets',
        body: {'tp1': tp1, 'tp2': tp2, 'tp3': tp3, 'sl': sl});
    return AnalystRecommendation.fromJson(r.data ?? {});
  }

  Future<AnalystRecommendation> hitStopLoss(String id) async {
    final r = await _api.post<Map<String, dynamic>>(
        '/analyst/recommendations/$id/hit-sl');
    return AnalystRecommendation.fromJson(r.data ?? {});
  }

  Future<AnalystRecommendation> closeManual(String id) async {
    final r = await _api.post<Map<String, dynamic>>(
        '/analyst/recommendations/$id/close');
    return AnalystRecommendation.fromJson(r.data ?? {});
  }

  Future<AnalystRecommendation> boost(String id, int likes, int registrations) async {
    final r = await _api.post<Map<String, dynamic>>(
        '/analyst/recommendations/$id/boost',
        body: {'likes': likes, 'registrations': registrations});
    return AnalystRecommendation.fromJson(r.data ?? {});
  }
}
