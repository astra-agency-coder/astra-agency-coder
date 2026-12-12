import 'package:flutter/material.dart';

/// Hand-written bilingual localization (no codegen dependency).
/// Arabic is the default RTL experience; English switches the whole UI to LTR.
class AppLocalizations {
  AppLocalizations(this.locale);

  final Locale locale;

  static const LocalizationsDelegate<AppLocalizations> delegate = _AyzrDelegate();

  static const supportedLocales = [Locale('ar'), Locale('en')];

  static AppLocalizations of(BuildContext context) {
    final instance = Localizations.of<AppLocalizations>(context, AppLocalizations);
    return instance ?? AppLocalizations(const Locale('ar'));
  }

  bool get isArabic => locale.languageCode.startsWith('ar');

  TextDirection get direction => isArabic ? TextDirection.rtl : TextDirection.ltr;

  String _pick(String ar, String en) => isArabic ? ar : en;

  // ---- App ----
  String get appName => _pick('AYZR', 'AYZR');
  String get tagline => _pick('منصة توصيات الذهب الذكية', 'Smart Gold Signals Platform');

  // ---- Auth ----
  String get welcomeBack => _pick('أهلاً بعودتك', 'Welcome back');
  String get quickAccounts => _pick('حسابات الدخول السريع', 'Quick & Quick Accounts');
  String get continueWithGoogle => _pick('المتابعة بحساب Google', 'Continue with Google');
  String get or => _pick('أو', 'OR');
  String get fullName => _pick('الاسم الكامل', 'Full name');
  String get email => _pick('البريد الإلكتروني', 'Email');
  String get password => _pick('كلمة المرور', 'Password');
  String get login => _pick('تسجيل الدخول', 'Log in');
  String get register => _pick('إنشاء حساب جديد', 'Create new account');
  String get noAccount => _pick('ليس لديك حساب؟', "Don't have an account?");
  String get haveAccount => _pick('لديك حساب بالفعل؟', 'Already have an account?');
  String get loginSubtitle => _pick('يوجد حساب خاص بالدخول المباشر', 'A dedicated account exists for direct sign-in');
  String get authError => _pick('تحقق من البريد وكلمة المرور', 'Check your email and password');

  // ---- Nav ----
  String get navHome => _pick('الرئيسية', 'Home');
  String get navSignals => _pick('التوصيات', 'Signals');
  String get navBroadcasts => _pick('البث', 'Broadcasts');
  String get navReport => _pick('التقرير', 'Report');
  String get navAccount => _pick('حسابي', 'Account');

  // ---- Home ----
  String get featured => _pick('بانر مميز', 'Featured Banner');
  String get activeTradingFeed => _pick('بث التداول النشط', 'Active Trading Feed');
  String get seeAll => _pick('عرض الكل', 'See All');
  String get dailyReport => _pick('التقرير اليومي الشامل', 'Daily Market Report');
  String get dailyReportSubtitle => _pick('تحليل الذهب والعملات الرقمية', 'Gold & Crypto Analysis');
  String get todaySummary => _pick('الخلاصة اليوم', "Today's summary");
  String get keySupportLevels => _pick('المستويات الرئيسية', 'Key Support & Resistance');
  String get support => _pick('الدعم', 'Support');
  String get resistance => _pick('المقاومة', 'Resistance');
  String get analystBrief => _pick('نبذة المحلل', 'Analyst brief');
  String get downloadReportPdf => _pick('تحميل التقرير PDF', 'Download Full PDF Report');
  String get goldSessionPulse => _pick('نبض جلسات الذهب', 'Gold Sessions Pulse');
  String get marketClosed => _pick('السوق مغلق — عطلة نهاية الأسبوع', 'Market Closed — Weekend');

  // ---- Signals ----
  String get recommendations => _pick('التوصيات', 'Recommendations');
  String get todaysSignals => _pick('توصيات اليوم', "TODAY'S SIGNALS");
  String get buySignal => _pick('توصية شراء', 'BUY SIGNAL');
  String get sellSignal => _pick('توصية بيع', 'SELL SIGNAL');
  String get entry => _pick('الدخول', 'Entry');
  String get stopLoss => _pick('وقف الخسارة', 'Stop Loss');
  String get target1 => _pick('الهدف 1', 'TP1');
  String get target2 => _pick('الهدف 2', 'TP2');
  String get target3 => _pick('الهدف 3', 'TP3');
  String get statusActive => _pick('نشطة', 'ACTIVE');
  String get statusReached => _pick('تم التحقق', 'REACHED');
  String get statusTarget => _pick('مستهدف', 'TARGET');
  String get breakEvenSecured => _pick('تم تأمين الصفقة عند', 'BREAK-EVEN SECURED at');
  String get beHitSafeExit => _pick('تم ضرب تأمين الدخول (خروج آمن)', 'Break-even stop hit (safe exit)');
  String get slHitMsg => _pick('تم ضرب وقف الخسارة — التزم بإدارة رأس المال', 'Stop-loss hit — stick to your risk plan');
  String get oldSignalsLocked =>
      _pick('التوصيات القديمة مقفلة — تظهر صفقات اليوم فقط', 'Historical signals locked — only today\'s trades are visible');
  String likedBy(String count) => _pick('أحببته ($count)', 'Like ($count)');
  String registeredBy(String count) => _pick('سجلت التوصية ($count)', 'Register ($count)');
  String likesCount(String count) => _pick('$count أحببته', '$count liked');
  String registeredCount(String count) => _pick('$count سجلا الصفقة بنظامهم', '$count registered the trade in their system');
  String get interactionsExclusive => _pick('التفاعل متاح فقط على التوصيات', 'Interactions are exclusive to signals');
  String get signalDetails => _pick('تفاصيل التوصية', 'Signal Details');
  String get analystUpdates => _pick('تحديثات المحلل', 'Analyst Updates');
  String get visualTimeline => _pick('الشريط الزمني المرئي', 'Visual Timeline');
  String get copyProtected => _pick('حظر لقطات الشاشة والنسخ مفعل', 'Screenshot & copy protection enabled');
  String get vipOnly => _pick('توصية VIP — متاحة للمشتركين', 'VIP signal — subscribers only');
  String get noSignalsToday => _pick('لا توجد توصيات اليوم بعد — تابع البث', 'No signals yet today — watch the broadcast');

  // ---- Lot calculator ----
  String get lotCalculator => _pick('حاسبة اللوت والمخاطرة', 'Lot & Risk Calculator');
  String get accountBalance => _pick('رصيد الحساب (\$)', 'Account balance (\$)');
  String get riskPercent => _pick('نسبة المخاطرة (%)', 'Risk (%)');
  String get recommendedLot => _pick('حجم اللوت الموصى به', 'Recommended lot size');
  String get slDistance => _pick('مسافة وقف الخسارة', 'SL distance');
  String get riskAmount => _pick('مبلغ المخاطرة', 'Risk amount');
  String get lossAtSl => _pick('الخسارة عند SL', 'Loss at SL');
  String get calculate => _pick('احسب الآن', 'Calculate');
  String get useThisLot => _pick('استخدم هذا اللوت في التسجيل', 'Use this lot when registering');

  // ---- Broadcasts ----
  String get analystMessages => _pick('رسائل وتحديثات المحلل', 'Analyst Messages & Broadcasts');
  String get certifiedAnalyst => _pick('المحلل المعتمد', 'Certified Analyst');
  String get askAboutSignal => _pick('استفسار بخصوص التوصية...', 'Ask about the signal...');
  String get noBroadcasts => _pick('لا رسائل بعد', 'No broadcasts yet');
  String get send => _pick('إرسال', 'Send');

  // ---- Support ----
  String get supportTitle => _pick('الدعم الفني والمحادثة', 'Live Support & Chat');
  String get supportPriorityNote =>
      _pick('الدعم بأولوية تلقائية: VIP Gold ثم Pro ثم Free', 'Auto-prioritized queue: VIP Gold, then Pro, then Free');
  String get newTicket => _pick('تذكرة جديدة', 'New ticket');
  String get ticketSubject => _pick('موضوع التذكرة', 'Subject');
  String get message => _pick('الرسالة', 'Message');
  String get onlyMarketQuestions =>
      _pick('الردود مقتصرة على أسئلة السوق والتداول فقط', 'Replies are restricted to market & trading questions only');
  String get sendTicket => _pick('إرسال التذكرة', 'Submit ticket');
  String get noTickets => _pick('لا تذاكر دعم بعد', 'No support tickets yet');

  // ---- Account ----
  String get myAccount => _pick('حسابي والاشتراكات', 'My Account & Plans');
  String get vipGoldOwner => _pick('صاحب VIP Gold', 'VIP Gold owner');
  String get accountDetails => _pick('تفاصيل الحساب', 'Account Details');
  String get subscriptionTier => _pick('باقة الاشتراك', 'Subscription Tier');
  String get renewsOn => _pick('يتجدد في', 'Renews on');
  String get noExpiry => _pick('بدون انتهاء', 'No expiry');
  String get paymentWallet => _pick('محفظة الدفع — عملات رقمية', 'Payment Wallet — Crypto only');
  String get usdtTrc20 => _pick('USDT (TRC20) — إيداع فوري', 'USDT (TRC20) — instant deposit');
  String get cryptoOnlyNote =>
      _pick('الاشتراك بالعملات الرقمية فقط — USDT TRC20 / ERC20', 'Subscriptions via crypto only — USDT TRC20 / ERC20');
  String get statistics => _pick('الإحصائيات', 'Statistics');
  String get performanceLedger => _pick('دفتر أداء المتداول الشخصي', 'Personal Trader Performance Ledger');
  String get ledgerHint =>
      _pick('كل صفقة تسجلها تُحسب هنا تلقائيًا: صافي النقاط ونسبة النجاح وسلسلة الأرباح', 'Every trade you register is tracked: net pips, win rate and streak');
  String get netPips => _pick('صافي النقاط', 'Net pips');
  String get winRate => _pick('نسبة النجاح', 'Win rate');
  String get streak => _pick('سلسلة الأرباح', 'Streak');
  String get trades => _pick('الصفقات', 'Trades');
  String get wins => _pick('رابحة', 'Wins');
  String get losses => _pick('خاسرة', 'Losses');
  String get bestTrade => _pick('أفضل صفقة', 'Best trade');
  String get noLedgerYet => _pick('سجّل أول صفقة من بطاقة التوصية لتظهر هنا', 'Register your first trade from a signal card to see it here');
  String get logout => _pick('تسجيل الخروج', 'Log out');

  // ---- Settings ----
  String get settingsTitle => _pick('مركز الإشعارات والمظهر', 'Notifications & Theme');
  String get customAlerts => _pick('إشعارات مخصصة', 'Custom Alerts');
  String get notifyNewSignals => _pick('إشعارات التوصيات الجديدة', 'New Signals');
  String get notifyTpHits => _pick('إشعارات تحقيق الأهداف', 'TP Hits');
  String get notifyBreakEven => _pick('إشعارات التأمين والخروج الآمن', 'Break-Even & Safe Exits');
  String get notifyDailyReports => _pick('إشعارات التقارير اليومية', 'Daily Reports');
  String get notifyBroadcasts => _pick('إشعارات رسائل المحلل', 'Analyst Broadcasts');
  String get theme => _pick('المظهر', 'Theme');
  String get darkElegance => _pick('الوضع الليلي — ذهبي فاخر', 'Dark Elegance Mode');
  String get lightMode => _pick('الوضع النهاري', 'Light Mode');
  String get language => _pick('اللغة', 'Language');
  String get arabic => _pick('العربية (RTL)', 'Arabic (RTL)');
  String get english => _pick('English (LTR)', 'English (LTR)');
  String get saved => _pick('تم الحفظ', 'Saved');

  // ---- Errors / misc ----
  String get networkError => _pick('تعذر الاتصال بالخادم — تحقق من الشبكة', 'Cannot reach the server — check your connection');
  String get tierRequired => _pick('هذه التوصية تتطلب ترقية اشتراكك', 'Upgrade your subscription to view this signal');
  String get retry => _pick('إعادة المحاولة', 'Retry');
  String get loading => _pick('جارٍ التحميل...', 'Loading...');
  String get empty => _pick('لا بيانات', 'Nothing here yet');
  String get minutes => _pick('دقيقة', 'min');
  String get hours => _pick('ساعة', 'h');
  String get days => _pick('يوم', 'd');
  String get nextNews => _pick('أخبار أمريكية قادمة', 'Next USD events');
  String realtimeConnected(String id) =>
      _pick('البث المباشر متصل — معرّفك $id', 'Live channel connected — your ID $id');
  String pipsLabel(int pips) => pips >= 0 ? '+$pips ${_pick('نقاط', 'pips')}' : '$pips ${_pick('نقاط', 'pips')}';
}

class _AyzrDelegate extends LocalizationsDelegate<AppLocalizations> {
  const _AyzrDelegate();

  @override
  bool isSupported(Locale locale) =>
      ['ar', 'en'].any((code) => locale.languageCode.startsWith(code));

  @override
  Future<AppLocalizations> load(Locale locale) async => AppLocalizations(locale);

  @override
  bool shouldReload(_AyzrDelegate old) => false;
}

extension AppLocalizationsX on BuildContext {
  AppLocalizations get l10n => AppLocalizations.of(this);
}
