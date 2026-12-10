import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kuriconnect_host/config/app_theme.dart';
import 'package:kuriconnect_host/main.dart';
import 'package:kuriconnect_host/providers/host_provider.dart';
import 'package:kuriconnect_host/screens/premium_plans_screen.dart';
import 'package:kuriconnect_host/screens/schemes_screen.dart';
import 'package:kuriconnect_host/services/api_client.dart';
import 'package:kuriconnect_host/services/razorpay_checkout_service.dart';
import 'package:kuriconnect_host/utils/validators.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class FakeRazorpayGateway implements RazorpayGateway {
  RazorpayOrderPayload? lastOrder;

  @override
  Future<RazorpaySuccessResult> openCheckout(RazorpayOrderPayload order) async {
    lastOrder = order;
    return RazorpaySuccessResult(
      orderId: order.orderId,
      paymentId: 'pay_FakeFlutter_999',
      signature: 'fake_hmac_sig_999',
    );
  }
}

void main() {
  test('AuthFormValidators validates login and registration fields strictly', () {
    expect(AuthFormValidators.validateEmail(''), isNotNull);
    expect(AuthFormValidators.validateEmail('not-an-email'), isNotNull);
    expect(AuthFormValidators.validateEmail('host@kuriconnect.local'), isNull);

    expect(AuthFormValidators.validateLoginPassword(''), isNotNull);
    expect(AuthFormValidators.validateLoginPassword('anypass'), isNull);

    expect(AuthFormValidators.validateRegisterPassword('short1'), isNotNull);
    expect(AuthFormValidators.validateRegisterPassword('allletters'), isNotNull);
    expect(AuthFormValidators.validateRegisterPassword('12345678'), isNotNull);
    expect(AuthFormValidators.validateRegisterPassword('HostPass123'), isNull);

    expect(AuthFormValidators.validateConfirmPassword('HostPass12', 'HostPass123'), isNotNull);
    expect(AuthFormValidators.validateConfirmPassword('HostPass123', 'HostPass123'), isNull);

    expect(AuthFormValidators.validateFullName('A'), isNotNull);
    expect(AuthFormValidators.validateFullName('Amina Rahman'), isNull);

    expect(AuthFormValidators.validateBusinessName('X'), isNotNull);
    expect(AuthFormValidators.validateBusinessName('Emerald Chits'), isNull);

    expect(AuthFormValidators.validatePhone('123'), isNotNull);
    expect(AuthFormValidators.validatePhone('+919876543210'), isNull);
  });

  testWidgets('Login and Register screens enforce inline validation before submission',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const KuriConnectHostApp());
    await tester.pumpAndSettle();

    expect(find.text('Sign In as Chitty Host'), findsOneWidget);

    // Verify Green primary color token
    final lightTheme = KuriTheme.light();
    expect(lightTheme.colorScheme.primary, const Color(0xFF166534));
    expect(lightTheme.scaffoldBackgroundColor, const Color(0xFFF5F9F5));

    // Tap Sign In with empty fields -> shows inline validation errors
    await tester.ensureVisible(find.text('Sign In as Chitty Host'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sign In as Chitty Host'));
    await tester.pumpAndSettle();

    expect(find.text('Email address is required'), findsOneWidget);
    expect(find.text('Password is required'), findsOneWidget);

    // Invalid email -> shows email validation message
    await tester.enterText(find.widgetWithText(TextField, 'Host Email'), 'bad-email');
    await tester.pumpAndSettle();
    expect(find.text('Enter a valid email address'), findsOneWidget);

    // Switch to Register mode and submit empty form -> shows all required registration errors
    await tester.ensureVisible(find.text('New Chitty Host? Apply for onboarding'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('New Chitty Host? Apply for onboarding'));
    await tester.pumpAndSettle();

    expect(find.text('Submit Host Registration'), findsOneWidget);
    await tester.ensureVisible(find.text('Submit Host Registration'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Submit Host Registration'));
    await tester.pumpAndSettle();

    expect(find.text('Full name is required'), findsOneWidget);
    expect(find.text('Business / Foreman name is required'), findsOneWidget);
    expect(find.text('Phone number is required'), findsOneWidget);
    expect(find.text('Email address is required'), findsOneWidget);
    expect(find.text('Password is required'), findsOneWidget);
    expect(find.text('Please confirm your password'), findsOneWidget);
  });

  test('SchemeFormValidators enforces backend rules and jurisdiction caps', () {
    expect(SchemeFormValidators.validateSchemeCode('ab'), isNotNull);
    expect(SchemeFormValidators.validateSchemeCode('KC 01'), isNotNull);
    expect(SchemeFormValidators.validateSchemeCode('KC-2026-01'), isNull);

    expect(SchemeFormValidators.validateSchemeTitle('ab'), isNotNull);
    expect(SchemeFormValidators.validateSchemeTitle('Emerald Kuri'), isNull);

    expect(
      SchemeFormValidators.validateModeForJurisdiction('DRAW', ['AUCTION'], 'IN-TN'),
      'DRAW is not permitted in IN-TN',
    );
    expect(
      SchemeFormValidators.validateModeForJurisdiction('DRAW', ['AUCTION', 'DRAW'], 'IN-KL'),
      isNull,
    );

    expect(SchemeFormValidators.validateTotalPool('0'), isNotNull);
    expect(SchemeFormValidators.validateTotalPool('100000'), isNull);

    expect(SchemeFormValidators.validateMemberCapacity('1'), isNotNull);
    expect(SchemeFormValidators.validateMemberCapacity('501'), isNotNull);
    expect(SchemeFormValidators.validateMemberCapacity('10'), isNull);

    expect(SchemeFormValidators.validateCommissionPercent('', maxAllowed: 5.0), isNull);
    expect(SchemeFormValidators.validateCommissionPercent('8', maxAllowed: 5.0), isNotNull);
    expect(SchemeFormValidators.validateCommissionPercent('5', maxAllowed: 5.0), isNull);

    expect(SchemeFormValidators.validateServiceCharge(''), isNull);
    expect(SchemeFormValidators.validateServiceCharge('-10'), isNotNull);
    expect(SchemeFormValidators.validateServiceCharge('250'), isNull);

    expect(SchemeFormValidators.validatePaymentDueDay(''), isNotNull);
    expect(SchemeFormValidators.validatePaymentDueDay('0'), isNotNull);
    expect(SchemeFormValidators.validatePaymentDueDay('32'), isNotNull);
    expect(SchemeFormValidators.validatePaymentDueDay('1'), isNull);
    expect(SchemeFormValidators.validatePaymentDueDay('15'), isNull);
    expect(SchemeFormValidators.validatePaymentDueDay('31'), isNull);
  });

  testWidgets('CreateSchemeSheet validates fields and allows optional commission & service charge',
      (tester) async {
    Map<String, dynamic>? capturedPayload;
    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/host/overview')) {
        return http.Response(
          jsonEncode({'success': true, 'data': {'kpis': {}, 'cycleTrend': []}}),
          200,
        );
      }
      if (req.url.path.endsWith('/host/schemes')) {
        if (req.method == 'POST') {
          capturedPayload = jsonDecode(req.body) as Map<String, dynamic>;
          return http.Response(
            jsonEncode({'success': true, 'data': {'scheme': {}}}),
            201,
          );
        }
        return http.Response(jsonEncode({'success': true, 'data': {'schemes': []}}), 200);
      }
      if (req.url.path.endsWith('/host/reference-data')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'jurisdictions': [
                {
                  'jurisdictionCode': 'IN-TN',
                  'name': 'Tamil Nadu',
                  'permittedModes': ['AUCTION'],
                  'maxCommissionPercent': '5.00',
                }
              ],
            },
          }),
          200,
        );
      }
      return http.Response('{}', 404);
    });

    final hostProvider = HostProvider(apiClient: ApiClient(httpClient: mockHttp));
    await hostProvider.loadDashboardAndSchemes();

    await tester.pumpWidget(
      ChangeNotifierProvider.value(
        value: hostProvider,
        child: MaterialApp(
          theme: KuriTheme.light(),
          home: const Scaffold(body: CreateSchemeSheet()),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Switch mode to DRAW while IN-TN (auction-only) is selected and submit invalid fields
    await tester.tap(find.text('AUCTION'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('DRAW').last);
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(TextField, 'Host Commission (%)'), '8');
    await tester.enterText(find.widgetWithText(TextField, 'Service Charge (₹)'), '-5');
    await tester.enterText(
      find.widgetWithText(TextField, 'Monthly Payment Due Day (1–31)'),
      '35',
    );
    await tester.ensureVisible(find.text('Create Scheme'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Create Scheme'));
    await tester.pumpAndSettle();

    expect(find.text('Scheme title is required'), findsOneWidget);
    expect(find.text('DRAW is not permitted in IN-TN'), findsOneWidget);
    expect(find.text('Total pool amount is required'), findsOneWidget);
    expect(find.text('Member capacity is required'), findsOneWidget);
    expect(find.text('Cannot exceed 5.00% cap'), findsOneWidget);
    expect(find.text('Enter a valid non-negative amount'), findsOneWidget);
    expect(find.text('Enter a day between 1 and 31'), findsOneWidget);

    // Fix required fields & clear optional commission & service charge -> submits with 0 defaults
    await tester.tap(find.text('DRAW'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('AUCTION').last);
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextField, 'Scheme Title'), 'Optional Fees Kuri');
    await tester.enterText(find.widgetWithText(TextField, 'Total Pool (₹)'), '100000');
    await tester.enterText(find.widgetWithText(TextField, 'Members / Cycles'), '10');
    await tester.enterText(find.widgetWithText(TextField, 'Host Commission (%)'), '');
    await tester.enterText(find.widgetWithText(TextField, 'Service Charge (₹)'), '');
    await tester.enterText(
      find.widgetWithText(TextField, 'Monthly Payment Due Day (1–31)'),
      '15',
    );
    await tester.pumpAndSettle();

    expect(find.text('Calculated Installment: ₹10000.00 / cycle'), findsOneWidget);

    await tester.ensureVisible(find.text('Create Scheme'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Create Scheme'));
    await tester.pumpAndSettle();

    expect(capturedPayload, isNotNull);
    expect(capturedPayload!['commissionPercent'], 0.0);
    expect(capturedPayload!['serviceCharge'], 0.0);
    expect(capturedPayload!['paymentDueDayOfMonth'], 15);
  });

  testWidgets('PremiumPlansScreen renders active quota and subscribes to upgraded plan',
      (tester) async {
    String activeCode = 'STARTER_FREE';
    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/host/overview')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'kpis': {},
              'cycleTrend': [],
              'subscriptionSummary': {
                'hasPlan': true,
                'plan': {
                  '_id': activeCode == 'STARTER_FREE' ? 'p1' : 'p2',
                  'planCode': activeCode,
                  'name': activeCode == 'STARTER_FREE' ? 'Starter Free' : 'Growth Pro',
                  'price': activeCode == 'STARTER_FREE' ? '0.00' : '999.00',
                  'billingCycle': 'MONTHLY',
                  'maxActiveSchemes': activeCode == 'STARTER_FREE' ? 3 : 25,
                  'maxMembersPerScheme': activeCode == 'STARTER_FREE' ? 25 : 200,
                },
                'usage': {
                  'activeSchemesCount': 2,
                  'maxActiveSchemes': activeCode == 'STARTER_FREE' ? 3 : 25,
                  'maxMembersPerScheme': activeCode == 'STARTER_FREE' ? 25 : 200,
                  'luckyDrawEnabled': true,
                  'pdfReportsEnabled': true,
                },
              },
            },
          }),
          200,
        );
      }
      if (req.url.path.endsWith('/host/schemes')) {
        return http.Response(jsonEncode({'success': true, 'data': {'schemes': []}}), 200);
      }
      if (req.url.path.endsWith('/host/reference-data')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'jurisdictions': [],
              'plans': [
                {
                  '_id': 'p1',
                  'planCode': 'STARTER_FREE',
                  'name': 'Starter Free',
                  'price': '0.00',
                  'billingCycle': 'MONTHLY',
                  'maxActiveSchemes': 3,
                  'maxMembersPerScheme': 25,
                  'isPopular': false,
                },
                {
                  '_id': 'p2',
                  'planCode': 'GROWTH_PRO',
                  'name': 'Growth Pro',
                  'price': '999.00',
                  'billingCycle': 'MONTHLY',
                  'maxActiveSchemes': 25,
                  'maxMembersPerScheme': 200,
                  'isPopular': true,
                },
              ],
            },
          }),
          200,
        );
      }
      if (req.url.path.endsWith('/host/payments/razorpay/create-order')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'keyId': 'rzp_test_flutter',
              'orderId': 'order_Flutter_999',
              'amountPaise': 99900,
              'currency': 'INR',
              'description': 'Growth Pro',
              'prefill': {'name': 'Host', 'email': 'host@kc.local', 'contact': '+919000000000'},
            },
          }),
          201,
        );
      }
      if (req.url.path.endsWith('/host/payments/razorpay/verify')) {
        activeCode = 'GROWTH_PRO';
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'transaction': {'_id': 'tx1', 'status': 'PAID'},
            },
          }),
          200,
        );
      }
      return http.Response('{}', 404);
    });

    final fakeGateway = FakeRazorpayGateway();
    final hostProvider = HostProvider(
      apiClient: ApiClient(httpClient: mockHttp),
      razorpayGateway: fakeGateway,
    );
    await hostProvider.loadDashboardAndSchemes();

    await tester.pumpWidget(
      ChangeNotifierProvider.value(
        value: hostProvider,
        child: MaterialApp(
          theme: KuriTheme.light(),
          home: const PremiumPlansScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Active Schemes Used: 2 / 3'), findsOneWidget);
    expect(find.text('Pay ₹999.00 · Growth Pro'), findsOneWidget);

    await tester.ensureVisible(find.text('Pay ₹999.00 · Growth Pro'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Pay ₹999.00 · Growth Pro'));
    await tester.pumpAndSettle();

    expect(fakeGateway.lastOrder?.orderId, 'order_Flutter_999');
    expect(fakeGateway.lastOrder?.amountPaise, 99900);
    expect(hostProvider.subscriptionSummary?.plan?.planCode, 'GROWTH_PRO');
    await tester.drag(find.byType(ListView), const Offset(0, 500));
    await tester.pumpAndSettle();
    expect(find.text('Active Schemes Used: 2 / 25'), findsOneWidget);
  });

  testWidgets('SchemesScreen opens Edit Scheme sheet with prefilled fields and submits PATCH',
      (tester) async {
    Map<String, dynamic>? capturedPatchBody;
    String? capturedMethod;
    String? capturedPath;
    String currentTitle = 'Emerald Initial Scheme';
    int currentDueDay = 10;

    final mockHttp = MockClient((req) async {
      if (req.url.path.endsWith('/host/overview')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {'kpis': {}, 'cycleTrend': []},
          }),
          200,
        );
      }
      if (req.url.path.endsWith('/host/reference-data')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'jurisdictions': [
                {
                  'jurisdictionCode': 'IN-KL',
                  'name': 'Kerala',
                  'permittedModes': ['DRAW', 'AUCTION', 'HYBRID'],
                  'maxCommissionPercent': '5.00',
                },
              ],
            },
          }),
          200,
        );
      }
      if (req.url.path.endsWith('/host/schemes/scheme-edit-1') && req.method == 'PATCH') {
        capturedMethod = req.method;
        capturedPath = req.url.path;
        capturedPatchBody = jsonDecode(req.body) as Map<String, dynamic>;
        currentTitle = capturedPatchBody!['title'] as String;
        currentDueDay = capturedPatchBody!['paymentDueDayOfMonth'] as int;
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'scheme': {
                '_id': 'scheme-edit-1',
                'schemeCode': 'KC-EDIT-01',
                'title': currentTitle,
                'mode': 'DRAW',
                'jurisdiction': 'IN-KL',
                'totalValue': '100000.00',
                'memberCapacity': 10,
                'totalCycles': 10,
                'currentCycle': 1,
                'installmentAmount': '10000.00',
                'commissionPercent': '2.50',
                'serviceCharge': '150.00',
                'paymentDueDayOfMonth': currentDueDay,
                'complianceStatus': 'APPROVED',
                'liveOperationsEnabled': true,
                'status': 'ACTIVE',
                'rules': {
                  'allowDuplicateWinners': false,
                  'requireZeroArrears': true,
                  'prizeCalculationFormula': 'FIXED_POOL',
                },
              },
            },
          }),
          200,
        );
      }
      if (req.url.path.endsWith('/host/schemes')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'schemes': [
                {
                  '_id': 'scheme-edit-1',
                  'schemeCode': 'KC-EDIT-01',
                  'title': currentTitle,
                  'mode': 'DRAW',
                  'jurisdiction': 'IN-KL',
                  'totalValue': '100000.00',
                  'memberCapacity': 10,
                  'totalCycles': 10,
                  'currentCycle': 1,
                  'installmentAmount': '10000.00',
                  'commissionPercent': '2.50',
                  'serviceCharge': '150.00',
                  'paymentDueDayOfMonth': currentDueDay,
                  'complianceStatus': 'APPROVED',
                  'liveOperationsEnabled': true,
                  'status': 'ACTIVE',
                  'rules': {
                    'allowDuplicateWinners': false,
                    'requireZeroArrears': true,
                    'prizeCalculationFormula': 'FIXED_POOL',
                  },
                },
              ],
            },
          }),
          200,
        );
      }
      return http.Response('{}', 404);
    });

    final hostProvider = HostProvider(apiClient: ApiClient(httpClient: mockHttp));
    await hostProvider.loadDashboardAndSchemes();

    await tester.pumpWidget(
      ChangeNotifierProvider.value(
        value: hostProvider,
        child: MaterialApp(
          theme: KuriTheme.light(),
          home: const SchemesScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Emerald Initial Scheme'), findsOneWidget);
    await tester.tap(find.byTooltip('Edit Scheme'));
    await tester.pumpAndSettle();

    expect(find.text('Edit Chitty Scheme'), findsOneWidget);
    expect(find.text('KC-EDIT-01'), findsOneWidget);

    await tester.enterText(
      find.widgetWithText(TextFormField, 'Scheme Title'),
      'Emerald Updated Scheme',
    );
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Monthly Payment Due Day (1–31)'),
      '21',
    );

    await tester.ensureVisible(find.text('Save Changes'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Save Changes'));
    await tester.pumpAndSettle();

    expect(capturedMethod, 'PATCH');
    expect(capturedPath, endsWith('/host/schemes/scheme-edit-1'));
    expect(capturedPatchBody?['title'], 'Emerald Updated Scheme');
    expect(capturedPatchBody?['paymentDueDayOfMonth'], 21);
    expect(find.text('Emerald Updated Scheme'), findsOneWidget);
  });
}
