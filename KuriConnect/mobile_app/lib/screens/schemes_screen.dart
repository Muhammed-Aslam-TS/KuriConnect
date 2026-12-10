import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../models/host_models.dart';
import '../providers/host_provider.dart';
import '../utils/validators.dart';
import '../widgets/status_badge.dart';
import 'premium_plans_screen.dart';
import 'scheme_detail_screen.dart';

class SchemesScreen extends StatelessWidget {
  const SchemesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final host = context.watch<HostProvider>();

    final summary = host.subscriptionSummary;
    final limitReached = summary?.isSchemeLimitReached == true;

    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: limitReached ? KuriColors.warningAmber : KuriColors.primaryGreen,
        foregroundColor: Colors.white,
        onPressed: limitReached
            ? () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const PremiumPlansScreen()),
                )
            : () => _openCreateDialog(context),
        icon: Icon(limitReached ? Icons.workspace_premium_outlined : Icons.add),
        label: Text(limitReached ? 'Upgrade Plan' : 'New Scheme'),
      ),
      body: RefreshIndicator(
        onRefresh: host.loadDashboardAndSchemes,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 88),
          children: [
            if (summary != null && summary.hasPlan)
              Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Card(
                  color: limitReached ? KuriColors.warningBg : KuriColors.lightGreen,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    child: Row(
                      children: [
                        Icon(
                          Icons.workspace_premium_outlined,
                          size: 18,
                          color: limitReached
                              ? KuriColors.warningAmber
                              : KuriColors.primaryGreen,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            summary.maxActiveSchemes == -1
                                ? '${summary.plan?.name ?? 'Plan'}: ${summary.activeSchemesCount} active schemes (Unlimited)'
                                : '${summary.plan?.name ?? 'Plan'}: ${summary.activeSchemesCount}/${summary.maxActiveSchemes} active schemes · Max ${summary.maxMembersPerScheme} members',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: limitReached
                                  ? KuriColors.warningAmber
                                  : KuriColors.primaryGreen,
                            ),
                          ),
                        ),
                        TextButton(
                          onPressed: () => Navigator.of(context).push(
                            MaterialPageRoute(builder: (_) => const PremiumPlansScreen()),
                          ),
                          child: const Text('Plans'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            if (host.schemes.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Text(
                    'No Chitty schemes found. Tap "New Scheme" to configure an Auction, Draw, or Hybrid scheme.',
                    textAlign: TextAlign.center,
                  ),
                ),
              )
            else
              ...host.schemes.map(
                (scheme) => Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Card(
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
                                IconButton(
                                  onPressed: () => _openEditDialog(context, scheme),
                                  icon: const Icon(Icons.edit_outlined, size: 20),
                                  tooltip: 'Edit Scheme',
                                  color: KuriColors.primaryGreen,
                                  visualDensity: VisualDensity.compact,
                                  constraints: const BoxConstraints(),
                                  padding: const EdgeInsets.only(right: 6),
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
                                StatusBadge(value: scheme.status),
                                Chip(
                                  label: Text(
                                    scheme.liveOperationsEnabled
                                        ? 'Live Ready'
                                        : 'Inactive',
                                    style: const TextStyle(fontSize: 11),
                                  ),
                                  avatar: Icon(
                                    scheme.liveOperationsEnabled
                                        ? Icons.check_circle_outline_rounded
                                        : Icons.pause_circle_outline_rounded,
                                    size: 14,
                                  ),
                                  visualDensity: VisualDensity.compact,
                                ),
                                Chip(
                                  label: Text(
                                    'Due Day: ${scheme.paymentDueDayOfMonth}',
                                    style: const TextStyle(fontSize: 11),
                                  ),
                                  avatar: const Icon(Icons.event_available_outlined, size: 14),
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
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _openCreateDialog(BuildContext context) async {
    await showModalBottomSheet<SchemeModel?>(
      context: context,
      isScrollControlled: true,
      builder: (_) => const CreateSchemeSheet(),
    );
  }

  Future<void> _openEditDialog(BuildContext context, SchemeModel scheme) async {
    final updated = await showModalBottomSheet<SchemeModel?>(
      context: context,
      isScrollControlled: true,
      builder: (_) => CreateSchemeSheet(existingScheme: scheme),
    );
    if (updated != null && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Scheme "${updated.title}" updated')),
      );
    }
  }
}

class CreateSchemeSheet extends StatefulWidget {
  final SchemeModel? existingScheme;

  const CreateSchemeSheet({super.key, this.existingScheme});

  @override
  State<CreateSchemeSheet> createState() => _CreateSchemeSheetState();
}

class _CreateSchemeSheetState extends State<CreateSchemeSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _codeCtrl;
  final _titleCtrl = TextEditingController();
  final _totalCtrl = TextEditingController();
  final _capCtrl = TextEditingController();
  final _commCtrl = TextEditingController();
  final _serviceChargeCtrl = TextEditingController();
  final _dueDayCtrl = TextEditingController(text: '10');

  String _mode = 'DRAW';
  String _jurisdiction = '';
  String _status = 'ACTIVE';
  bool _allowDuplicate = false;
  bool _requireZeroArrears = true;
  bool _submitted = false;
  bool _submitting = false;
  String? _apiError;

  bool get _isEditing => widget.existingScheme != null;

  String _formatNumericInput(String raw, {bool emptyIfZero = false}) {
    final parsed = double.tryParse(raw.trim());
    if (parsed == null) return raw.trim();
    if (emptyIfZero && parsed == 0) return '';
    if (parsed == parsed.roundToDouble()) {
      return parsed.toInt().toString();
    }
    return parsed.toString();
  }

  @override
  void initState() {
    super.initState();
    final existing = widget.existingScheme;
    if (existing != null) {
      _codeCtrl = TextEditingController(text: existing.schemeCode);
      _titleCtrl.text = existing.title;
      _totalCtrl.text = _formatNumericInput(existing.totalValue);
      _capCtrl.text = existing.memberCapacity.toString();
      _commCtrl.text = _formatNumericInput(
        existing.commissionPercent,
        emptyIfZero: true,
      );
      _serviceChargeCtrl.text = _formatNumericInput(
        existing.serviceCharge,
        emptyIfZero: true,
      );
      _dueDayCtrl.text = existing.paymentDueDayOfMonth.toString();
      _mode = existing.mode;
      _jurisdiction = existing.jurisdiction;
      _status = const ['DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED']
              .contains(existing.status)
          ? existing.status
          : 'ACTIVE';
      _allowDuplicate = existing.allowDuplicateWinners;
      _requireZeroArrears = existing.requireZeroArrears;
      return;
    }

    _codeCtrl = TextEditingController(
      text: 'KC-${DateTime.now().millisecondsSinceEpoch % 10000}',
    );
    final jurisdictions = context.read<HostProvider>().jurisdictions;
    if (jurisdictions.isNotEmpty) {
      _jurisdiction = jurisdictions.first.code;
      if (!jurisdictions.first.permittedModes.contains(_mode)) {
        _mode = jurisdictions.first.permittedModes.first;
      }
    }
  }

  @override
  void dispose() {
    _codeCtrl.dispose();
    _titleCtrl.dispose();
    _totalCtrl.dispose();
    _capCtrl.dispose();
    _commCtrl.dispose();
    _serviceChargeCtrl.dispose();
    _dueDayCtrl.dispose();
    super.dispose();
  }

  JurisdictionRuleModel? _selectedRule(List<JurisdictionRuleModel> list) {
    for (final rule in list) {
      if (rule.code == _jurisdiction) return rule;
    }
    return null;
  }

  Future<void> _handleSubmit() async {
    setState(() {
      _submitted = true;
      _apiError = null;
    });

    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }

    setState(() => _submitting = true);
    try {
      final totalValue = double.parse(_totalCtrl.text.trim());
      final memberCapacity = int.parse(_capCtrl.text.trim());
      final commText = _commCtrl.text.trim();
      final serviceText = _serviceChargeCtrl.text.trim();
      final commissionPercent = commText.isEmpty ? 0.0 : double.parse(commText);
      final serviceCharge = serviceText.isEmpty ? 0.0 : double.parse(serviceText);
      final dueDay = int.parse(_dueDayCtrl.text.trim());

      if (_isEditing) {
        final updated = await context.read<HostProvider>().updateScheme(
          widget.existingScheme!.id,
          {
            'title': _titleCtrl.text.trim(),
            'mode': _mode,
            'jurisdiction': _jurisdiction,
            'totalValue': totalValue,
            'memberCapacity': memberCapacity,
            'commissionPercent': commissionPercent,
            'serviceCharge': serviceCharge,
            'paymentDueDayOfMonth': dueDay,
            'status': _status,
            'rules': {
              'allowDuplicateWinners': _allowDuplicate,
              'requireZeroArrears': _requireZeroArrears,
            },
          },
        );
        if (mounted) Navigator.pop(context, updated);
      } else {
        await context.read<HostProvider>().createScheme({
          'schemeCode': _codeCtrl.text.trim().toUpperCase(),
          'title': _titleCtrl.text.trim(),
          'mode': _mode,
          'jurisdiction': _jurisdiction,
          'totalValue': totalValue,
          'memberCapacity': memberCapacity,
          'commissionPercent': commissionPercent,
          'serviceCharge': serviceCharge,
          'paymentDueDayOfMonth': dueDay,
          'rules': {
            'allowDuplicateWinners': _allowDuplicate,
            'requireZeroArrears': _requireZeroArrears,
          },
        });
        if (mounted) Navigator.pop(context);
      }
    } catch (e) {
      if (mounted) setState(() => _apiError = e.toString());
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final host = context.watch<HostProvider>();
    final selectedRule = _selectedRule(host.jurisdictions);
    final maxComm = selectedRule != null
        ? (double.tryParse(selectedRule.maxCommissionPercent) ?? 5.0)
        : 20.0;

    final parsedTotal = double.tryParse(_totalCtrl.text.trim());
    final parsedCap = int.tryParse(_capCtrl.text.trim());
    final perCycleInstallment =
        (parsedTotal != null && parsedTotal > 0 && parsedCap != null && parsedCap >= 2)
            ? (parsedTotal / parsedCap).toStringAsFixed(2)
            : null;

    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        20,
        20,
        MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      child: SingleChildScrollView(
        child: Form(
          key: _formKey,
          autovalidateMode: _submitted
              ? AutovalidateMode.onUserInteraction
              : AutovalidateMode.disabled,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                _isEditing ? 'Edit Chitty Scheme' : 'Configure New Chitty Scheme',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 14),
              if (_apiError != null) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: KuriColors.dangerBg,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    _apiError!,
                    style: const TextStyle(
                      color: KuriColors.dangerRed,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(height: 12),
              ],
              TextFormField(
                controller: _codeCtrl,
                readOnly: _isEditing,
                enabled: !_isEditing,
                textInputAction: TextInputAction.next,
                validator: _isEditing ? null : SchemeFormValidators.validateSchemeCode,
                decoration: InputDecoration(
                  labelText: 'Scheme Code',
                  hintText: 'KC-2026-01',
                  helperText: _isEditing ? 'Scheme code cannot be changed' : null,
                ),
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _titleCtrl,
                textInputAction: TextInputAction.next,
                validator: SchemeFormValidators.validateSchemeTitle,
                decoration: const InputDecoration(
                  labelText: 'Scheme Title',
                  hintText: 'Emerald Monthly Draw Kuri',
                ),
              ),
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _mode,
                      isExpanded: true,
                      decoration: InputDecoration(
                        labelText: 'Mode',
                        helperText: selectedRule != null
                            ? 'Allowed: ${selectedRule.permittedModes.join(', ')}'
                            : null,
                        helperMaxLines: 2,
                      ),
                      items: const [
                        DropdownMenuItem(value: 'DRAW', child: Text('DRAW')),
                        DropdownMenuItem(value: 'AUCTION', child: Text('AUCTION')),
                        DropdownMenuItem(value: 'HYBRID', child: Text('HYBRID')),
                      ],
                      validator: (v) => SchemeFormValidators.validateModeForJurisdiction(
                        v,
                        selectedRule?.permittedModes,
                        selectedRule?.code,
                      ),
                      onChanged: (v) {
                        if (v != null) setState(() => _mode = v);
                      },
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _jurisdiction.isNotEmpty ? _jurisdiction : null,
                      isExpanded: true,
                      decoration: const InputDecoration(labelText: 'Jurisdiction'),
                      hint: const Text('No rules loaded'),
                      items: [
                        ...host.jurisdictions.map(
                          (j) => DropdownMenuItem(
                            value: j.code,
                            child: Text(j.code),
                          ),
                        ),
                        if (_jurisdiction.isNotEmpty &&
                            !host.jurisdictions.any((j) => j.code == _jurisdiction))
                          DropdownMenuItem(
                            value: _jurisdiction,
                            child: Text(_jurisdiction),
                          ),
                      ],
                      validator: SchemeFormValidators.validateJurisdiction,
                      onChanged: (v) {
                        if (v != null) setState(() => _jurisdiction = v);
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _totalCtrl,
                      keyboardType: TextInputType.number,
                      textInputAction: TextInputAction.next,
                      validator: SchemeFormValidators.validateTotalPool,
                      onChanged: (_) => setState(() {}),
                      decoration: const InputDecoration(
                        labelText: 'Total Pool (₹)',
                        hintText: '100000',
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextFormField(
                      controller: _capCtrl,
                      keyboardType: TextInputType.number,
                      textInputAction: TextInputAction.next,
                      validator: SchemeFormValidators.validateMemberCapacity,
                      onChanged: (_) => setState(() {}),
                      decoration: const InputDecoration(
                        labelText: 'Members / Cycles',
                        hintText: '10',
                      ),
                    ),
                  ),
                ],
              ),
              if (perCycleInstallment != null) ...[
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: KuriColors.lightGreen,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    'Calculated Installment: ₹$perCycleInstallment / cycle',
                    style: const TextStyle(
                      color: KuriColors.primaryGreen,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _commCtrl,
                      keyboardType: TextInputType.number,
                      textInputAction: TextInputAction.next,
                      validator: (v) => SchemeFormValidators.validateCommissionPercent(
                        v,
                        maxAllowed: maxComm,
                      ),
                      decoration: InputDecoration(
                        labelText: 'Host Commission (%)',
                        hintText: 'Optional (0)',
                        helperText: selectedRule != null
                            ? 'Optional · Max ${selectedRule.maxCommissionPercent}%'
                            : 'Optional · 0%–20%',
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextFormField(
                      controller: _serviceChargeCtrl,
                      keyboardType: TextInputType.number,
                      textInputAction: TextInputAction.next,
                      validator: SchemeFormValidators.validateServiceCharge,
                      decoration: const InputDecoration(
                        labelText: 'Service Charge (₹)',
                        hintText: 'Optional (0)',
                        helperText: 'Optional flat fee',
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _dueDayCtrl,
                keyboardType: TextInputType.number,
                textInputAction: TextInputAction.done,
                validator: SchemeFormValidators.validatePaymentDueDay,
                decoration: const InputDecoration(
                  labelText: 'Monthly Payment Due Day (1–31)',
                  hintText: '10',
                  helperText: 'Deadline day each month (e.g., 10 = 10th of every month)',
                  prefixIcon: Icon(Icons.event_available_outlined),
                ),
              ),
              if (_isEditing) ...[
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: _status,
                  isExpanded: true,
                  decoration: const InputDecoration(labelText: 'Scheme Status'),
                  items: const [
                    DropdownMenuItem(value: 'ACTIVE', child: Text('ACTIVE')),
                    DropdownMenuItem(value: 'DRAFT', child: Text('DRAFT')),
                    DropdownMenuItem(value: 'COMPLETED', child: Text('COMPLETED')),
                    DropdownMenuItem(value: 'CANCELLED', child: Text('CANCELLED')),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _status = v);
                  },
                ),
              ],
              const SizedBox(height: 8),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Require Zero Arrears for Draw/Auction'),
                value: _requireZeroArrears,
                onChanged: (v) => setState(() => _requireZeroArrears = v),
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Allow Duplicate Winners'),
                value: _allowDuplicate,
                onChanged: (v) => setState(() => _allowDuplicate = v),
              ),
              const SizedBox(height: 12),
              ElevatedButton(
                onPressed: _submitting ? null : _handleSubmit,
                child: Text(
                  _submitting
                      ? (_isEditing ? 'Saving Changes...' : 'Creating Scheme...')
                      : (_isEditing ? 'Save Changes' : 'Create Scheme'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
