import 'package:material_ui/material_ui.dart';
import '../config/app_theme.dart';

/// Entry point for the Lucky Draw module (completed in Phases 5 & 6).
class LuckyDrawPlaceholderScreen extends StatelessWidget {
  const LuckyDrawPlaceholderScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: Card(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 68,
                    height: 68,
                    decoration: BoxDecoration(
                      color: isDark
                          ? KuriColors.darkLightGreenTint
                          : KuriColors.lightGreen,
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      Icons.casino_rounded,
                      size: 36,
                      color: isDark ? KuriColors.emerald : KuriColors.primaryGreen,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Lucky Draw Module',
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Server-side CSPRNG draw execution (Phase 5) and the deterministic Green & White spinning wheel animation (Phase 6) attach directly to this Host module.',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: isDark
                              ? KuriColors.darkSecondaryText
                              : KuriColors.secondaryText,
                        ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
