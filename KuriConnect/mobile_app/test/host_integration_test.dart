import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kuriconnect_host/main.dart';
import 'package:kuriconnect_host/services/api_client.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('Host app blocks non-CHITTY_HOST login and runs end-to-end Lucky Draw flow',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    bool drawExecuted = false;

    final mockHttp = MockClient((request) async {
      final path = request.url.path;

      if (path.endsWith('/auth/login')) {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        if (body['email'] == 'admin@kuriconnect.local') {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': {
                'user': {
                  '_id': 'u-admin',
                  'email': 'admin@kuriconnect.local',
                  'phone': '+919000000001',
                  'fullName': 'Super Admin',
                  'role': 'SUPER_ADMIN',
                  'status': 'ACTIVE',
                },
                'tokens': {'accessToken': 'a', 'refreshToken': 'r'},
              },
            }),
            200,
          );
        }

        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'user': {
                '_id': 'u-host',
                'email': 'host@kuriconnect.local',
                'phone': '+919876543210',
                'fullName': 'Green Crest Host',
                'role': 'CHITTY_HOST',
                'status': 'ACTIVE',
                'hostProfile': {
                  'businessName': 'Green Crest Chits',
                  'jurisdiction': 'IN-KL',
                  'kycStatus': 'VERIFIED',
                },
              },
              'tokens': {
                'accessToken': 'host-access-jwt',
                'refreshToken': 'host-refresh-token',
              },
            },
          }),
          200,
        );
      }

      if (path.endsWith('/host/overview')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'kpis': {
                'totalSchemes': 1,
                'activeSchemes': 1,
                'pendingComplianceSchemes': 0,
                'totalMembers': 2,
                'totalPortfolioValue': '100000.00',
                'totalCollected': '20000.00',
              },
              'cycleTrend': [
                {
                  'cycleNumber': 1,
                  'label': 'C1',
                  'collected': 20000,
                  'expected': 20000,
                },
              ],
            },
          }),
          200,
        );
      }

      if (path.endsWith('/host/schemes')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'schemes': [
                {
                  '_id': 'scheme-1',
                  'schemeCode': 'KC-DRAW-01',
                  'title': 'Emerald Lucky Kuri',
                  'mode': 'DRAW',
                  'jurisdiction': 'IN-KL',
                  'totalValue': '100000.00',
                  'memberCapacity': 10,
                  'totalCycles': 10,
                  'currentCycle': 1,
                  'installmentAmount': '10000.00',
                  'commissionPercent': '5.00',
                  'complianceStatus': 'APPROVED',
                  'liveOperationsEnabled': true,
                  'status': 'ACTIVE',
                  'rules': {
                    'allowDuplicateWinners': false,
                    'requireZeroArrears': true,
                    'prizeCalculationFormula': 'FIXED_POOL',
                  },
                }
              ],
            },
          }),
          200,
        );
      }

      if (path.endsWith('/host/reference-data')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {'jurisdictions': [], 'templates': []},
          }),
          200,
        );
      }

      final drawSessionJson = {
        '_id': 'draw-1',
        'drawSessionId': 'DRW-20261208-AA11BB',
        'cycleNumber': 1,
        'status': 'FINALIZED',
        'participantSnapshot': [
          {
            'memberId': 'm-1',
            'memberNumber': 'M-001',
            'fullName': 'Aisha Khan',
            'eligibilityReason': 'ELIGIBLE',
            'wheelIndex': 0,
          },
          {
            'memberId': 'm-2',
            'memberNumber': 'M-002',
            'fullName': 'Dev Nair',
            'eligibilityReason': 'ELIGIBLE',
            'wheelIndex': 1,
          },
        ],
        'winner': {
          'memberId': 'm-2',
          'memberNumber': 'M-002',
          'fullName': 'Dev Nair',
          'wheelIndex': 1,
          'prizeAmount': '95000.00',
        },
        'verificationHash': 'b' * 64,
        'finalizedAt': '2026-12-08T08:00:00.000Z',
        'isImmutable': true,
      };

      if (path.endsWith('/lucky-draw/eligible-members')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'cycleNumber': 1,
              'alreadyFinalizedDraw': drawExecuted ? drawSessionJson : null,
              'eligibleMembers': drawSessionJson['participantSnapshot'],
              'excludedMembers': [],
            },
          }),
          200,
        );
      }

      if (path.endsWith('/lucky-draw/history')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {'drawSessions': drawExecuted ? [drawSessionJson] : []},
          }),
          200,
        );
      }

      if (path.endsWith('/lucky-draw/execute')) {
        drawExecuted = true;
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {'drawSession': drawSessionJson, 'idempotentReplay': false},
          }),
          201,
        );
      }

      if (path.endsWith('/lucky-draw/verify/DRW-20261208-AA11BB')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {'verified': true},
          }),
          200,
        );
      }

      return http.Response(jsonEncode({'success': false}), 404);
    });

    final client = ApiClient(httpClient: mockHttp);
    await tester.pumpWidget(KuriConnectHostApp(apiClient: client));
    await tester.pumpAndSettle();

    // 1. Non-CHITTY_HOST login must be blocked
    await tester.enterText(
      find.widgetWithText(TextField, 'Host Email'),
      'admin@kuriconnect.local',
    );
    await tester.enterText(
      find.widgetWithText(TextField, 'Password'),
      'Secret!2026',
    );
    await tester.tap(find.text('Sign In as Chitty Host'));
    await tester.pumpAndSettle();
    expect(
      find.text('Only Chitty Host accounts may sign in to this mobile application.'),
      findsOneWidget,
    );

    // 2. Valid Chitty Host login
    await tester.enterText(
      find.widgetWithText(TextField, 'Host Email'),
      'host@kuriconnect.local',
    );
    await tester.ensureVisible(find.text('Sign In as Chitty Host'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sign In as Chitty Host'));
    await tester.pumpAndSettle();

    expect(find.text('Hello, Green Crest Host!'), findsOneWidget);
    expect(find.text('₹100000.00'), findsOneWidget);

    // 3. Open Lucky Draw tab & execute server-side draw
    await tester.tap(find.text('Lucky Draw').last);
    await tester.pumpAndSettle();

    expect(find.text('Start Draw'), findsOneWidget);
    await tester.ensureVisible(find.text('Start Draw'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Start Draw'));
    await tester.pump();
    // Advance through the 5200ms wheel animation
    await tester.pump(const Duration(milliseconds: 5500));
    await tester.pumpAndSettle();

    // 4. Winner Announcement Screen shows server-selected winner
    expect(find.text('Draw Winner Announcement'), findsOneWidget);
    expect(find.text('Dev Nair'), findsOneWidget);
    expect(find.text('₹95000.00'), findsOneWidget);

    // 5. Verify integrity button calls server verification endpoint
    await tester.ensureVisible(find.text('Verify Integrity'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Verify Integrity'));
    await tester.pumpAndSettle();
    expect(
      find.text('Cryptographic SHA-256 hash & audit chain verified.'),
      findsOneWidget,
    );
  });
}
