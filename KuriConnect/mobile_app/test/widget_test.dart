import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kuriconnect_host/config/app_theme.dart';
import 'package:kuriconnect_host/main.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('Renders KuriConnect Host login screen with Green & White theme', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const KuriConnectHostApp());
    await tester.pumpAndSettle();

    expect(find.text('KuriConnect'), findsOneWidget);
    expect(find.text('CHITTY HOST PORTAL'), findsOneWidget);
    expect(find.text('Sign In as Chitty Host'), findsOneWidget);

    // Verify Green primary color token
    final lightTheme = KuriTheme.light();
    expect(lightTheme.colorScheme.primary, const Color(0xFF166534));
    expect(lightTheme.scaffoldBackgroundColor, const Color(0xFFF5F9F5));

    // Toggle to registration form
    await tester.tap(find.text('New Chitty Host? Apply for onboarding'));
    await tester.pumpAndSettle();
    expect(find.text('Submit Host Registration'), findsOneWidget);
  });
}
