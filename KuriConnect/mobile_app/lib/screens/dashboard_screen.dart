import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/auth_provider.dart';
import '../providers/host_provider.dart';
import '../providers/theme_provider.dart';
import '../widgets/cycle_analytics_card.dart';
import '../widgets/metric_card.dart';
import '../widgets/status_badge.dart';
import 'premium_plans_screen.dart';
import 'scheme_detail_screen.dart';

class DashboardScreen extends StatelessWidget {
  final VoidCallback onOpenSchemes;
  final VoidCallback onOpenLuckyDraw;

  const DashboardScreen({
    super.key,
    required this.onOpenSchemes,
    required this.onOpenLuckyDraw,
  });

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final host = context.watch<HostProvider>();
    final themeProvider = context.watch<ThemeProvider>();
    final isDark = themeProvider.isDark;
    final kpis = host.kpis;
    final user = auth.user;

    if (host.isLoading && host.schemes.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }

    final initials = (user?.fullName.isNotEmpty == true
            ? user!.fullName
                .trim()
                .split(RegExp(r'\s+'))
                .take(2)
                .map((p) => p[0])
                .join()
            : 'CH')
        .toUpperCase();

    return RefreshIndicator(
      onRefresh: host.loadDashboardAndSchemes,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        children: [
          // Top Fintech Greeting Bar (matching Screen 2)
          Row(
            children: [
              CircleAvatar(
                radius: 22,
                backgroundColor: KuriColors.forestDeep,
                foregroundColor: KuriColors.limeAccent,
                child: Text(
                  initials,
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Hello, ${user?.fullName ?? 'Chitty Host'}!',
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    Text(
                      user?.jurisdiction.isNotEmpty == true
                          ? '${user?.businessName ?? ''} · ${user!.jurisdiction}'
                          : (user?.businessName ?? 'Chitty Host'),
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: isDark
                                ? KuriColors.darkSecondaryText
                                : KuriColors.secondaryText,
                          ),
                    ),
                  ],
                ),
              ),
              _circleIconButton(
                context,
                icon: Icons.refresh_rounded,
                onTap: host.loadDashboardAndSchemes,
              ),
              const SizedBox(width: 8),
              _circleIconButton(
                context,
                icon: isDark ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
                onTap: themeProvider.toggleTheme,
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Hero Forest-Green Portfolio Card (matching Wallet Balance card)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [KuriColors.forestDeep, KuriColors.forestSurface, KuriColors.primaryGreen],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(24),
              boxShadow: [
                BoxShadow(
                  color: KuriColors.forestDeep.withValues(alpha: 0.22),
                  blurRadius: 24,
                  offset: const Offset(0, 10),
                ),
              ],
            ),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Text(
                      'Total Pool Portfolio',
                      style: TextStyle(
                        color: KuriColors.lightGreen,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(width: 8),
                    GestureDetector(
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(builder: (_) => const PremiumPlansScreen()),
                      ),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: KuriColors.limeAccent,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          host.subscriptionSummary?.plan?.name ??
                              '${kpis['activeSchemes'] ?? 0} Live',
                          style: const TextStyle(
                            color: KuriColors.forestDeep,
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  '₹${kpis['totalPortfolioValue'] ?? '0.00'}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 30,
                    fontWeight: FontWeight.w900,
                    letterSpacing: -0.5,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Collected: ₹${kpis['totalCollected'] ?? '0.00'} · ${kpis['totalMembers'] ?? 0} Members',
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.78),
                    fontSize: 12,
                  ),
                ),
                const SizedBox(height: 18),
                Row(
                  children: [
                    _heroActionTile(
                      icon: Icons.layers_outlined,
                      label: 'Schemes',
                      onTap: onOpenSchemes,
                    ),
                    const SizedBox(width: 10),
                    _heroActionTile(
                      icon: Icons.casino_outlined,
                      label: 'Lucky Draw',
                      onTap: onOpenLuckyDraw,
                    ),
                    const SizedBox(width: 10),
                    _heroActionTile(
                      icon: Icons.groups_outlined,
                      label: 'Members',
                      onTap: onOpenSchemes,
                    ),
                    const SizedBox(width: 10),
                    _heroActionTile(
                      icon: Icons.verified_user_outlined,
                      label: 'Audit',
                      onTap: onOpenLuckyDraw,
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          if (host.error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Card(
                color: KuriColors.dangerBg,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Text(
                    host.error!,
                    style: const TextStyle(
                      color: KuriColors.dangerRed,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ),
            ),

          // Quick Operations Card (matching Quick Transfer strip)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  GestureDetector(
                    onTap: onOpenLuckyDraw,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      decoration: BoxDecoration(
                        color: isDark
                            ? KuriColors.darkCardElevated
                            : KuriColors.background,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: isDark ? KuriColors.darkBorder : KuriColors.border,
                        ),
                      ),
                      child: const Column(
                        children: [
                          Icon(Icons.calendar_today_outlined, size: 18),
                          SizedBox(height: 4),
                          Text(
                            'Run\nDraw',
                            textAlign: TextAlign.center,
                            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Quick Operations',
                          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            GestureDetector(
                              onTap: onOpenSchemes,
                              child: Container(
                                width: 40,
                                height: 40,
                                decoration: const BoxDecoration(
                                  color: KuriColors.limeAccent,
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(
                                  Icons.add,
                                  color: KuriColors.forestDeep,
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            ...host.schemes.take(3).map(
                                  (s) => Padding(
                                    padding: const EdgeInsets.only(right: 8),
                                    child: GestureDetector(
                                      onTap: () => Navigator.of(context).push(
                                        MaterialPageRoute(
                                          builder: (_) => SchemeDetailScreen(scheme: s),
                                        ),
                                      ),
                                      child: CircleAvatar(
                                        radius: 20,
                                        backgroundColor: isDark
                                            ? KuriColors.darkLightGreenTint
                                            : KuriColors.lightGreen,
                                        foregroundColor: isDark
                                            ? KuriColors.emerald
                                            : KuriColors.primaryGreen,
                                        child: Text(
                                          s.title.isNotEmpty
                                              ? s.title.substring(0, 1).toUpperCase()
                                              : 'S',
                                          style: const TextStyle(fontWeight: FontWeight.w800),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),

          // Analytics Bar Chart Card (live backend data)
          CycleAnalyticsCard(
            schemes: host.schemes,
            cycleTrend: host.cycleTrend,
            totalCollected: '${kpis['totalCollected'] ?? '0.00'}',
            onOpenLuckyDraw: onOpenLuckyDraw,
          ),
          const SizedBox(height: 16),

          // KPI Grid
          LayoutBuilder(
            builder: (context, constraints) {
              final cols = constraints.maxWidth >= 700 ? 4 : 2;
              return GridView(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: cols,
                  crossAxisSpacing: 12,
                  mainAxisSpacing: 12,
                  mainAxisExtent: 148,
                ),
                children: [
                  MetricCard(
                    label: 'Total Schemes',
                    value: '${kpis['totalSchemes'] ?? 0}',
                    subtitle: '${kpis['activeSchemes'] ?? 0} live active',
                    icon: Icons.layers_outlined,
                  ),
                  MetricCard(
                    label: 'Pending Gate',
                    value: '${kpis['pendingComplianceSchemes'] ?? 0}',
                    subtitle: 'Awaiting review',
                    icon: Icons.verified_outlined,
                  ),
                  MetricCard(
                    label: 'Members',
                    value: '${kpis['totalMembers'] ?? 0}',
                    subtitle: 'Enrolled roster',
                    icon: Icons.groups_outlined,
                  ),
                  MetricCard(
                    label: 'Collected',
                    value: '₹${kpis['totalCollected'] ?? '0'}',
                    subtitle: 'Installments paid',
                    icon: Icons.trending_up_rounded,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 20),

          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Active & Recent Schemes',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
              ),
              TextButton(
                onPressed: onOpenSchemes,
                child: const Text('See All'),
              ),
            ],
          ),
          const SizedBox(height: 6),
          if (host.schemes.isEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  children: [
                    Icon(
                      Icons.layers_clear_outlined,
                      size: 36,
                      color: isDark
                          ? KuriColors.darkSecondaryText
                          : KuriColors.secondaryText,
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'No schemes created yet. Open the Schemes tab to configure your first Auction or Draw scheme.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 13),
                    ),
                  ],
                ),
              ),
            )
          else
            ...host.schemes.take(5).map(
                  (s) => Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Card(
                      child: ListTile(
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 8,
                        ),
                        leading: Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(
                            color: isDark
                                ? KuriColors.darkLightGreenTint
                                : KuriColors.lightGreen,
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Icon(
                            s.mode == 'DRAW'
                                ? Icons.casino_outlined
                                : Icons.gavel_rounded,
                            color: isDark
                                ? KuriColors.limeAccent
                                : KuriColors.forestDeep,
                          ),
                        ),
                        title: Text(
                          s.title,
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                        subtitle: Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              StatusBadge(value: s.mode),
                              StatusBadge(value: s.complianceStatus),
                              Text(
                                '₹${s.totalValue} · C${s.currentCycle}/${s.totalCycles}',
                                style: const TextStyle(fontSize: 12),
                              ),
                            ],
                          ),
                        ),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => SchemeDetailScreen(scheme: s),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
        ],
      ),
    );
  }

  Widget _circleIconButton(
    BuildContext context, {
    required IconData icon,
    required VoidCallback onTap,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        width: 40,
        height: 40,
        decoration: BoxDecoration(
          color: isDark ? KuriColors.darkCard : KuriColors.card,
          shape: BoxShape.circle,
          border: Border.all(
            color: isDark ? KuriColors.darkBorder : KuriColors.border,
          ),
        ),
        child: Icon(icon, size: 19),
      ),
    );
  }

  Widget _heroActionTile({
    required IconData icon,
    required String label,
    required VoidCallback onTap,
  }) {
    return Expanded(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 4),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.13),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.white.withValues(alpha: 0.12)),
          ),
          child: Column(
            children: [
              Icon(icon, color: KuriColors.limeAccent, size: 20),
              const SizedBox(height: 6),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
