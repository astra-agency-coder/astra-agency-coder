/// حارس إجراءات التوصية — دلالات النطاق الرسمية من الاختبار المرجعي
/// (test/signal_guard_test.dart): لا قفز بين الأهداف، الحالات النهائية
/// تعطّل كل شيء، ومفاتيح أخطاء التحقق كما وثّقتها الشاشات.
library;

import 'models.dart';

/// الإجراءات المتاحة على التوصية من أدوات المحلل.
enum SignalAction {
  hitTp1,
  hitTp2,
  hitTp3,
  secureTrade,
  editTargets,
  hitSl,
  closeManual,
  boostCounters;
}

class SignalActionGuard {
  SignalActionGuard._();

  /// الإجراءات المسموحة لكل حالة — لا قفز بين الأهداف (active→TP1 فقط،
  /// tp1→TP2 فقط…) والحالات النهائية تعطّل كل شيء (A06).
  static List<SignalAction> allowed(RecommendationStatus status) {
    switch (status) {
      case RecommendationStatus.active:
        return [
          SignalAction.hitTp1,
          SignalAction.secureTrade,
          SignalAction.editTargets,
          SignalAction.hitSl,
          SignalAction.closeManual,
          SignalAction.boostCounters,
        ];
      case RecommendationStatus.tp1Hit:
        return [
          SignalAction.hitTp2,
          SignalAction.secureTrade,
          SignalAction.editTargets,
          SignalAction.hitSl,
          SignalAction.closeManual,
          SignalAction.boostCounters,
        ];
      case RecommendationStatus.tp2Hit:
        return [
          SignalAction.hitTp3,
          SignalAction.secureTrade,
          SignalAction.editTargets,
          SignalAction.hitSl,
          SignalAction.closeManual,
          SignalAction.boostCounters,
        ];
      case RecommendationStatus.tp3Completed:
      case RecommendationStatus.slHit:
      case RecommendationStatus.closedManual:
      case RecommendationStatus.beHit:
        return const [];
      case RecommendationStatus.beSecured:
        return [
          SignalAction.hitSl, // ضرب SL بعد التأمين = مخرج آمن be_hit
          SignalAction.closeManual,
        ];
    }
  }

  /// هل الإجراء مسموح منطقياً لهذه الحالة؟ (بوابة المتحكم)
  static bool can(RecommendationStatus status, SignalAction action) =>
      allowed(status).contains(action);

  /// الحالة المتوقعة بعد الإجراء (عرض فوري — الخادم مصدر الحقيقة النهائي).
  static RecommendationStatus apply(
      RecommendationStatus status, SignalAction action) {
    switch (action) {
      case SignalAction.hitTp1:
        return RecommendationStatus.tp1Hit;
      case SignalAction.hitTp2:
        return RecommendationStatus.tp2Hit;
      case SignalAction.hitTp3:
        return RecommendationStatus.tp3Completed;
      case SignalAction.secureTrade:
        return RecommendationStatus.beSecured;
      case SignalAction.hitSl:
        return status == RecommendationStatus.beSecured
            ? RecommendationStatus.beHit
            : RecommendationStatus.slHit;
      case SignalAction.closeManual:
        return RecommendationStatus.closedManual;
      case SignalAction.editTargets:
      case SignalAction.boostCounters:
        return status;
    }
  }

  /// ترتيب الانتقال المنطقي: الهدف التالي فقط (لا قفز)، والإجراءات
  /// غير الحالة مسموحة، والنهائي لا يقبل شيئاً.
  static bool isLogicalTransition(
      RecommendationStatus status, SignalAction action) {
    if (action == SignalAction.hitTp2) {
      return status == RecommendationStatus.tp1Hit;
    }
    if (action == SignalAction.hitTp1) {
      return status == RecommendationStatus.active;
    }
    if (action == SignalAction.hitTp3) {
      return status == RecommendationStatus.tp2Hit;
    }
    if (status == RecommendationStatus.tp3Completed ||
        status == RecommendationStatus.slHit ||
        status == RecommendationStatus.closedManual ||
        status == RecommendationStatus.beHit) {
      return false;
    }
    return true;
  }
}

/// مدقق الأرقام — BUY/SELL price-order rules (A02) بمفاتيح الشاشات الرسمية.
class SignalValidator {
  SignalValidator._();

  static String? validate({
    required TradeDirection direction,
    double? entry,
    double? tp1,
    double? tp2,
    double? tp3,
    double? stopLoss,
    double? sl,
  }) {
    final slv = sl ?? stopLoss;
    if (entry == null) return 'valEntryRequired';
    if (tp1 == null) return 'valTp1Required';
    if (slv == null) return 'valSlRequired';
    if (direction == TradeDirection.buy) {
      if (slv >= entry) return 'valBuySlBelowEntry';
      if (tp1 <= entry) return 'valBuyTp1AboveEntry';
      if (tp2 != null && tp2 <= tp1) return 'valBuyTp2AboveTp1';
      if (tp3 != null && tp2 != null && tp3 <= tp2) return 'valBuyTp3AboveTp2';
    } else {
      if (slv <= entry) return 'valSellSlAboveEntry';
      if (tp1 >= entry) return 'valSellTp1BelowEntry';
      if (tp2 != null && tp2 >= tp1) return 'valSellTp2BelowTp1';
      if (tp3 != null && tp2 != null && tp3 >= tp2) return 'valSellTp3BelowTp2';
    }
    return null;
  }
}
