import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../models/host_models.dart';
import '../providers/host_provider.dart';

class PremiumPlansScreen extends StatefulWidget {
  const PremiumPlansScreen({super.key});

  @override
  State<PremiumPlansScreen> createState() => _PremiumPlansScreenState();
}

class _PremiumPlansScreenState extends State<PremiumPlansScreen> {
  String? _busyPlanId;

  Future<void> _activatePlan(PremiumPlanModel plan) async {
    setState(() => _busyPlanId = plan.id);
    try {
      await context.read<HostProvider>().payAndSubscribePlan(plan);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Subscribed to ${plan.name} plan!')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    } finally {
      if (mounted) setState(() => _busyPlanId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final host = context.watch<HostProvider>();
    final summary = host.subscriptionSummary;
    final currentPlan = summary?.plan;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      appBar: AppBar(title: const Text('Premium Plans & Quotas')),
      body: RefreshIndicator(
        onRefresh: host.loadDashboardAndSchemes,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // Active Subscription & Usage Hero Card
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [KuriColors.forestDeep, KuriColors.forestSurface],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(24),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'CURRENT SUBSCRIPTION',
                        style: TextStyle(
                          color: KuriColors.lightGreen,
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.9,
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: KuriColors.limeAccent,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          currentPlan?.billingCycle ?? 'ACTIVE',
                          style: const TextStyle(
                            color: KuriColors.forestDeep,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    currentPlan?.name ?? 'Default Access',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 24,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    summary == null || summary.maxActiveSchemes == -1
                        ? 'Active Schemes: ${summary?.activeSchemesCount ?? host.schemes.length} (Unlimited)'
                        : 'Active Schemes Used: ${summary.activeSchemesCount} / ${summary.maxActiveSchemes}',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (summary != null && summary.maxActiveSchemes > 0) ...[
                    const SizedBox(height: 8),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(999),
                      child: LinearProgressIndicator(
                        value: (summary.activeSchemesCount / summary.maxActiveSchemes)
                            .clamp(0.0, 1.0),
                        minHeight: 8,
                        backgroundColor: Colors.white.withValues(alpha: 0.2),
                        color: KuriColors.limeAccent,
                      ),
                    ),
                  ],
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      _quotaBadge(
                        summary == null || summary.maxMembersPerScheme == -1
                            ? 'Unlimited Members'
                            : 'Max ${summary.maxMembersPerScheme} Members/Scheme',
                      ),
                      _quotaBadge(
                        summary?.luckyDrawEnabled != false
                            ? 'Lucky Draw Unlocked'
                            : 'Lucky Draw Locked',
                      ),
                      _quotaBadge(
                        summary?.pdfReportsEnabled != false
                            ? 'PDF Reports Unlocked'
                            : 'PDF Reports Locked',
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            Text(
              'Available Plans',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
            ),
            const SizedBox(height: 10),

            if (host.plans.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(20),
                  child: Text('No plans configured yet.'),
                ),
              )
            else
              ...host.plans.map((plan) {
                final isCurrent = currentPlan?.id == plan.id ||
                    currentPlan?.planCode == plan.planCode;
                final isBusy = _busyPlanId == plan.id;

                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Card(
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(22),
                      side: BorderSide(
                        color: isCurrent
                            ? KuriColors.emerald
                            : (isDark ? KuriColors.darkBorder : KuriColors.border),
                        width: isCurrent ? 2 : 1,
                      ),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(
                                  plan.name,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w800,
                                    fontSize: 17,
                                  ),
                                ),
                              ),
                              if (plan.isPopular)
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 4,
                                  ),
                                  decoration: BoxDecoration(
                                    color: KuriColors.limeAccent,
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: const Text(
                                    'POPULAR',
                                    style: TextStyle(
                                      color: KuriColors.forestDeep,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            '₹${plan.price} / ${plan.billingCycle}',
                            style: TextStyle(
                              color: isDark
                                  ? KuriColors.emerald
                                  : KuriColors.primaryGreen,
                              fontSize: 22,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          if (plan.description.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(
                              plan.description,
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                          ],
                          const Divider(height: 20),
                          Text(
                            '• ${plan.maxActiveSchemes == -1 ? 'Unlimited' : plan.maxActiveSchemes} Active Schemes\n'
                            '• ${plan.maxMembersPerScheme == -1 ? 'Unlimited' : plan.maxMembersPerScheme} Members per Scheme\n'
                            '• Lucky Draw: ${plan.luckyDrawEnabled ? 'Included' : 'Not Included'} · PDF Certificates: ${plan.pdfReportsEnabled ? 'Included' : 'Not Included'}',
                            style: const TextStyle(fontSize: 12.5, height: 1.45),
                          ),
                          if (plan.features.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            ...plan.features.map(
                              (f) => Padding(
                                padding: const EdgeInsets.only(top: 3),
                                child: Row(
                                  children: [
                                    const Icon(
                                      Icons.check_circle_outline,
                                      size: 14,
                                      color: KuriColors.secondaryGreen,
                                    ),
                                    const SizedBox(width: 6),
                                    Expanded(
                                      child: Text(f, style: const TextStyle(fontSize: 12)),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                          const SizedBox(height: 14),
                          SizedBox(
                            width: double.infinity,
                            child: isCurrent
                                ? OutlinedButton.icon(
                                    onPressed: null,
                                    icon: const Icon(Icons.check_circle, size: 18),
                                    label: const Text('Current Active Plan'),
                                  )
                                : ElevatedButton(
                                    onPressed:
                                        isBusy ? null : () => _activatePlan(plan),
                                    child: Text(
                                      isBusy
                                          ? 'Processing...'
                                          : (double.tryParse(plan.price) ?? 0) > 0
                                              ? 'Pay ₹${plan.price} · ${plan.name}'
                                              : 'Switch to ${plan.name}',
                                    ),
                                  ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }

  Widget _quotaBadge(String text) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        text,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 11,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
