import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/host_provider.dart';
import '../widgets/status_badge.dart';
import 'scheme_detail_screen.dart';

class SchemesScreen extends StatelessWidget {
  const SchemesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final host = context.watch<HostProvider>();

    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: KuriColors.primaryGreen,
        foregroundColor: Colors.white,
        onPressed: () => _openCreateDialog(context),
        icon: const Icon(Icons.add),
        label: const Text('New Scheme'),
      ),
      body: RefreshIndicator(
        onRefresh: host.loadDashboardAndSchemes,
        child: host.schemes.isEmpty
            ? ListView(
                padding: const EdgeInsets.all(24),
                children: const [
                  Card(
                    child: Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        'No Chitty schemes found. Tap "New Scheme" to configure an Auction, Draw, or Hybrid scheme.',
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),
                ],
              )
            : ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 88),
                itemCount: host.schemes.length,
                separatorBuilder: (_, _) => const SizedBox(height: 12),
                itemBuilder: (context, index) {
                  final scheme = host.schemes[index];
                  return Card(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: () => Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (_) => SchemeDetailScreen(scheme: scheme),
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    scheme.title,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      fontSize: 16,
                                    ),
                                  ),
                                ),
                                StatusBadge(value: scheme.mode),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${scheme.schemeCode} · ${scheme.jurisdiction}',
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                            const SizedBox(height: 12),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                StatusBadge(value: scheme.complianceStatus),
                                Chip(
                                  label: Text(
                                    scheme.liveOperationsEnabled
                                        ? 'Live Ops Unlocked'
                                        : 'Compliance Locked',
                                    style: const TextStyle(fontSize: 11),
                                  ),
                                  avatar: Icon(
                                    scheme.liveOperationsEnabled
                                        ? Icons.lock_open_rounded
                                        : Icons.lock_outline_rounded,
                                    size: 14,
                                  ),
                                  visualDensity: VisualDensity.compact,
                                ),
                              ],
                            ),
                            const Divider(height: 22),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  'Pool: ₹${scheme.totalValue}',
                                  style: const TextStyle(fontWeight: FontWeight.w700),
                                ),
                                Text(
                                  'Cycle ${scheme.currentCycle}/${scheme.totalCycles}',
                                  style: const TextStyle(fontSize: 12),
                                ),
                              ],
                            ),
                            if (scheme.complianceStatus == 'DRAFT') ...[
                              const SizedBox(height: 12),
                              Align(
                                alignment: Alignment.centerRight,
                                child: OutlinedButton.icon(
                                  onPressed: () async {
                                    await host.submitForCompliance(scheme.id);
                                    if (context.mounted) {
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        const SnackBar(
                                          content: Text(
                                            'Submitted for Super Admin compliance review.',
                                          ),
                                        ),
                                      );
                                    }
                                  },
                                  icon: const Icon(Icons.send_outlined, size: 16),
                                  label: const Text('Submit for Compliance'),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  );
                },
              ),
      ),
    );
  }

  Future<void> _openCreateDialog(BuildContext context) async {
    final host = context.read<HostProvider>();
    final codeCtrl = TextEditingController(
      text: 'KC-${DateTime.now().millisecondsSinceEpoch % 10000}',
    );
    final titleCtrl = TextEditingController();
    final totalCtrl = TextEditingController(text: '100000');
    final capCtrl = TextEditingController(text: '10');
    final commCtrl = TextEditingController(text: '5');
    String mode = 'DRAW';
    String jurisdiction = host.jurisdictions.isNotEmpty
        ? host.jurisdictions.first.code
        : 'IN-KL';
    bool allowDuplicate = false;
    bool requireZeroArrears = true;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            return Padding(
              padding: EdgeInsets.fromLTRB(
                20,
                20,
                20,
                MediaQuery.of(ctx).viewInsets.bottom + 20,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'Configure New Chitty Scheme',
                      style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: codeCtrl,
                      decoration: const InputDecoration(labelText: 'Scheme Code'),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: titleCtrl,
                      decoration: const InputDecoration(labelText: 'Scheme Title'),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: DropdownButtonFormField<String>(
                            initialValue: mode,
                            isExpanded: true,
                            decoration: const InputDecoration(labelText: 'Mode'),
                            items: const [
                              DropdownMenuItem(value: 'DRAW', child: Text('DRAW')),
                              DropdownMenuItem(value: 'AUCTION', child: Text('AUCTION')),
                              DropdownMenuItem(value: 'HYBRID', child: Text('HYBRID')),
                            ],
                            onChanged: (v) {
                              if (v != null) setModalState(() => mode = v);
                            },
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: DropdownButtonFormField<String>(
                            initialValue: jurisdiction,
                            isExpanded: true,
                            decoration: const InputDecoration(labelText: 'Jurisdiction'),
                            items: const [
                              DropdownMenuItem(value: 'IN-KL', child: Text('IN-KL')),
                              DropdownMenuItem(value: 'IN-TN', child: Text('IN-TN')),
                              DropdownMenuItem(value: 'IN-KA', child: Text('IN-KA')),
                            ],
                            onChanged: (v) {
                              if (v != null) setModalState(() => jurisdiction = v);
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: totalCtrl,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'Total Pool (₹)'),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: TextField(
                            controller: capCtrl,
                            keyboardType: TextInputType.number,
                            decoration: const InputDecoration(labelText: 'Members / Cycles'),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: commCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Host Commission (%)'),
                    ),
                    const SizedBox(height: 8),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('Require Zero Arrears for Draw/Auction'),
                      value: requireZeroArrears,
                      onChanged: (v) => setModalState(() => requireZeroArrears = v),
                    ),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('Allow Duplicate Winners'),
                      value: allowDuplicate,
                      onChanged: (v) => setModalState(() => allowDuplicate = v),
                    ),
                    const SizedBox(height: 12),
                    ElevatedButton(
                      onPressed: () async {
                        try {
                          await host.createScheme({
                            'schemeCode': codeCtrl.text,
                            'title': titleCtrl.text,
                            'mode': mode,
                            'jurisdiction': jurisdiction,
                            'totalValue': double.tryParse(totalCtrl.text) ?? 100000,
                            'memberCapacity': int.tryParse(capCtrl.text) ?? 10,
                            'commissionPercent': double.tryParse(commCtrl.text) ?? 5,
                            'rules': {
                              'allowDuplicateWinners': allowDuplicate,
                              'requireZeroArrears': requireZeroArrears,
                            },
                          });
                          if (ctx.mounted) Navigator.pop(ctx);
                        } catch (e) {
                          if (ctx.mounted) {
                            ScaffoldMessenger.of(ctx).showSnackBar(
                              SnackBar(content: Text(e.toString())),
                            );
                          }
                        }
                      },
                      child: const Text('Create Draft Scheme'),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }
}
