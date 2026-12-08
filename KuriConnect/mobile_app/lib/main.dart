import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'config/app_theme.dart';
import 'providers/auth_provider.dart';
import 'providers/host_provider.dart';
import 'providers/lucky_draw_provider.dart';
import 'providers/theme_provider.dart';
import 'screens/home_shell.dart';
import 'screens/login_screen.dart';
import 'services/api_client.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const KuriConnectHostApp());
}

class KuriConnectHostApp extends StatefulWidget {
  final ApiClient? apiClient;

  const KuriConnectHostApp({super.key, this.apiClient});

  @override
  State<KuriConnectHostApp> createState() => _KuriConnectHostAppState();
}

class _KuriConnectHostAppState extends State<KuriConnectHostApp> {
  late final ApiClient _apiClient;
  late final ThemeProvider _themeProvider;
  late final AuthProvider _authProvider;
  late final HostProvider _hostProvider;
  late final LuckyDrawProvider _luckyDrawProvider;

  @override
  void initState() {
    super.initState();
    _apiClient = widget.apiClient ?? ApiClient();
    _themeProvider = ThemeProvider()..load();
    _authProvider = AuthProvider(apiClient: _apiClient)..initialize();
    _hostProvider = HostProvider(apiClient: _apiClient);
    _luckyDrawProvider = LuckyDrawProvider(apiClient: _apiClient);
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: _themeProvider),
        ChangeNotifierProvider.value(value: _authProvider),
        ChangeNotifierProvider.value(value: _hostProvider),
        ChangeNotifierProvider.value(value: _luckyDrawProvider),
      ],
      child: Consumer2<ThemeProvider, AuthProvider>(
        builder: (context, theme, auth, _) {
          return MaterialApp(
            title: 'KuriConnect Host',
            debugShowCheckedModeBanner: false,
            theme: KuriTheme.light(),
            darkTheme: KuriTheme.dark(),
            themeMode: theme.themeMode,
            home: auth.isLoading
                ? const Scaffold(
                    body: Center(child: CircularProgressIndicator()),
                  )
                : auth.isAuthenticated
                    ? const HomeShell()
                    : const LoginScreen(),
          );
        },
      ),
    );
  }
}
