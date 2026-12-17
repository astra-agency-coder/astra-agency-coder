import 'package:flutter/foundation.dart';

import '../../core/state/phase.dart';
import '../../data/repositories/repositories.dart';

/// مركز المساعدة: أسئلة شائعة من CMS + قنوات الدعم + إخلاء المسؤولية.
/// لا يُخترع محتوى محلياً — كل شيء من الباكند، وعند غيابه تظهر حالة فارغة صريحة.
class HelpController extends ChangeNotifier {
  HelpController(this._help);

  final HelpRepository _help;

  Phase phase = Phase.loading;
  List<Map<String, dynamic>> faq = const [];
  List<Map<String, dynamic>> channels = const [];
  String disclaimer = '';

  Future<void> load(String lang) async {
    phase = Phase.loading;
    notifyListeners();
    try {
      final results = await Future.wait<Object>([
        _help.faq(lang),
        _help.channels(),
        _help.disclaimer(lang),
      ]);
      faq = results[0] as List<Map<String, dynamic>>;
      channels = results[1] as List<Map<String, dynamic>>;
      disclaimer = results[2] as String;
      phase = Phase.ready;
    } catch (_) {
      phase = Phase.error;
    }
    notifyListeners();
  }
}
