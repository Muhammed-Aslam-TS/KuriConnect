import 'package:flutter_test/flutter_test.dart';
import 'package:kuriconnect_host/config/app_theme.dart';
import 'package:kuriconnect_host/models/host_models.dart';
import 'package:kuriconnect_host/models/lucky_draw_models.dart';
import 'package:kuriconnect_host/providers/lucky_draw_provider.dart';
import 'package:kuriconnect_host/screens/winner_announcement_screen.dart';
import 'package:kuriconnect_host/services/api_client.dart';
import 'package:kuriconnect_host/widgets/lucky_draw_wheel.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

void main() {
  test('WheelMath deterministically aligns every winnerIndex under top pointer', () {
    for (final count in [2, 3, 5, 8, 12, 25]) {
      final sweep = WheelMath.twoPi / count;
      for (int winnerIndex = 0; winnerIndex < count; winnerIndex++) {
        for (final start in [0.0, 0.75, 3.14, 5.9]) {
          final target = WheelMath.calculateTargetRotation(
            startRotation: start,
            winnerIndex: winnerIndex,
            segmentCount: count,
            fullSpins: 6,
          );

          expect(target, greaterThanOrEqualTo(start + 6 * WheelMath.twoPi - 1e-9));

          final localCenter = (winnerIndex + 0.5) * sweep;
          final finalScreenAngle = WheelMath.normalizeAngle(localCenter + target);
          final expectedPointer = WheelMath.normalizeAngle(WheelMath.topPointerAngle);

          expect(
            (finalScreenAngle - expectedPointer).abs(),
            lessThan(1e-9),
            reason: 'count=$count winner=$winnerIndex start=$start',
          );
        }
      }
    }
  });

  testWidgets('LuckyDrawWheel and WinnerAnnouncementScreen render Green & White UI',
      (tester) async {
    final participants = [
      LuckyDrawParticipant(
        memberId: '1',
        memberNumber: 'M-001',
        fullName: 'Aisha Khan',
        eligibilityReason: 'ELIGIBLE',
        wheelIndex: 0,
      ),
      LuckyDrawParticipant(
        memberId: '2',
        memberNumber: 'M-002',
        fullName: 'Dev Nair',
        eligibilityReason: 'ELIGIBLE',
        wheelIndex: 1,
      ),
      LuckyDrawParticipant(
        memberId: '3',
        memberNumber: 'M-003',
        fullName: 'Sara Thomas',
        eligibilityReason: 'ELIGIBLE',
        wheelIndex: 2,
      ),
    ];

    await tester.pumpWidget(
      MaterialApp(
        theme: KuriTheme.light(),
        home: Scaffold(
          body: Center(
            child: LuckyDrawWheel(
              participants: participants,
              rotationRadians: 0.4,
            ),
          ),
        ),
      ),
    );
    expect(find.byType(LuckyDrawWheel), findsOneWidget);

    final scheme = SchemeModel(
      id: 's1',
      schemeCode: 'KC-DRAW-01',
      title: 'Emerald Monthly Kuri',
      mode: 'DRAW',
      jurisdiction: 'IN-KL',
      totalValue: '100000.00',
      memberCapacity: 10,
      totalCycles: 10,
      currentCycle: 1,
      installmentAmount: '10000.00',
      commissionPercent: '5.00',
      complianceStatus: 'APPROVED',
      liveOperationsEnabled: true,
      status: 'ACTIVE',
      allowDuplicateWinners: false,
      requireZeroArrears: true,
      prizeCalculationFormula: 'FIXED_POOL',
    );

    final session = DrawSessionModel(
      id: 'd1',
      drawSessionId: 'DRW-20261208-AA11BB',
      cycleNumber: 1,
      status: 'FINALIZED',
      participantSnapshot: participants,
      winner: DrawWinnerModel(
        memberId: '2',
        memberNumber: 'M-002',
        fullName: 'Dev Nair',
        wheelIndex: 1,
        prizeAmount: '95000.00',
      ),
      verificationHash: 'a' * 64,
      finalizedAt: DateTime.utc(2026, 12, 8, 8, 10),
      isImmutable: true,
    );

    await tester.pumpWidget(
      ChangeNotifierProvider(
        create: (_) => LuckyDrawProvider(apiClient: ApiClient()),
        child: MaterialApp(
          theme: KuriTheme.light(),
          home: WinnerAnnouncementScreen(scheme: scheme, drawSession: session),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Dev Nair'), findsOneWidget);
    expect(find.text('₹95000.00'), findsOneWidget);
    expect(find.text('DRW-20261208-AA11BB'), findsOneWidget);
    expect(find.text('Verify Integrity'), findsOneWidget);
  });
}
