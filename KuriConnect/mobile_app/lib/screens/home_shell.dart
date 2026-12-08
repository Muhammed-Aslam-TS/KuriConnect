import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/host_provider.dart';
import '../providers/theme_provider.dart';
import 'dashboard_screen.dart';
import 'lucky_draw_placeholder_screen.dart';
import 'schemes_screen.dart';
import 'settings_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _selectedIndex = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<HostProvider>().loadDashboardAndSchemes();
    });
  }

  static const _titles = [
    'Host Dashboard',
    'Chitty Schemes',
    'Lucky Draw',
    'Host Settings',
  ];

  @override
  Widget build(BuildContext context) {
    final themeProvider = context.watch<ThemeProvider>();
    final isWide = MediaQuery.sizeOf(context).width >= 820;

    final pages = [
      DashboardScreen(onOpenSchemes: () => setState(() => _selectedIndex = 1)),
      const SchemesScreen(),
      const LuckyDrawPlaceholderScreen(),
      const SettingsScreen(),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(
                color: KuriColors.primaryGreen,
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(Icons.account_balance, color: Colors.white, size: 18),
            ),
            const SizedBox(width: 10),
            Text(_titles[_selectedIndex]),
          ],
        ),
        actions: [
          IconButton(
            onPressed: () => context.read<HostProvider>().loadDashboardAndSchemes(),
            tooltip: 'Refresh Data',
            icon: const Icon(Icons.refresh_rounded),
          ),
          IconButton(
            onPressed: themeProvider.toggleTheme,
            tooltip: 'Switch Theme',
            icon: Icon(
              themeProvider.isDark
                  ? Icons.light_mode_outlined
                  : Icons.dark_mode_outlined,
            ),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: isWide
          ? Row(
              children: [
                NavigationRail(
                  selectedIndex: _selectedIndex,
                  onDestinationSelected: (idx) => setState(() => _selectedIndex = idx),
                  labelType: NavigationRailLabelType.all,
                  indicatorColor: themeProvider.isDark
                      ? KuriColors.darkLightGreenTint
                      : KuriColors.lightGreen,
                  destinations: const [
                    NavigationRailDestination(
                      icon: Icon(Icons.dashboard_outlined),
                      selectedIcon: Icon(Icons.dashboard),
                      label: Text('Dashboard'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.layers_outlined),
                      selectedIcon: Icon(Icons.layers),
                      label: Text('Schemes'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.casino_outlined),
                      selectedIcon: Icon(Icons.casino),
                      label: Text('Lucky Draw'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.settings_outlined),
                      selectedIcon: Icon(Icons.settings),
                      label: Text('Settings'),
                    ),
                  ],
                ),
                const VerticalDivider(width: 1),
                Expanded(child: pages[_selectedIndex]),
              ],
            )
          : pages[_selectedIndex],
      bottomNavigationBar: isWide
          ? null
          : NavigationBar(
              selectedIndex: _selectedIndex,
              onDestinationSelected: (idx) => setState(() => _selectedIndex = idx),
              destinations: const [
                NavigationDestination(
                  icon: Icon(Icons.dashboard_outlined),
                  selectedIcon: Icon(Icons.dashboard),
                  label: 'Dashboard',
                ),
                NavigationDestination(
                  icon: Icon(Icons.layers_outlined),
                  selectedIcon: Icon(Icons.layers),
                  label: 'Schemes',
                ),
                NavigationDestination(
                  icon: Icon(Icons.casino_outlined),
                  selectedIcon: Icon(Icons.casino),
                  label: 'Lucky Draw',
                ),
                NavigationDestination(
                  icon: Icon(Icons.settings_outlined),
                  selectedIcon: Icon(Icons.settings),
                  label: 'Settings',
                ),
              ],
            ),
    );
  }
}
