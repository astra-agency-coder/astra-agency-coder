import 'package:flutter_test/flutter_test.dart';

import 'package:ayzr_user_app/core/state/phase.dart';
import 'package:ayzr_user_app/data/repositories/repositories.dart';
import 'package:ayzr_user_app/features/help/help_controller.dart';

Map<String, dynamic> _faqItem(String lang) => {
      'q': lang == 'ar' ? 'كيف أشترك؟' : 'How do I subscribe?',
      'a': lang == 'ar' ? 'من صفحة الاشتراكات.' : 'From the subscriptions page.',
    };

void main() {
  group('HelpController', () {
    test('phase transitions loading → ready with backend content', () async {
      final repo = _StubHelpRepository(
        faqItems: [_faqItem('ar')],
        channelItems: [
          {'kind': 'telegram', 'label': 'Telegram', 'url': 'https://t.me/ayzr'},
        ],
        disclaimerText: 'إخلاء مسؤولية',
      );
      final c = HelpController(repo);

      expect(c.phase, Phase.loading);
      final future = c.load('ar');
      expect(c.phase, Phase.loading, reason: 'يبدأ بحالة تحميل');
      await future;

      expect(c.phase, Phase.ready);
      expect(c.faq, hasLength(1));
      expect(c.faq.first['q'], 'كيف أشترك؟');
      expect(c.channels, hasLength(1));
      expect(c.disclaimer, 'إخلاء مسؤولية');
    });

    test('empty backend yields ready with empty lists (no invented content)',
        () async {
      final c = HelpController(_StubHelpRepository(
        faqItems: const [],
        channelItems: const [],
        disclaimerText: '',
      ));
      await c.load('en');

      expect(c.phase, Phase.ready);
      expect(c.faq, isEmpty);
      expect(c.channels, isEmpty);
      expect(c.disclaimer, '');
    });

    test('backend failure surfaces error phase, not stale content', () async {
      final c = HelpController(_StubHelpRepository(fail: true));
      await c.load('en');
      expect(c.phase, Phase.error);
    });

    test('reload recovers after a failure', () async {
      final repo = _StubHelpRepository(fail: true);
      final c = HelpController(repo);
      await c.load('en');
      expect(c.phase, Phase.error);

      repo.fail = false;
      repo.faqItems = [_faqItem('en')];
      await c.load('en');
      expect(c.phase, Phase.ready);
      expect(c.faq, hasLength(1));
    });

    test('language is forwarded to the repository', () async {
      final repo = _StubHelpRepository();
      final c = HelpController(repo);
      await c.load('tr');
      expect(repo.lastLang, 'tr');
    });
  });
}

class _StubHelpRepository implements HelpRepository {
  _StubHelpRepository({
    this.faqItems = const [],
    this.channelItems = const [],
    this.disclaimerText = '',
    this.fail = false,
  });

  List<Map<String, dynamic>> faqItems;
  List<Map<String, dynamic>> channelItems;
  String disclaimerText;
  bool fail;
  String? lastLang;

  @override
  Future<List<Map<String, dynamic>>> faq(String lang) async {
    lastLang = lang;
    if (fail) throw Exception('network');
    return faqItems;
  }

  @override
  Future<List<Map<String, dynamic>>> channels() async {
    if (fail) throw Exception('network');
    return channelItems;
  }

  @override
  Future<String> disclaimer(String lang) async {
    if (fail) throw Exception('network');
    return disclaimerText;
  }

}
