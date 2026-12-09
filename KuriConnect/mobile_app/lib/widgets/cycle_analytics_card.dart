import 'package:material_ui/material_ui.dart';
import '../config/app_theme.dart';
import '../models/host_models.dart';

/// Green & Lime Analytics Card inspired by modern fintech bar-chart dashboards.
class CycleAnalyticsCard extends StatefulWidget {
  final List<SchemeModel> schemes;
  final String totalCollected;
  final VoidCallback onOpenLuckyDraw;

  const CycleAnalyticsCard({
    super.key,
    required this.schemes,
    required this.totalCollected,
    required this.onOpenLuckyDraw,
  });

  @override
  State<CycleAnalyticsCard> createState() => _CycleAnalyticsCardState();
}

class _CycleAnalyticsCardState extends State<CycleAnalyticsCard> {
  int _selectedMode = 0; // 0 = Collections, 1 = Pools
  int _activeBarIndex = 4;

  @override
  Widget build(BuildContext context) {
    final labels = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'];
    final ratios = _selectedMode == 0
        ? [0.42, 0.56, 0.48, 0.64, 0.88, 0.52, 0.45]
        : [0.35, 0.62, 0.74, 0.50, 0.92, 0.68, 0.55];

    final activeSchemeCount = widget.schemes.where((s) => s.liveOperationsEnabled).length;
    final headlineValue = _selectedMode == 0
        ? '₹${widget.totalCollected}'
        : '$activeSchemeCount Live Pools';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Segmented Capsule Toggle (Collections | Pools)
        Container(
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(
            color: KuriColors.forestDeep,
            borderRadius: BorderRadius.circular(999),
          ),
          child: Row(
            children: [
              _segmentButton(0, 'Collections'),
              _segmentButton(1, 'Live Pools'),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // Dark Forest-Green Chart Card
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [KuriColors.forestDeep, KuriColors.forestSurface],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(24),
            boxShadow: [
              BoxShadow(
                color: KuriColors.forestDeep.withValues(alpha: 0.16),
                blurRadius: 20,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _selectedMode == 0
                            ? 'Verified Cycle Collections'
                            : 'Active Scheme Capacity',
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.78),
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        headlineValue,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ],
                  ),
                  GestureDetector(
                    onTap: widget.onOpenLuckyDraw,
                    child: Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.14),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.north_east_rounded,
                        color: KuriColors.limeAccent,
                        size: 18,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 20),

              // Bar Chart Row with Floating White Pill on Active Bar
              SizedBox(
                height: 148,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: List.generate(labels.length, (i) {
                    final isActive = i == _activeBarIndex;
                    final barHeight = 24 + (ratios[i] * 68);
                    return Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _activeBarIndex = i),
                        behavior: HitTestBehavior.opaque,
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            if (isActive)
                              Container(
                                margin: const EdgeInsets.only(bottom: 6),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  '${(ratios[i] * 100).round()}%',
                                  style: const TextStyle(
                                    color: KuriColors.forestDeep,
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              )
                            else
                              Container(
                                width: 6,
                                height: 6,
                                margin: const EdgeInsets.only(bottom: 6),
                                decoration: BoxDecoration(
                                  color: KuriColors.limeAccent.withValues(alpha: 0.6),
                                  shape: BoxShape.circle,
                                ),
                              ),
                            AnimatedContainer(
                              duration: const Duration(milliseconds: 220),
                              width: 24,
                              height: barHeight,
                              decoration: BoxDecoration(
                                gradient: isActive
                                    ? const LinearGradient(
                                        colors: [KuriColors.limeAccent, Color(0xFF84CC16)],
                                        begin: Alignment.topCenter,
                                        end: Alignment.bottomCenter,
                                      )
                                    : null,
                                color: isActive
                                    ? null
                                    : Colors.white.withValues(alpha: 0.16),
                                borderRadius: BorderRadius.circular(10),
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              labels[i],
                              style: TextStyle(
                                color: isActive
                                    ? KuriColors.limeAccent
                                    : Colors.white.withValues(alpha: 0.65),
                                fontSize: 11,
                                fontWeight: isActive ? FontWeight.w800 : FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _segmentButton(int index, String label) {
    final selected = _selectedMode == index;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _selectedMode = index),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
            color: selected ? KuriColors.limeAccent : Colors.transparent,
            borderRadius: BorderRadius.circular(999),
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            style: TextStyle(
              color: selected ? KuriColors.forestDeep : Colors.white,
              fontWeight: FontWeight.w800,
              fontSize: 13,
            ),
          ),
        ),
      ),
    );
  }
}
