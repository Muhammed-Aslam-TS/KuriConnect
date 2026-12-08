import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/auth_provider.dart';
import '../providers/theme_provider.dart';
import '../widgets/status_badge.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final themeProvider = context.watch<ThemeProvider>();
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
                      backgroundColor: KuriColors.lightGreen,
                      foregroundColor: KuriColors.primaryGreen,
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
                    const Text('Account & KYC Status'),
                    Row(
                      children: [
                        StatusBadge(value: user?.status ?? 'ACTIVE'),
                        const SizedBox(width: 6),
                        StatusBadge(value: user?.kycStatus ?? 'VERIFIED'),
                      ],
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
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
