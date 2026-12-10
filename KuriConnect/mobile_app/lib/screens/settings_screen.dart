import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/auth_provider.dart';
import '../providers/host_provider.dart';
import '../providers/theme_provider.dart';
import '../widgets/status_badge.dart';
import 'payment_history_screen.dart';
import 'premium_plans_screen.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final host = context.watch<HostProvider>();
    final themeProvider = context.watch<ThemeProvider>();
    final isDark = themeProvider.isDark;
    final user = auth.user;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 26,
                      backgroundColor: KuriColors.forestDeep,
                      foregroundColor: KuriColors.limeAccent,
                      child: Text(
                        (user?.fullName.isNotEmpty == true
                                ? user!.fullName.substring(0, 1)
                                : 'H')
                            .toUpperCase(),
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 20,
                        ),
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            user?.fullName ?? 'Chitty Host',
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 17,
                            ),
                          ),
                          Text(
                            user?.businessName ?? '',
                            style: const TextStyle(fontSize: 13),
                          ),
                          Text(
                            user?.email ?? '',
                            style: const TextStyle(fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const Divider(height: 24),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('Account Status'),
                    StatusBadge(value: user?.status ?? 'ACTIVE'),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // Available Premium Plans (managed by Super Admin)
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'KuriConnect Premium Plans',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
            ),
            TextButton.icon(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const PremiumPlansScreen()),
              ),
              icon: const Icon(Icons.workspace_premium_outlined, size: 18),
              label: const Text('Manage Plan'),
            ),
          ],
        ),
        const SizedBox(height: 8),
        if (host.plans.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text(
                'No subscription plans published yet.',
                style: TextStyle(fontSize: 13),
              ),
            ),
          )
        else
          ...host.plans.map(
            (plan) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: plan.isPopular
                      ? KuriColors.forestDeep
                      : (isDark ? KuriColors.darkCard : KuriColors.card),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: plan.isPopular
                        ? KuriColors.limeAccent
                        : (isDark ? KuriColors.darkBorder : KuriColors.border),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          plan.name,
                          style: TextStyle(
                            color: plan.isPopular ? Colors.white : null,
                            fontWeight: FontWeight.w800,
                            fontSize: 16,
                          ),
                        ),
                        if (plan.isPopular)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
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
                        color: plan.isPopular
                            ? KuriColors.limeAccent
                            : (isDark ? KuriColors.emerald : KuriColors.primaryGreen),
                        fontWeight: FontWeight.w900,
                        fontSize: 20,
                      ),
                    ),
                    if (plan.description.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        plan.description,
                        style: TextStyle(
                          color: plan.isPopular ? Colors.white70 : null,
                          fontSize: 12,
                        ),
                      ),
                    ],
                    const SizedBox(height: 8),
                    Text(
                      'Limits: ${plan.maxActiveSchemes == -1 ? 'Unlimited' : plan.maxActiveSchemes} schemes · ${plan.maxMembersPerScheme == -1 ? 'Unlimited' : plan.maxMembersPerScheme} members/scheme',
                      style: TextStyle(
                        color: plan.isPopular ? KuriColors.lightGreen : null,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (plan.features.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      ...plan.features.map(
                        (f) => Padding(
                          padding: const EdgeInsets.only(top: 3),
                          child: Row(
                            children: [
                              Icon(
                                Icons.check_circle_outline,
                                size: 14,
                                color: plan.isPopular
                                    ? KuriColors.limeAccent
                                    : KuriColors.secondaryGreen,
                              ),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(
                                  f,
                                  style: TextStyle(
                                    color: plan.isPopular ? Colors.white : null,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),

        const SizedBox(height: 6),
        Card(
          child: ListTile(
            leading: const Icon(Icons.receipt_long_outlined, color: KuriColors.primaryGreen),
            title: const Text(
              'Razorpay Payment History',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
            subtitle: const Text('View plan & installment payment transactions'),
            trailing: const Icon(Icons.chevron_right_rounded),
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const PaymentHistoryScreen()),
            ),
          ),
        ),
        const SizedBox(height: 10),
        Card(
          child: SwitchListTile(
            title: const Text(
              'Dark Green Fintech Theme',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
            subtitle: const Text('Switch between Light and Dark Green themes'),
            value: themeProvider.isDark,
            activeThumbColor: KuriColors.emerald,
            onChanged: (_) => themeProvider.toggleTheme(),
          ),
        ),
        const SizedBox(height: 20),
        ElevatedButton.icon(
          onPressed: auth.logout,
          style: ElevatedButton.styleFrom(
            backgroundColor: KuriColors.dangerRed,
            foregroundColor: Colors.white,
          ),
          icon: const Icon(Icons.logout_rounded),
          label: const Text('Sign Out'),
        ),
      ],
    );
  }
}
