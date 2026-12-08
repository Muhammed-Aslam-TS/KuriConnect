import 'dart:math' as math;
import 'package:material_ui/material_ui.dart';
import '../config/app_theme.dart';
import '../models/lucky_draw_models.dart';

/// Pure deterministic rotation math ensuring the wheel visually lands on
/// the server-selected [winnerIndex] under the top pointer (-pi / 2).
class WheelMath {
  WheelMath._();

  static const double twoPi = 2 * math.pi;
  static const double topPointerAngle = -math.pi / 2;

  static double normalizeAngle(double angle) {
    final mod = angle % twoPi;
    return mod < 0 ? mod + twoPi : mod;
  }

  /// Computes the final clockwise rotation (radians) starting from [startRotation]
  /// so segment [winnerIndex] out of [segmentCount] stops dead-center under the top pointer
  /// after [fullSpins] complete revolutions.
  static double calculateTargetRotation({
    required double startRotation,
    required int winnerIndex,
    required int segmentCount,
    int fullSpins = 6,
  }) {
    if (segmentCount <= 0) return startRotation;
    final clampedIndex = winnerIndex.clamp(0, segmentCount - 1);
    final sweep = twoPi / segmentCount;
    final segmentLocalCenter = (clampedIndex + 0.5) * sweep;

    // We need: segmentLocalCenter + targetRotation ≡ topPointerAngle (mod 2*pi)
    final desiredMod = normalizeAngle(topPointerAngle - segmentLocalCenter);
    final currentMod = normalizeAngle(startRotation);
    final delta = normalizeAngle(desiredMod - currentMod);

    return startRotation + (fullSpins * twoPi) + delta;
  }
}

class LuckyDrawWheel extends StatelessWidget {
  final List<LuckyDrawParticipant> participants;
  final double rotationRadians;
  final double size;

  const LuckyDrawWheel({
    super.key,
    required this.participants,
    required this.rotationRadians,
    this.size = 320,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size + 26,
      child: Stack(
        alignment: Alignment.topCenter,
        children: [
          // Circular Wheel Canvas
          Positioned(
            top: 20,
            child: Container(
              width: size,
              height: size,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: KuriColors.primaryGreen.withValues(alpha: 0.18),
                    blurRadius: 24,
                    offset: const Offset(0, 10),
                  ),
                ],
              ),
              child: CustomPaint(
                size: Size(size, size),
                painter: _WheelPainter(
                  participants: participants,
                  rotationRadians: rotationRadians,
                ),
              ),
            ),
          ),

          // Fixed Top Pointer
          Positioned(
            top: 0,
            child: CustomPaint(
              size: const Size(36, 36),
              painter: _PointerPainter(),
            ),
          ),
        ],
      ),
    );
  }
}

class _WheelPainter extends CustomPainter {
  final List<LuckyDrawParticipant> participants;
  final double rotationRadians;

  _WheelPainter({
    required this.participants,
    required this.rotationRadians,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final outerRadius = math.min(size.width, size.height) / 2;
    final wheelRadius = outerRadius - 12;

    // Outer deep-green bezel
    final bezelPaint = Paint()
      ..color = KuriColors.primaryGreen
      ..style = PaintingStyle.fill;
    canvas.drawCircle(center, outerRadius, bezelPaint);

    // Subtle white inner ring
    final ringPaint = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5;
    canvas.drawCircle(center, wheelRadius + 1, ringPaint);

    // Bezel tick dots
    const tickCount = 24;
    final tickPaint = Paint()..color = KuriColors.lightGreen;
    for (int t = 0; t < tickCount; t++) {
      final angle = (t / tickCount) * WheelMath.twoPi + rotationRadians;
      final tickPos = Offset(
        center.dx + (outerRadius - 6) * math.cos(angle),
        center.dy + (outerRadius - 6) * math.sin(angle),
      );
      canvas.drawCircle(tickPos, 2.2, tickPaint);
    }

    if (participants.isEmpty) {
      final emptyPaint = Paint()..color = KuriColors.lightGreen;
      canvas.drawCircle(center, wheelRadius, emptyPaint);
      return;
    }

    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.rotate(rotationRadians);

    final count = participants.length;
    final sweep = WheelMath.twoPi / count;
    final rect = Rect.fromCircle(center: Offset.zero, radius: wheelRadius);

    final borderPaint = Paint()
      ..color = KuriColors.border
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;

    for (int i = 0; i < count; i++) {
      final startAngle = i * sweep;
      final colors = _segmentColors(i, count);

      final slicePaint = Paint()
        ..color = colors.fill
        ..style = PaintingStyle.fill;
      canvas.drawArc(rect, startAngle, sweep, true, slicePaint);
      canvas.drawArc(rect, startAngle, sweep, true, borderPaint);

      // Draw segment label radially
      canvas.save();
      canvas.rotate(startAngle + sweep / 2);

      final participant = participants[i];
      final label = count <= 12
          ? '${participant.memberNumber} · ${_truncate(participant.fullName, 11)}'
          : participant.memberNumber;

      final textPainter = TextPainter(
        text: TextSpan(
          text: label,
          style: TextStyle(
            color: colors.text,
            fontSize: count > 20 ? 10 : (count > 12 ? 11.5 : 12.5),
            fontWeight: FontWeight.w700,
          ),
        ),
        textDirection: TextDirection.ltr,
        maxLines: 1,
      )..layout(maxWidth: wheelRadius * 0.64);

      textPainter.paint(
        canvas,
        Offset(wheelRadius * 0.30, -textPainter.height / 2),
      );
      canvas.restore();
    }

    canvas.restore();

    // Center hub
    final hubOuter = Paint()..color = Colors.white;
    final hubInner = Paint()..color = KuriColors.primaryGreen;
    canvas.drawCircle(center, 26, hubOuter);
    canvas.drawCircle(center, 20, hubInner);

    final hubText = TextPainter(
      text: const TextSpan(
        text: 'KC',
        style: TextStyle(
          color: Colors.white,
          fontSize: 12,
          fontWeight: FontWeight.w900,
          letterSpacing: 0.8,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    hubText.paint(
      canvas,
      Offset(center.dx - hubText.width / 2, center.dy - hubText.height / 2),
    );
  }

  _SegmentPalette _segmentColors(int index, int count) {
    if (count.isOdd && count >= 3 && index == count - 1) {
      return const _SegmentPalette(
        fill: KuriColors.emerald,
        text: Colors.white,
      );
    }
    switch (index % 4) {
      case 0:
        return const _SegmentPalette(
          fill: KuriColors.primaryGreen,
          text: Colors.white,
        );
      case 1:
        return const _SegmentPalette(
          fill: Colors.white,
          text: KuriColors.primaryText,
        );
      case 2:
        return const _SegmentPalette(
          fill: KuriColors.secondaryGreen,
          text: Colors.white,
        );
      default:
        return const _SegmentPalette(
          fill: KuriColors.lightGreen,
          text: KuriColors.primaryGreen,
        );
    }
  }

  String _truncate(String input, int maxLen) {
    if (input.length <= maxLen) return input;
    return '${input.substring(0, maxLen - 1)}…';
  }

  @override
  bool shouldRepaint(covariant _WheelPainter oldDelegate) {
    return oldDelegate.rotationRadians != rotationRadians ||
        oldDelegate.participants != participants;
  }
}

class _SegmentPalette {
  final Color fill;
  final Color text;
  const _SegmentPalette({required this.fill, required this.text});
}

class _PointerPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(size.width / 2, size.height)
      ..lineTo(4, 4)
      ..lineTo(size.width - 4, 4)
      ..close();

    canvas.drawShadow(path, Colors.black.withValues(alpha: 0.35), 4, false);

    final fillPaint = Paint()
      ..color = KuriColors.emerald
      ..style = PaintingStyle.fill;
    final strokePaint = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5;

    canvas.drawPath(path, fillPaint);
    canvas.drawPath(path, strokePaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
