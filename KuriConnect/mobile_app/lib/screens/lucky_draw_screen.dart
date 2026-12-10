import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../models/host_models.dart';
import '../models/lucky_draw_models.dart';
import '../providers/host_provider.dart';
import '../providers/lucky_draw_provider.dart';
import '../widgets/lucky_draw_wheel.dart';
import '../widgets/status_badge.dart';
import 'draw_history_screen.dart';
import 'premium_plans_screen.dart';
import 'winner_announcement_screen.dart';

class LuckyDrawScreen extends StatefulWidget {
  final Future<void> Function(SchemeModel scheme, DrawSessionModel session)? onDownloadReport;

  const LuckyDrawScreen({super.key, this.onDownloadReport});

  @override
  State<LuckyDrawScreen> createState() => _LuckyDrawScreenState();
}

class _LuckyDrawScreenState extends State<LuckyDrawScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _spinController;
  Animation<double>? _spinAnimation;
  double _currentRotation = 0.0;
  int _lastTickIndex = -1;
  bool _isAnimating = false;

  String? _selectedSchemeId;
  int _selectedCycle = 1;
  List<LuckyDrawParticipant>? _snapshotOverride;

  @override
  void initState() {
    super.initState();
    _spinController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 5200),
    )..addListener(_onSpinTick);

    WidgetsBinding.instance.addPostFrameCallback((_) => _initDefaultScheme());
  }

  @override
  void dispose() {
    _spinController.removeListener(_onSpinTick);
    _spinController.dispose();
    super.dispose();
  }

  void _initDefaultScheme() {
    final host = context.read<HostProvider>();
    final drawSchemes = _drawEnabledSchemes(host.schemes);
    if (drawSchemes.isNotEmpty) {
      final first = drawSchemes.first;
      setState(() {
        _selectedSchemeId = first.id;
        _selectedCycle = first.currentCycle;
      });
      if (first.liveOperationsEnabled) {
        context
            .read<LuckyDrawProvider>()
            .loadDrawContext(first.id, cycle: first.currentCycle);
      }
    }
  }

  Future<void> _handleDefaultOrCustomReport(
    SchemeModel scheme,
    DrawSessionModel session,
  ) async {
    if (widget.onDownloadReport != null) {
      await widget.onDownloadReport!(scheme, session);
      return;
    }
    final pdfBytes = await context
        .read<LuckyDrawProvider>()
        .downloadDrawPdfReport(session.drawSessionId);
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('PDF Report · ${session.drawSessionId}'),
        content: Text(
          'Generated official Green & White PDF certificate (${(pdfBytes.length / 1024).toStringAsFixed(1)} KB) for ${session.winner.fullName} (${session.winner.memberNumber}).',
        ),
        actions: [
          ElevatedButton(onPressed: () => Navigator.pop(ctx), child: const Text('OK')),
        ],
      ),
    );
  }

  List<SchemeModel> _drawEnabledSchemes(List<SchemeModel> all) {
    return all.where((s) => s.mode == 'DRAW' || s.mode == 'HYBRID').toList();
  }

  void _onSpinTick() {
    if (_spinAnimation == null) return;
    setState(() {
      _currentRotation = _spinAnimation!.value;
    });

    final participants = _activeWheelParticipants();
    if (participants.isNotEmpty) {
      final sweep = WheelMath.twoPi / participants.length;
      final tickIndex = (_currentRotation / sweep).floor();
      if (tickIndex != _lastTickIndex) {
        _lastTickIndex = tickIndex;
        HapticFeedback.selectionClick();
      }
    }
  }

  List<LuckyDrawParticipant> _activeWheelParticipants() {
    if (_snapshotOverride != null) return _snapshotOverride!;
    return context.read<LuckyDrawProvider>().eligibility?.eligibleMembers ?? [];
  }

  Future<void> _startDraw(SchemeModel scheme) async {
    final luckyDraw = context.read<LuckyDrawProvider>();
    try {
      // 1. Server determines the winner BEFORE the wheel begins spinning
      final session = await luckyDraw.executeServerDraw(
        scheme.id,
        cycleNumber: _selectedCycle,
      );

      if (!mounted) return;
      final participants = session.participantSnapshot;
      setState(() {
        _snapshotOverride = participants;
        _isAnimating = true;
      });

      final targetRotation = WheelMath.calculateTargetRotation(
        startRotation: _currentRotation,
        winnerIndex: session.winner.wheelIndex,
        segmentCount: participants.length,
        fullSpins: 6,
      );

      _spinAnimation = Tween<double>(
        begin: _currentRotation,
        end: targetRotation,
      ).animate(
        CurvedAnimation(parent: _spinController, curve: Curves.easeOutQuart),
      );

      _spinController.reset();
      await _spinController.forward();

      if (!mounted) return;
      HapticFeedback.heavyImpact();
      setState(() {
        _isAnimating = false;
        _currentRotation = WheelMath.normalizeAngle(targetRotation);
        _snapshotOverride = null;
      });

      // Refresh host & draw context so anti-respin lock shows immediately
      await Future.wait([
        context.read<HostProvider>().loadDashboardAndSchemes(),
        luckyDraw.loadDrawContext(scheme.id, cycle: _selectedCycle),
      ]);

      if (!mounted) return;
      await Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => WinnerAnnouncementScreen(
            scheme: scheme,
            drawSession: session,
            onDownloadReport: (s) => _handleDefaultOrCustomReport(scheme, s),
          ),
        ),
      );
    } catch (e) {
      if (mounted) {
        setState(() {
          _isAnimating = false;
          _snapshotOverride = null;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final host = context.watch<HostProvider>();
    final luckyDraw = context.watch<LuckyDrawProvider>();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    if (host.subscriptionSummary != null &&
        !host.subscriptionSummary!.luckyDrawEnabled) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Card(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.workspace_premium_outlined,
                    size: 48,
                    color: KuriColors.primaryGreen,
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Lucky Draw Requires Plan Upgrade',
                    style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Your current ${host.subscriptionSummary?.plan?.name ?? ''} plan does not include Lucky Draw spins.',
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute(builder: (_) => const PremiumPlansScreen()),
                    ),
                    child: const Text('View & Upgrade Plans'),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    final drawSchemes = _drawEnabledSchemes(host.schemes);

    if (drawSchemes.isEmpty) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Card(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Text(
                'No DRAW or HYBRID Chitty schemes found. Create a Draw-enabled scheme in the Schemes tab first.',
                textAlign: TextAlign.center,
              ),
            ),
          ),
        ),
      );
    }

    final selectedScheme = drawSchemes.firstWhere(
      (s) => s.id == _selectedSchemeId,
      orElse: () => drawSchemes.first,
    );

    final eligibility = luckyDraw.eligibility;
    final wheelParticipants = _snapshotOverride ?? eligibility?.eligibleMembers ?? [];
    final alreadyDrawn = eligibility?.alreadyFinalizedDraw;
    final canStartDraw = selectedScheme.liveOperationsEnabled &&
        !luckyDraw.isLoading &&
        !luckyDraw.isExecuting &&
        !_isAnimating &&
        alreadyDrawn == null &&
        wheelParticipants.isNotEmpty;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Scheme & Cycle Selector Card
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Lucky Draw Control Panel',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      flex: 3,
                      child: DropdownButtonFormField<String>(
                        initialValue: selectedScheme.id,
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Active Scheme'),
                        items: drawSchemes
                            .map(
                              (s) => DropdownMenuItem(
                                value: s.id,
                                child: Text(
                                  '${s.title} (${s.schemeCode})',
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            )
                            .toList(),
                        onChanged: _isAnimating
                            ? null
                            : (id) {
                                if (id == null) return;
                                final next = drawSchemes.firstWhere((s) => s.id == id);
                                setState(() {
                                  _selectedSchemeId = next.id;
                                  _selectedCycle = next.currentCycle;
                                });
                                if (next.liveOperationsEnabled) {
                                  luckyDraw.loadDrawContext(
                                    next.id,
                                    cycle: next.currentCycle,
                                  );
                                }
                              },
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      flex: 2,
                      child: DropdownButtonFormField<int>(
                        initialValue: _selectedCycle.clamp(1, selectedScheme.totalCycles),
                        isExpanded: true,
                        decoration: const InputDecoration(labelText: 'Cycle'),
                        items: List.generate(
                          selectedScheme.totalCycles,
                          (i) => DropdownMenuItem(
                            value: i + 1,
                            child: Text('Cycle #${i + 1}'),
                          ),
                        ),
                        onChanged: _isAnimating
                            ? null
                            : (cycle) {
                                if (cycle == null) return;
                                setState(() => _selectedCycle = cycle);
                                if (selectedScheme.liveOperationsEnabled) {
                                  luckyDraw.loadDrawContext(selectedScheme.id, cycle: cycle);
                                }
                              },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    StatusBadge(value: selectedScheme.complianceStatus),
                    if (eligibility != null)
                      Chip(
                        avatar: const Icon(Icons.people_outline, size: 16),
                        label: Text(
                          '${eligibility.eligibleMembers.length} Eligible · ${eligibility.excludedMembers.length} Excluded',
                          style: const TextStyle(fontSize: 12),
                        ),
                      ),
                    if (selectedScheme.liveOperationsEnabled)
                      OutlinedButton.icon(
                        onPressed: _isAnimating
                            ? null
                            : () => luckyDraw.loadDrawContext(
                                  selectedScheme.id,
                                  cycle: _selectedCycle,
                                ),
                        icon: const Icon(Icons.sync_rounded, size: 16),
                        label: const Text('Reload Members'),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        if (!selectedScheme.liveOperationsEnabled)
          Card(
            color: KuriColors.warningBg,
            child: const Padding(
              padding: EdgeInsets.all(16),
              child: Row(
                children: [
                  Icon(Icons.lock_outline, color: KuriColors.warningAmber),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Live Lucky Draw is disabled until Super Admin legal & administrative compliance checks are approved for this scheme.',
                      style: TextStyle(
                        color: KuriColors.warningAmber,
                        fontWeight: FontWeight.w700,
                        fontSize: 13,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          )
        else ...[
          // Spinning Wheel Card
          Card(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
              child: Column(
                children: [
                  if (alreadyDrawn != null && !_isAnimating)
                    Container(
                      margin: const EdgeInsets.only(bottom: 16),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: isDark
                            ? KuriColors.darkLightGreenTint
                            : KuriColors.lightGreen,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.verified_rounded, color: KuriColors.primaryGreen),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'Cycle #$_selectedCycle finalized (${alreadyDrawn.drawSessionId}): Winner ${alreadyDrawn.winner.fullName} (${alreadyDrawn.winner.memberNumber}). Re-spinning is locked.',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: isDark
                                    ? KuriColors.darkPrimaryText
                                    : KuriColors.primaryGreen,
                              ),
                            ),
                          ),
                          TextButton(
                            onPressed: () => Navigator.of(context).push(
                              MaterialPageRoute(
                                builder: (_) => WinnerAnnouncementScreen(
                                  scheme: selectedScheme,
                                  drawSession: alreadyDrawn,
                                  onDownloadReport: (s) =>
                                      _handleDefaultOrCustomReport(selectedScheme, s),
                                ),
                              ),
                            ),
                            child: const Text('View'),
                          ),
                        ],
                      ),
                    ),

                  if (luckyDraw.isLoading)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 80),
                      child: CircularProgressIndicator(),
                    )
                  else
                    LayoutBuilder(
                      builder: (context, constraints) {
                        final wheelSize = constraints.maxWidth.clamp(260.0, 360.0);
                        return LuckyDrawWheel(
                          participants: wheelParticipants,
                          rotationRadians: _currentRotation,
                          size: wheelSize,
                        );
                      },
                    ),

                  const SizedBox(height: 22),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: canStartDraw ? () => _startDraw(selectedScheme) : null,
                      icon: Icon(
                        _isAnimating || luckyDraw.isExecuting
                            ? Icons.autorenew_rounded
                            : Icons.play_circle_fill_rounded,
                      ),
                      label: Text(
                        luckyDraw.isExecuting
                            ? 'Securing Server Draw...'
                            : _isAnimating
                                ? 'Spinning to Verified Winner...'
                                : alreadyDrawn != null
                                    ? 'Cycle #$_selectedCycle Draw Completed'
                                    : 'Start Draw',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          const SizedBox(height: 16),

          // Previous Draw History Table Preview
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Previous Draw History',
                        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                      ),
                      TextButton.icon(
                        onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => DrawHistoryScreen(scheme: selectedScheme),
                          ),
                        ),
                        icon: const Icon(Icons.history_rounded, size: 18),
                        label: const Text('Full History & Reports'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  if (luckyDraw.history.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 16),
                      child: Text(
                        'No draws have been executed for this scheme yet.',
                        style: TextStyle(fontSize: 13),
                      ),
                    )
                  else
                    ...luckyDraw.history.map(
                      (session) => ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: CircleAvatar(
                          backgroundColor: KuriColors.lightGreen,
                          foregroundColor: KuriColors.primaryGreen,
                          child: Text(
                            'C${session.cycleNumber}',
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 12,
                            ),
                          ),
                        ),
                        title: Text(
                          '${session.winner.fullName} (${session.winner.memberNumber})',
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                        ),
                        subtitle: Text(
                          '${session.drawSessionId} · Prize ₹${session.winner.prizeAmount}',
                          style: const TextStyle(fontSize: 12),
                        ),
                        trailing: StatusBadge(value: session.status),
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => WinnerAnnouncementScreen(
                              scheme: selectedScheme,
                              drawSession: session,
                              onDownloadReport: (s) =>
                                  _handleDefaultOrCustomReport(selectedScheme, s),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }
}
