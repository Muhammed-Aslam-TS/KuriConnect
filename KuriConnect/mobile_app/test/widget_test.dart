import 'package:flutter_test/flutter_test.dart';
import 'package:kuriconnect_host/config/app_theme.dart';
import 'package:kuriconnect_host/main.dart';
import 'package:kuriconnect_host/utils/validators.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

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

    expect(find.text('KuriConnect'), findsOneWidget);
    expect(find.text('CHITTY HOST PORTAL'), findsOneWidget);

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
}
