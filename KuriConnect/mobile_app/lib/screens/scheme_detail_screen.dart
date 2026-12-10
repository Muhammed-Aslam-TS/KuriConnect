import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../models/host_models.dart';
import '../providers/host_provider.dart';
import '../widgets/status_badge.dart';
import 'schemes_screen.dart';

class SchemeDetailScreen extends StatefulWidget {
  final SchemeModel scheme;

  const SchemeDetailScreen({super.key, required this.scheme});

  @override
  State<SchemeDetailScreen> createState() => _SchemeDetailScreenState();
}

class _SchemeDetailScreenState extends State<SchemeDetailScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  List<MemberModel> _members = [];
  List<InstallmentRecord> _installments = [];
  List<AuctionModel> _auctions = [];
  bool _loading = true;
  late int _selectedCycle;
  late SchemeModel _scheme;

  @override
  void initState() {
    super.initState();
    _scheme = widget.scheme;
    _tabController = TabController(length: 4, vsync: this);
    _selectedCycle = _scheme.currentCycle;
    _loadData();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    final host = context.read<HostProvider>();
    try {
      final results = await Future.wait([
        host.fetchMembers(_scheme.id),
        host.fetchInstallments(_scheme.id, _selectedCycle),
        host.fetchAuctions(_scheme.id),
      ]);
      if (mounted) {
        setState(() {
          _members = results[0] as List<MemberModel>;
          _installments = results[1] as List<InstallmentRecord>;
          _auctions = results[2] as List<AuctionModel>;
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openEditSchemeSheet() async {
    final updated = await showModalBottomSheet<SchemeModel?>(
      context: context,
      isScrollControlled: true,
      builder: (_) => CreateSchemeSheet(existingScheme: _scheme),
    );
    if (updated != null && mounted) {
      setState(() {
        _scheme = updated;
        if (_selectedCycle > updated.totalCycles) {
          _selectedCycle = updated.currentCycle;
        }
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Scheme "${updated.title}" updated')),
      );
      await _loadData();
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = _scheme;

    return Scaffold(
      appBar: AppBar(
        title: Text(s.title),
        actions: [
          IconButton(
            onPressed: _openEditSchemeSheet,
            icon: const Icon(Icons.edit_outlined),
            tooltip: 'Edit Scheme',
          ),
        ],
        bottom: TabBar(
          controller: _tabController,
          isScrollable: true,
          labelColor: KuriColors.primaryGreen,
          indicatorColor: KuriColors.primaryGreen,
          tabs: const [
            Tab(text: 'Members'),
            Tab(text: 'Collections'),
            Tab(text: 'Auctions'),
            Tab(text: 'Rules & Gate'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabController,
              children: [
                _buildMembersTab(),
                _buildCollectionsTab(),
                _buildAuctionsTab(),
                _buildRulesTab(),
              ],
            ),
    );
  }

  Widget _buildMembersTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'Enrolled (${_members.length}/${_scheme.memberCapacity})',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            ElevatedButton.icon(
              onPressed: _showAddMemberDialog,
              icon: const Icon(Icons.person_add_alt_1_outlined, size: 18),
              label: const Text('Add Member'),
            ),
          ],
        ),
        const SizedBox(height: 12),
        if (_members.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(20),
              child: Text('No members enrolled yet.', textAlign: TextAlign.center),
            ),
          )
        else
          ..._members.map(
            (m) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Card(
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: KuriColors.lightGreen,
                    foregroundColor: KuriColors.primaryGreen,
                    child: Text(
                      m.memberNumber.replaceAll('M-', ''),
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                    ),
                  ),
                  title: Text(m.fullName, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${m.memberNumber} · ${m.phone}'),
                  trailing: m.hasWon
                      ? StatusBadge(value: 'WON C${m.wonCycle ?? ''}')
                      : StatusBadge(value: m.status),
                ),
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildCollectionsTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'Cycle #$_selectedCycle Collections',
              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
            ),
            DropdownButton<int>(
              value: _selectedCycle,
              items: List.generate(
                _scheme.totalCycles,
                (i) => DropdownMenuItem(value: i + 1, child: Text('Cycle ${i + 1}')),
              ),
              onChanged: (val) {
                if (val != null) {
                  setState(() => _selectedCycle = val);
                  _loadData();
                }
              },
            ),
          ],
        ),
        const SizedBox(height: 12),
        ..._installments.map(
          (rec) => Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Card(
              child: ListTile(
                title: Text(
                  '${rec.fullName} (${rec.memberNumber})',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  rec.dueDate != null
                      ? 'Paid ₹${rec.amountPaid} / ₹${rec.amountDue} · Due ${rec.dueDate!.toLocal().toString().split(' ').first}'
                      : 'Paid ₹${rec.amountPaid} / ₹${rec.amountDue}',
                ),
                trailing: rec.paymentStatus == 'PAID'
                    ? const StatusBadge(value: 'PAID')
                    : Wrap(
                        spacing: 6,
                        children: [
                          ElevatedButton(
                            onPressed: () async {
                              try {
                                await context
                                    .read<HostProvider>()
                                    .payInstallmentViaRazorpay(
                                      _scheme.id,
                                      memberId: rec.memberId,
                                      cycleNumber: _selectedCycle,
                                    );
                                await _loadData();
                              } catch (e) {
                                if (mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(content: Text(e.toString())),
                                  );
                                }
                              }
                            },
                            style: ElevatedButton.styleFrom(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 8,
                              ),
                            ),
                            child: const Text('Razorpay', style: TextStyle(fontSize: 12)),
                          ),
                          OutlinedButton(
                            onPressed: () async {
                              await context.read<HostProvider>().recordInstallment(
                                    _scheme.id,
                                    memberId: rec.memberId,
                                    cycleNumber: _selectedCycle,
                                    amountPaid: double.tryParse(rec.amountDue) ?? 0,
                                  );
                              await _loadData();
                            },
                            style: OutlinedButton.styleFrom(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 8,
                              ),
                            ),
                            child: const Text('Cash', style: TextStyle(fontSize: 12)),
                          ),
                        ],
                      ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildAuctionsTab() {
    final s = _scheme;
    if (s.mode == 'DRAW') {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Text(
            'This scheme is configured as DRAW-ONLY. Use the Lucky Draw module to run cycle draws.',
            textAlign: TextAlign.center,
          ),
        ),
      );
    }

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (!s.liveOperationsEnabled)
          const Card(
            color: KuriColors.warningBg,
            child: Padding(
              padding: EdgeInsets.all(14),
              child: Text(
                'Live auctions are locked until Super Admin legal & administrative compliance is approved.',
                style: TextStyle(color: KuriColors.warningAmber, fontWeight: FontWeight.w600),
              ),
            ),
          )
        else
          Align(
            alignment: Alignment.centerRight,
            child: ElevatedButton.icon(
              onPressed: () async {
                try {
                  await context.read<HostProvider>().openAuction(s.id, _selectedCycle);
                  await _loadData();
                } catch (e) {
                  if (mounted) {
                    ScaffoldMessenger.of(context)
                        .showSnackBar(SnackBar(content: Text(e.toString())));
                  }
                }
              },
              icon: const Icon(Icons.gavel_rounded, size: 18),
              label: Text('Open Cycle #$_selectedCycle Auction'),
            ),
          ),
        const SizedBox(height: 12),
        ..._auctions.map(
          (a) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Cycle #${a.cycleNumber} Auction',
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                        StatusBadge(value: a.status),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text('Submitted bids: ${a.bidCount}'),
                    if (a.winnerName != null)
                      Text(
                        'Winner: ${a.winnerName} (${a.winnerNumber}) · Prize ₹${a.prizeAmount}',
                        style: const TextStyle(
                          color: KuriColors.primaryGreen,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    if (a.status == 'OPEN') ...[
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          OutlinedButton(
                            onPressed: () => _showBidDialog(a.id),
                            child: const Text('Add Bid'),
                          ),
                          const SizedBox(width: 8),
                          ElevatedButton(
                            onPressed: () async {
                              try {
                                await context
                                    .read<HostProvider>()
                                    .finalizeAuction(s.id, a.id);
                                await _loadData();
                              } catch (e) {
                                if (mounted) {
                                  ScaffoldMessenger.of(context)
                                      .showSnackBar(SnackBar(content: Text(e.toString())));
                                }
                              }
                            },
                            child: const Text('Finalize'),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildRulesTab() {
    final s = _scheme;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Expanded(
                      child: Text(
                        'Configured Business & Compliance Rules',
                        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                      ),
                    ),
                    OutlinedButton.icon(
                      onPressed: _openEditSchemeSheet,
                      icon: const Icon(Icons.edit_outlined, size: 16),
                      label: const Text('Edit'),
                    ),
                  ],
                ),
                const Divider(height: 22),
                _ruleRow('Scheme Code', s.schemeCode),
                _ruleRow('Selection Mode', s.mode),
                _ruleRow('Jurisdiction', s.jurisdiction),
                _ruleRow('Compliance Status', s.complianceStatus),
                _ruleRow(
                  'Live Draw / Auction Gate',
                  s.liveOperationsEnabled ? 'APPROVED & UNLOCKED' : 'LOCKED',
                ),
                _ruleRow('Prize Formula', s.prizeCalculationFormula),
                _ruleRow('Commission Rate', '${s.commissionPercent}%'),
                _ruleRow('Service Charge', '₹${s.serviceCharge}'),
                _ruleRow('Monthly Due Day', 'Day ${s.paymentDueDayOfMonth} of month'),
                _ruleRow('Require Zero Arrears', s.requireZeroArrears ? 'Yes' : 'No'),
                _ruleRow(
                  'Duplicate Winners Allowed',
                  s.allowDuplicateWinners ? 'Yes' : 'No',
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _ruleRow(String k, String v) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(k, style: const TextStyle(fontSize: 13)),
          Text(v, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
        ],
      ),
    );
  }

  Future<void> _showAddMemberDialog() async {
    final numCtrl = TextEditingController(
      text: 'M-${(_members.length + 1).toString().padLeft(3, '0')}',
    );
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Enroll Scheme Member'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: numCtrl,
              decoration: const InputDecoration(labelText: 'Member Number'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(labelText: 'Full Name'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: phoneCtrl,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Phone Number'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              await context.read<HostProvider>().addMember(_scheme.id, {
                'memberNumber': numCtrl.text,
                'fullName': nameCtrl.text,
                'phone': phoneCtrl.text,
              });
              if (ctx.mounted) Navigator.pop(ctx);
              await _loadData();
            },
            child: const Text('Enroll'),
          ),
        ],
      ),
    );
  }

  Future<void> _showBidDialog(String auctionId) async {
    if (_members.isEmpty) return;
    String selectedMemberId = _members.first.id;
    final pctCtrl = TextEditingController(text: '10');

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Record Auction Bid'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            DropdownButtonFormField<String>(
              initialValue: selectedMemberId,
              items: _members
                  .map(
                    (m) => DropdownMenuItem(
                      value: m.id,
                      child: Text('${m.memberNumber} - ${m.fullName}'),
                    ),
                  )
                  .toList(),
              onChanged: (v) {
                if (v != null) selectedMemberId = v;
              },
            ),
            const SizedBox(height: 10),
            TextField(
              controller: pctCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'Discount Bid (%)'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          ElevatedButton(
            onPressed: () async {
              await context.read<HostProvider>().submitBid(
                    _scheme.id,
                    auctionId,
                    memberId: selectedMemberId,
                    bidDiscountPercent: double.tryParse(pctCtrl.text) ?? 10,
                  );
              if (ctx.mounted) Navigator.pop(ctx);
              await _loadData();
            },
            child: const Text('Submit Bid'),
          ),
        ],
      ),
    );
  }
}
