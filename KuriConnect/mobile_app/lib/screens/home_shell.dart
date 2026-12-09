import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/host_provider.dart';
import '../providers/theme_provider.dart';
import 'dashboard_screen.dart';
import 'lucky_draw_screen.dart';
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

  static const _navItems = [
    _NavItem('Home', Icons.home_outlined, Icons.home_rounded),
    _NavItem('Schemes', Icons.account_balance_wallet_outlined, Icons.account_balance_wallet_rounded),
    _NavItem('Lucky Draw', Icons.analytics_outlined, Icons.casino_rounded),
    _NavItem('Settings', Icons.person_outline_rounded, Icons.person_rounded),
  ];

  @override
  Widget build(BuildContext context) {
    final themeProvider = context.watch<ThemeProvider>();
    final isWide = MediaQuery.sizeOf(context).width >= 820;

    final pages = [
      DashboardScreen(
        onOpenSchemes: () => setState(() => _selectedIndex = 1),
        onOpenLuckyDraw: () => setState(() => _selectedIndex = 2),
      ),
      const SchemesScreen(),
      const LuckyDrawScreen(),
      const SettingsScreen(),
    ];

    return Scaffold(
      extendBody: !isWide,
      appBar: _selectedIndex == 0
          ? null
          : AppBar(
              title: Row(
                children: [
                  Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      color: KuriColors.forestDeep,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(
                      Icons.account_balance_rounded,
                      color: KuriColors.limeAccent,
                      size: 18,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Text(_navItems[_selectedIndex].label),
                ],
              ),
              actions: [
                IconButton(
                  onPressed: () =>
                      context.read<HostProvider>().loadDashboardAndSchemes(),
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
                  backgroundColor: themeProvider.isDark
                      ? KuriColors.darkCard
                      : KuriColors.card,
                  indicatorColor: KuriColors.limeAccent,
                  selectedIconTheme: const IconThemeData(color: KuriColors.forestDeep),
                  selectedLabelTextStyle: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 12,
                    color: themeProvider.isDark
                        ? KuriColors.limeAccent
                        : KuriColors.forestDeep,
                  ),
                  destinations: _navItems
                      .map(
                        (item) => NavigationRailDestination(
                          icon: Icon(item.icon),
                          selectedIcon: Icon(item.selectedIcon),
                          label: Text(item.label),
                        ),
                      )
                      .toList(),
                ),
                const VerticalDivider(width: 1),
                Expanded(child: pages[_selectedIndex]),
              ],
            )
          : SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.only(bottom: 76),
                child: pages[_selectedIndex],
              ),
            ),
      bottomNavigationBar: isWide
          ? null
          : SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  decoration: BoxDecoration(
                    color: KuriColors.forestDeep,
                    borderRadius: BorderRadius.circular(999),
                    boxShadow: [
                      BoxShadow(
                        color: KuriColors.forestDeep.withValues(alpha: 0.28),
                        blurRadius: 20,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: List.generate(_navItems.length, (idx) {
                      final item = _navItems[idx];
                      final selected = _selectedIndex == idx;
                      return GestureDetector(
                        onTap: () => setState(() => _selectedIndex = idx),
                        behavior: HitTestBehavior.opaque,
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 200),
                          padding: EdgeInsets.symmetric(
                            horizontal: selected ? 16 : 14,
                            vertical: 10,
                          ),
                          decoration: BoxDecoration(
                            color: selected ? KuriColors.limeAccent : Colors.transparent,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                selected ? item.selectedIcon : item.icon,
                                size: 20,
                                color: selected
                                    ? KuriColors.forestDeep
                                    : Colors.white.withValues(alpha: 0.85),
                              ),
                              if (selected) ...[
                                const SizedBox(width: 6),
                                Text(
                                  item.label,
                                  style: const TextStyle(
                                    color: KuriColors.forestDeep,
                                    fontWeight: FontWeight.w800,
                                    fontSize: 12.5,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      );
                    }),
                  ),
                ),
              ),
            ),
    );
  }
}

class _NavItem {
  final String label;
  final IconData icon;
  final IconData selectedIcon;
  const _NavItem(this.label, this.icon, this.selectedIcon);
}
