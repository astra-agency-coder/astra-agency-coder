import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app_strings.dart';

/// حالة مزامنة اللغة مع الحساب في Backend (تصحيح التدقيق F10):
/// synced = مؤكدة على الخادم · pending/failed = محفوظة محلياً وبانتظار إعادة المحاولة
/// (لا نعرض «حُفظ في حسابك» قبل تأكيد الخادم).
enum LanguageSyncState { idle, syncing, synced, pending, failed }

/// App-wide localization: Arabic (RTL) is the default; English and Turkish
/// (LTR) fully supported. The choice persists locally and — للمستخدم المسجل —
/// تُزامَن مع لغة الحساب في الخادم (مصدر الحقيقة) مع حفظ محلي تفاؤلي وإعادة محاولة.
///
/// قواعد المصدرية (المواصفة):
///  • المستخدم المسجل: لغة الحساب في الخادم هي المرجع عند الدخول/الجهاز الجديد/إعادة التثبيت.
///  • اختيار المستخدم الصريح الجديد يُحفظ محلياً فوراً (تفاؤلي) ثم يُدفع للخادم؛
///    لغة الجهاز لا تتجاوز الاختيار الصريح أبداً.
///  • تعارض: تغيير محلي غير مُزامن يفوز مؤقتاً ويُعاد دفعه؛ فشل متكرر → pending ظاهرة في الإعدادات.
class LocalizationController extends ChangeNotifier {
  static const String _prefKey = 'ayzr.locale';
  static const String _pendingKey = 'ayzr.locale.pendingSync';

  Locale _locale = const Locale('ar');
  LanguageSyncState _syncState = LanguageSyncState.idle;
  String? _accountLanguage; // آخر لغة معروفة من الخادم
  bool _hasUnsyncedLocalChoice = false;

  Locale get locale => _locale;
  LanguageSyncState get syncState => _syncState;
  String? get accountLanguage => _accountLanguage;
  /// RTL للعربية حصراً — الإنجليزية والتركية LTR (تصحيح: كانت tr تحصل على RTL خطأً).
  bool get isRtl => _locale.languageCode == 'ar';
  TextDirection get textDirection =>
      isRtl ? TextDirection.rtl : TextDirection.ltr;

  /// حقن طبقة المزامنة (يوفرها قارن DI): قراءة لغة الحساب + دفع اللغة للخادم.
  Future<String?> Function()? fetchAccountLanguage;
  Future<bool> Function(String language)? pushAccountLanguage;

  /// Translate a key in the current locale.
  String t(S key) => tr(key, _locale);

  Future<void> load() async {
    final sp = await SharedPreferences.getInstance();
    final saved = sp.getString(_prefKey);
    if (isSupportedLanguage(saved ?? '')) {
      _locale = Locale(saved!);
    }
    // إعادة محاولة مزامنة اختيار سابق فشل حفظه على الخادم.
    if (sp.getBool(_pendingKey) == true) {
      _hasUnsyncedLocalChoice = true;
      _syncState = LanguageSyncState.pending;
    }
    notifyListeners();
    await retryPendingSync();
  }

  Future<void> setLocale(Locale l, {bool syncToServer = true}) async {
    if (!isSupportedLanguage(l.languageCode)) return;
    if (l.languageCode == _locale.languageCode) return;
    _locale = Locale(l.languageCode);
    _hasUnsyncedLocalChoice = true;
    notifyListeners();
    final sp = await SharedPreferences.getInstance();
    await sp.setString(_prefKey, l.languageCode);
    if (!syncToServer) return;
    await _pushToServer();
  }

  /// اعتماد لغة الحساب من الخادم (دخول/جهاز جديد/إعادة تثبيت):
  /// الخادم مصدر الحقيقة للمستخدم المسجل — ما لم يوجد اختيار محلي أحدث لم يُزامَن بعد.
  Future<void> syncWithAccount() async {
    final fetch = fetchAccountLanguage;
    if (fetch == null) return;
    try {
      final lang = await fetch();
      _accountLanguage = lang;
      if (_hasUnsyncedLocalChoice) {
        await _pushToServer(); // اختيار صريح أحدث — يفوز ويُدفع
        return;
      }
      if (lang != null && isSupportedLanguage(lang) && lang != _locale.languageCode) {
        _locale = Locale(lang);
        final sp = await SharedPreferences.getInstance();
        await sp.setString(_prefKey, lang);
        _syncState = LanguageSyncState.synced;
        notifyListeners();
      }
    } catch (_) {
      // تعذر جلب لغة الحساب — المحلي يبقى كما هو (لا فشل واجهة).
    }
  }

  /// دفع اللغة الحالية إلى الخادم مع حالات صادقة — لا نجاح مُدَّعى قبل التأكيد.
  Future<void> _pushToServer() async {
    final push = pushAccountLanguage;
    if (push == null) {
      _syncState = LanguageSyncState.idle;
      notifyListeners();
      return;
    }
    _syncState = LanguageSyncState.syncing;
    notifyListeners();
    try {
      final ok1 = await push(_locale.languageCode);
      _hasUnsyncedLocalChoice = !ok1;
      _syncState = ok1 ? LanguageSyncState.synced : LanguageSyncState.pending;
    } catch (_) {
      _syncState = LanguageSyncState.pending;
    }
    final sp = await SharedPreferences.getInstance();
    await sp.setBool(_pendingKey, _syncState == LanguageSyncState.pending);
    notifyListeners();
  }

  /// إعادة محاولة المزامنة المعلقة (عند بدء التطبيق/العودة للاتصال/تسجيل الدخول).
  Future<void> retryPendingSync() async {
    if (_syncState != LanguageSyncState.pending && !_hasUnsyncedLocalChoice) return;
    await _pushToServer();
  }
}
