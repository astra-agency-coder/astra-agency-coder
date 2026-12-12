import 'package:flutter/material.dart';

import '../core/l10n/app_localizations.dart';
import '../core/theme/ayzr_theme.dart';
import '../core/utils/trading.dart';
import '../models/models.dart';

/// Smart Risk & Lot-Size Calculator drawer ("حاسبة اللوت والمخاطرة الفورية").
/// Slides up pre-filled with the signal's exact Entry/SL distance; the user
/// enters balance & risk % and instantly gets the recommended XAUUSD lot size.
Future<void> showLotCalculatorSheet(BuildContext context, Signal signal) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (context) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: LotCalculatorSheet(signal: signal),
    ),
  );
}

class LotCalculatorSheet extends StatefulWidget {
  const LotCalculatorSheet({super.key, required this.signal});

  final Signal signal;

  @override
  State<LotCalculatorSheet> createState() => _LotCalculatorSheetState();
}

class _LotCalculatorSheetState extends State<LotCalculatorSheet> {
  final _balanceCtrl = TextEditingController();
  final _riskCtrl = TextEditingController(text: '1');
  Map<String, double>? _result;
  double _selectedLot = 0;

  @override
  void dispose() {
    _balanceCtrl.dispose();
    _riskCtrl.dispose();
    super.dispose();
  }

  void _calculate() {
    final balance = double.tryParse(_balanceCtrl.text) ?? 0;
    final risk = double.tryParse(_riskCtrl.text) ?? 0;
    setState(() {
      _result = Trading.calculateLot(
        symbol: widget.signal.symbol,
        balance: balance,
        riskPercent: risk,
        entryPrice: widget.signal.entryPrice,
        slPrice: widget.signal.slPrice,
      );
      _selectedLot = _result?['lotSize'] ?? 0;
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    color: AyzrColors.gold.withValues(alpha: 0.12),
                    border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.5)),
                  ),
                  child: const Icon(Icons.calculate_rounded, color: AyzrColors.goldBright, size: 20),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    l.lotCalculator,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                ),
                Text(
                  '${widget.signal.symbol} • ${widget.signal.entryPrice.toStringAsFixed(2)} / ${widget.signal.slPrice.toStringAsFixed(2)}',
                  textDirection: TextDirection.ltr,
                  style: TextStyle(
                    fontSize: 11,
                    color: isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 18),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _balanceCtrl,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(hintText: l.accountBalance, prefixIcon: const Icon(Icons.account_balance_wallet_outlined, size: 18)),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: _riskCtrl,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(hintText: l.riskPercent, prefixIcon: const Icon(Icons.percent_rounded, size: 18)),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: AyzrColors.gold.withValues(alpha: 0.16),
                foregroundColor: AyzrColors.goldBright,
                side: BorderSide(color: AyzrColors.gold.withValues(alpha: 0.6)),
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
              onPressed: _calculate,
              child: Text(l.calculate, style: const TextStyle(fontWeight: FontWeight.w800)),
            ),
            if (_result != null) ...[
              const SizedBox(height: 18),
              _resultBox(context, l, isDark),
            ],
          ],
        ),
      ),
    );
  }

  Widget _resultBox(BuildContext context, AppLocalizations l, bool isDark) {
    final r = _result!;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        color: AyzrColors.emerald.withValues(alpha: 0.08),
        border: Border.all(color: AyzrColors.emerald.withValues(alpha: 0.45)),
      ),
      child: Column(
        children: [
          Text(
            l.recommendedLot,
            style: TextStyle(fontSize: 12, color: isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight),
          ),
          const SizedBox(height: 4),
          Text(
            r['lotSize']!.toStringAsFixed(2),
            textDirection: TextDirection.ltr,
            style: const TextStyle(
              fontSize: 34,
              fontWeight: FontWeight.w900,
              color: AyzrColors.emerald,
              height: 1.1,
            ),
          ),
          const SizedBox(height: 10),
          _kv(l.slDistance, '${r['slDistance']!.toStringAsFixed(2)} (${"+"}${r['slPips']!.round()} pips)'),
          _kv(l.riskAmount, '\$${r['riskAmount']!.toStringAsFixed(2)}'),
          _kv(l.lossAtSl, '\$${r['lossAtSl']!.toStringAsFixed(2)}'),
          const SizedBox(height: 8),
          TextButton(
            onPressed: () => Navigator.of(context).pop(_selectedLot),
            child: Text(
              l.useThisLot,
              style: const TextStyle(color: AyzrColors.goldBright, fontWeight: FontWeight.w800),
            ),
          ),
        ],
      ),
    );
  }

  Widget _kv(String k, String v) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(k, style: const TextStyle(fontSize: 12.5)),
          Text(
            v,
            textDirection: TextDirection.ltr,
            style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AyzrColors.goldBright),
          ),
        ],
      ),
    );
  }
}
