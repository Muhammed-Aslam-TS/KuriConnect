import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../models/host_models.dart';
import '../models/lucky_draw_models.dart';
import '../providers/lucky_draw_provider.dart';
import '../widgets/status_badge.dart';

class WinnerAnnouncementScreen extends StatefulWidget {
  final SchemeModel scheme;
  final DrawSessionModel drawSession;
  final Future<void> Function(DrawSessionModel session)? onDownloadReport;

  const WinnerAnnouncementScreen({
    super.key,
    required this.scheme,
    required this.drawSession,
    this.onDownloadReport,
  });

  @override
  State<WinnerAnnouncementScreen> createState() => _WinnerAnnouncementScreenState();
}

class _WinnerAnnouncementScreenState extends State<WinnerAnnouncementScreen> {
  bool _verifying = false;
  bool? _verifiedResult;
  String? _verifyMessage;

  Future<void> _verifyIntegrity() async {
    setState(() {
      _verifying = true;
      _verifyMessage = null;
    });
    try {
      final res = await context
          .read<LuckyDrawProvider>()
          .verifyDraw(widget.drawSession.drawSessionId);
      final ok = res['verified'] == true;
      if (mounted) {
        setState(() {
          _verifiedResult = ok;
          _verifyMessage = ok
              ? 'Cryptographic SHA-256 hash & audit chain verified.'
              : 'Integrity mismatch detected!';
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _verifiedResult = false;
          _verifyMessage = e.toString();
        });
      }
    } finally {
      if (mounted) setState(() => _verifying = false);
    }
  }

  Future<void> _openCancellationDialog() async {
    String reasonCode = 'DISPUTED_ELIGIBILITY';
    final detailsCtrl = TextEditingController();

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Request Draw Cancellation'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            DropdownButtonFormField<String>(
              initialValue: reasonCode,
              decoration: const InputDecoration(labelText: 'Reason Code'),
              items: const [
                DropdownMenuItem(
                  value: 'DISPUTED_ELIGIBILITY',
                  child: Text('Disputed Eligibility'),
                ),
                DropdownMenuItem(
                  value: 'TECHNICAL_FAILURE',
                  child: Text('Technical Failure'),
                ),
                DropdownMenuItem(
                  value: 'REGULATORY_HOLD',
                  child: Text('Regulatory Hold'),
                ),
                DropdownMenuItem(
                  value: 'HOST_ERROR',
                  child: Text('Host Administrative Error'),
                ),
              ],
              onChanged: (v) {
                if (v != null) reasonCode = v;
              },
            ),
            const SizedBox(height: 12),
            TextField(
              controller: detailsCtrl,
              maxLines: 3,
              decoration: const InputDecoration(
                labelText: 'Detailed Audit Explanation (min 10 chars)',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
          ElevatedButton(
            onPressed: () async {
              try {
                await context.read<LuckyDrawProvider>().submitCancellationRequest(
                      widget.drawSession.drawSessionId,
                      reasonCode: reasonCode,
                      reasonDetails: detailsCtrl.text.trim(),
                    );
                if (ctx.mounted) Navigator.pop(ctx);
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Cancellation request submitted for Super Admin approval.'),
                    ),
                  );
                }
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx)
                      .showSnackBar(SnackBar(content: Text(e.toString())));
                }
              }
            },
            child: const Text('Submit Request'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final session = widget.drawSession;
    final winner = session.winner;

    return Scaffold(
      appBar: AppBar(title: const Text('Draw Winner Announcement')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 560),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Celebratory Green Winner Banner
                Container(
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [KuriColors.primaryGreen, KuriColors.secondaryGreen],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.circular(20),
                    boxShadow: [
                      BoxShadow(
                        color: KuriColors.primaryGreen.withValues(alpha: 0.22),
                        blurRadius: 20,
                        offset: const Offset(0, 10),
                      ),
                    ],
                  ),
                  child: Column(
                    children: [
                      Container(
                        width: 72,
                        height: 72,
                        decoration: const BoxDecoration(
                          color: Colors.white,
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.emoji_events_rounded,
                          size: 40,
                          color: KuriColors.primaryGreen,
                        ),
                      ),
                      const SizedBox(height: 14),
                      const Text(
                        'SERVER-VERIFIED LUCKY DRAW WINNER',
                        style: TextStyle(
                          color: KuriColors.lightGreen,
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.1,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        winner.fullName,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 26,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.16),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          'Member ${winner.memberNumber} · Cycle #${session.cycleNumber}',
                          style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w700,
                            fontSize: 13,
                          ),
                        ),
                      ),
                      const SizedBox(height: 18),
                      const Text(
                        'PRIZE PAYOUT',
                        style: TextStyle(
                          color: KuriColors.lightGreen,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '₹${winner.prizeAmount}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 32,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),

                // Audit & Verification Card
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              'Draw Audit Record',
                              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                            ),
                            StatusBadge(value: session.status),
                          ],
                        ),
                        const Divider(height: 22),
                        _detailRow('Scheme', '${widget.scheme.title} (${widget.scheme.schemeCode})'),
                        _detailRow('Draw Session ID', session.drawSessionId),
                        _detailRow(
                          'Finalized At',
                          session.finalizedAt?.toLocal().toString().split('.').first ?? '—',
                        ),
                        _detailRow(
                          'Participants Snapshot',
                          '${session.participantSnapshot.length} eligible members',
                        ),
                        _detailRow(
                          'Verification Hash',
                          session.verificationHash.length > 20
                              ? '${session.verificationHash.substring(0, 20)}...'
                              : session.verificationHash,
                        ),
                        if (_verifyMessage != null) ...[
                          const SizedBox(height: 12),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: _verifiedResult == true
                                  ? KuriColors.lightGreen
                                  : KuriColors.dangerBg,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  _verifiedResult == true
                                      ? Icons.verified_rounded
                                      : Icons.error_outline,
                                  size: 18,
                                  color: _verifiedResult == true
                                      ? KuriColors.primaryGreen
                                      : KuriColors.dangerRed,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    _verifyMessage!,
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: _verifiedResult == true
                                          ? KuriColors.primaryGreen
                                          : KuriColors.dangerRed,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),

                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  alignment: WrapAlignment.spaceBetween,
                  children: [
                    OutlinedButton.icon(
                      onPressed: _verifying ? null : _verifyIntegrity,
                      icon: const Icon(Icons.verified_user_outlined, size: 18),
                      label: Text(_verifying ? 'Verifying...' : 'Verify Integrity'),
                    ),
                    if (widget.onDownloadReport != null)
                      ElevatedButton.icon(
                        onPressed: () => widget.onDownloadReport!(session),
                        icon: const Icon(Icons.download_rounded, size: 18),
                        label: const Text('Download Draw Report'),
                      ),
                    if (session.status == 'FINALIZED')
                      TextButton.icon(
                        onPressed: _openCancellationDialog,
                        icon: const Icon(
                          Icons.cancel_outlined,
                          size: 18,
                          color: KuriColors.dangerRed,
                        ),
                        label: const Text(
                          'Request Cancellation',
                          style: TextStyle(color: KuriColors.dangerRed),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _detailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 13)),
          const SizedBox(width: 12),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
            ),
          ),
        ],
      ),
    );
  }
}
