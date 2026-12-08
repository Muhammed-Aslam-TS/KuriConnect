import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/auth_provider.dart';
import '../providers/host_provider.dart';
import '../widgets/metric_card.dart';
import '../widgets/status_badge.dart';
import 'scheme_detail_screen.dart';

class DashboardScreen extends StatelessWidget {
  final VoidCallback onOpenSchemes;

  const DashboardScreen({super.key, required this.onOpenSchemes});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final host = context.watch<HostProvider>();
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final kpis = host.kpis;

    if (host.isLoading && host.schemes.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }

    return RefreshIndicator(
      onRefresh: host.loadDashboardAndSchemes,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [KuriColors.primaryGreen, KuriColors.secondaryGreen],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Welcome back, ${auth.user?.fullName ?? 'Chitty Host'}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  '${auth.user?.businessName ?? ''} · Jurisdiction ${auth.user?.jurisdiction ?? 'IN-KL'}',
                  style: const TextStyle(
                    color: KuriColors.lightGreen,
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    ElevatedButton.icon(
                      onPressed: onOpenSchemes,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: KuriColors.primaryGreen,
                      ),
                      icon: const Icon(Icons.layers_outlined, size: 18),
                      label: const Text('Manage Schemes'),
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
                  mainAxisExtent: 152,
                ),
                children: [
                  MetricCard(
                    label: 'Portfolio Value',
                    value: '₹${kpis['totalPortfolioValue'] ?? '0'}',
                    subtitle: '${kpis['totalSchemes'] ?? 0} total schemes',
                    icon: Icons.currency_rupee_rounded,
                  ),
                  MetricCard(
                    label: 'Collected',
                    value: '₹${kpis['totalCollected'] ?? '0'}',
                    subtitle: 'Verified installments',
                    icon: Icons.trending_up_rounded,
                  ),
                  MetricCard(
                    label: 'Active Schemes',
                    value: '${kpis['activeSchemes'] ?? 0}',
                    subtitle: '${kpis['pendingComplianceSchemes'] ?? 0} pending review',
                    icon: Icons.verified_outlined,
                  ),
                  MetricCard(
                    label: 'Enrolled Members',
                    value: '${kpis['totalMembers'] ?? 0}',
                    subtitle: 'Host-managed roster',
                    icon: Icons.groups_outlined,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 20),
          Text(
            'Recent Schemes',
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
          ),
          const SizedBox(height: 10),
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
                                '₹${s.totalValue} · Cycle ${s.currentCycle}/${s.totalCycles}',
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
}
