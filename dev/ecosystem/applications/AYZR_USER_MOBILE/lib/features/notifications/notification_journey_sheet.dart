import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/notifications/push_service.dart';

///رحلة طلب إذن الإشعارات (المواصفة قسم 12):
/// 1) شرح بسيط وجميل للفائدة 2) طلب الإذن الرسمي 3) تسجيل الحالة
/// 4) تسجيل الجهاز لدى Backend 5) عند الرفض: مسار إعادة التفعيل دون تعطيل التطبيق.
/// تُعرض مرة واحدة عند أول دخول للقشرة (flag محلي + الحالة تُسجل دائماً في الخادم عبر /api/v1/devices).
class NotificationJourneySheet extends StatefulWidget {
  const NotificationJourneySheet({super.key, required this.onDone});
  final VoidCallback onDone;

  @override
  State<NotificationJourneySheet> createState() => _NotificationJourneySheetState();
}

class _NotificationJourneySheetState extends State<NotificationJourneySheet> {
  bool _busy = false;
  PermissionOutcome? _outcome;

  @override
  Widget build(BuildContext context) {
    final ar = Localizations.localeOf(context).languageCode == 'ar';
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 20, 24, 28),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const SizedBox(height: 4),
          Icon(_iconFor(_outcome),
              size: 64, color: Theme.of(context).colorScheme.primary),
          const SizedBox(height: 14),
          Text(
            ar ? _titleAr(_outcome) : _titleEn(_outcome),
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const SizedBox(height: 12),
          Text(
            _outcome == null
                ? (ar
                    ? 'اسمح بالإشعارات لتصلك التوصيات الجديدة وتحديثات صفقاتك (TP1، التأمين، وقف الخسارة) أولاً بأول — حتى عندما يكون التطبيق مغلفاً أو في الخلفية.'
                    : 'Allow notifications to receive new recommendations and trade updates (TP1, securing, stop-loss) as soon as they happen — even when the app is closed or in the background.')
                : _outcomeDetail(_outcome!, ar),
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 22),
          FilledButton(
            onPressed: _busy ? null : _continue,
            child: _busy
                ? const SizedBox(
                    width: 22, height: 22,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : Text(ar
                    ? (_outcome == PermissionOutcome.denied ? 'كيف أفعّلها لاحقاً؟' : 'السماح بالإشعارات')
                    : (_outcome == PermissionOutcome.denied ? 'How to enable later' : 'Allow notifications')),
          ),
          const SizedBox(height: 8),
          TextButton(
            onPressed: _finish,
            child: Text(ar ? 'لاحقاً' : 'Later'),
          ),
          SizedBox(height: MediaQuery.of(context).padding.bottom),
        ],
      ),
    );
  }

  Future<void> _continue() async {
    if (_outcome == PermissionOutcome.denied) {
      await PushService.instance.openSystemSettings();
      await _finish();
      return;
    }
    setState(() => _busy = true);
    final outcome = await PushService.instance.requestPermissionAndRegister();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('ayzr_notif_permission_state', outcome.name);
    setState(() {
      _busy = false;
      _outcome = outcome;
    });
    if (outcome == PermissionOutcome.grantedRegistered ||
        outcome == PermissionOutcome.unavailable) _finish();
    // denied / grantedRegisterFailed تبقي الورقة مفتوحة لعرض التالي
  }

  Future<void> _finish() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('ayzr_notif_journey_v1_done', true);
    if (mounted) widget.onDone();
  }

  IconData _iconFor(PermissionOutcome? o) {
    if (o == PermissionOutcome.denied) return Icons.notifications_off_outlined;
    if (o == PermissionOutcome.grantedRegistered) return Icons.notifications_active_outlined;
    return Icons.notifications_outlined;
  }

  String _titleAr(PermissionOutcome? o) => switch (o) {
        PermissionOutcome.denied => 'الإشعارات معطلة',
        PermissionOutcome.grantedRegistered => 'تم تفعيل الإشعارات',
        _ => 'لا تفوّت أي توصية',
      };
  String _titleEn(PermissionOutcome? o) => switch (o) {
        PermissionOutcome.denied => 'Notifications are off',
        PermissionOutcome.grantedRegistered => 'Notifications enabled',
        _ => 'Never miss a recommendation',
      };
  String _outcomeDetail(PermissionOutcome o, bool ar) => switch (o) {
        PermissionOutcome.denied => ar
            ? 'لا مشكلة — يمكنك تفعيلها في أي وقت من إعدادات النظام: الإعدادات ← التطبيقات ← AYZR ← الإشعارات. صندوق الإشعارات داخل التطبيق يعمل دائماً.'
            : 'You can enable them anytime: System Settings → Apps → AYZR → Notifications. The in-app inbox always works.',
        PermissionOutcome.grantedRegisterFailed => ar
            ? 'تم منح الإذن وسيكتمل تسجيل الجهاز تلقائياً عند توفر الاتصال.'
            : 'Permission granted; device registration will complete when connected.',
        _ => ar ? 'جارٍ…' : 'Working…',
      };
}

/// تُعرض مرة واحدة عند أول دخول للقشرة — لا تكرار في كل تشغيل (المواصفة 12).
class ShellWithNotificationJourney extends StatefulWidget {
  const ShellWithNotificationJourney({super.key, required this.child});
  final Widget child;

  @override
  State<ShellWithNotificationJourney> createState() => _ShellWithNotificationJourneyState();
}

class _ShellWithNotificationJourneyState extends State<ShellWithNotificationJourney> {
  bool? _showJourney;

  @override
  void initState() {
    super.initState();
    SharedPreferences.getInstance().then((p) {
      if (!mounted) return;
      setState(() => _showJourney = !(p.getBool('ayzr_notif_journey_v1_done') ?? false));
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_showJourney != true) return widget.child;
    return Stack(
      children: [
        widget.child,
        Positioned.fill(
          child: ColoredBox(
            color: Colors.black54,
            child: Center(
              child: Card(
                margin: const EdgeInsets.symmetric(horizontal: 24),
                child: NotificationJourneySheet(onDone: () => setState(() => _showJourney = false)),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
