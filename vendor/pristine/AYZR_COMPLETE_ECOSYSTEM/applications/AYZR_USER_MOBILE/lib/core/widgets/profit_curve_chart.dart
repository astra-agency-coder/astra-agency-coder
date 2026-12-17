import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../data/models/common_models.dart';
import '../l10n/app_strings.dart';
import '../l10n/localization_controller.dart';
import '../theme/design_tokens.dart';
import '../utils/formatters.dart';

/// Neon-blue user profit curve (account page). Data = cumulative pips across
/// the user's recorded trades (oldest → newest) — no invented numbers; an
/// empty trade list renders nothing.
class ProfitCurveChart extends StatelessWidget {
  const ProfitCurveChart({super.key, required this.trades});

  final List<PastTrade> trades;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();

    if (trades.isEmpty) return const SizedBox.shrink();

    // Cumulative sum (oldest first) so the curve ends at the net result.
    final ordered = trades.reversed.toList();
    final points = <double>[0];
    for (final t in ordered) {
      points.add(points.last + t.pips.toDouble());
    }

    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.md),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        color: c.card,
        border: Border.all(color: c.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 30,
                height: 30,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(10),
                  color: c.primary.withValues(alpha: 0.14),
                  border: Border.all(color: c.primary.withValues(alpha: 0.5)),
                ),
                child:
                    Icon(Icons.show_chart_rounded, size: 16, color: c.cyan),
              ),
              const SizedBox(width: AyzrSpacing.sm),
              Expanded(
                child: Text(
                  l.t(S.userProfitCurve),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm + 0.5,
                      fontWeight: FontWeight.w700,
                      color: c.textPrimary),
                ),
              ),
              Directionality(
                textDirection: TextDirection.ltr,
                child: Text(
                  Formatters.pips(points.last),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm,
                      fontWeight: FontWeight.w800,
                      color: points.last >= 0 ? c.success : c.danger),
                ),
              ),
            ],
          ),
          const SizedBox(height: AyzrSpacing.md),
          SizedBox(
            key: const Key('profit-curve-paint'),
            height: 110,
            child: CustomPaint(
              painter: _NeonCurvePainter(
                points: points,
                lineColor: c.primary,
                glowColor: c.cyan,
                fillColorTop: c.primary.withValues(alpha: 0.28),
                fillColorBottom: c.primary.withValues(alpha: 0.0),
                gridColor: c.border,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _NeonCurvePainter extends CustomPainter {
  _NeonCurvePainter({
    required this.points,
    required this.lineColor,
    required this.glowColor,
    required this.fillColorTop,
    required this.fillColorBottom,
    required this.gridColor,
  });

  final List<double> points;
  final Color lineColor;
  final Color glowColor;
  final Color fillColorTop;
  final Color fillColorBottom;
  final Color gridColor;

  @override
  void paint(Canvas canvas, Size size) {
    // Horizontal grid lines.
    final grid = Paint()
      ..strokeWidth = 1
      ..color = gridColor;
    for (final dy in [size.height * 0.25, size.height * 0.5, size.height * 0.75]) {
      canvas.drawLine(Offset(0, dy), Offset(size.width, dy), grid);
    }

    double min = points.reduce((a, b) => a < b ? a : b);
    double max = points.reduce((a, b) => a > b ? a : b);
    if ((max - min).abs() < 1e-9) {
      max += 1;
      min -= 1;
    }
    double x(int i) => i / (points.length - 1) * size.width;
    double y(double v) =>
        size.height - ((v - min) / (max - min)) * (size.height - 16) - 8;

    final path = Path()..moveTo(x(0), y(points.first));
    for (var i = 1; i < points.length; i++) {
      // Smooth with midpoint cubics for the flowing curve look.
      final px = x(i - 1);
      final cx = x(i);
      final midX = (px + cx) / 2;
      path.cubicTo(midX, y(points[i - 1]), midX, y(points[i]), cx, y(points[i]));
    }

    // Soft fill under the curve.
    final fill = Path.from(path)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(
      fill,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [fillColorTop, fillColorBottom],
        ).createShader(Rect.fromLTWH(0, 0, size.width, size.height)),
    );

    // Glow pass then crisp line (neon effect).
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 5
        ..color = glowColor.withValues(alpha: 0.35)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6),
    );
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.2
        ..color = lineColor
        ..strokeCap = StrokeCap.round,
    );

    // End-point dot.
    final last = Offset(x(points.length - 1), y(points.last));
    canvas.drawCircle(last, 5,
        Paint()..color = lineColor.withValues(alpha: 0.30));
    canvas.drawCircle(last, 3, Paint()..color = lineColor);
  }

  @override
  bool shouldRepaint(covariant _NeonCurvePainter old) =>
      old.points.length != points.length;
}
