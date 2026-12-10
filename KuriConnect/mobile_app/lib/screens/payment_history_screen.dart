import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../models/host_models.dart';
import '../providers/host_provider.dart';
import '../widgets/status_badge.dart';

class PaymentHistoryScreen extends StatefulWidget {
  const PaymentHistoryScreen({super.key});

  @override
  State<PaymentHistoryScreen> createState() => _PaymentHistoryScreenState();
}

class _PaymentHistoryScreenState extends State<PaymentHistoryScreen> {
  List<PaymentTransactionModel> _payments = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadPayments();
  }

  Future<void> _loadPayments() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await context.read<HostProvider>().fetchPayments();
      if (mounted) setState(() => _payments = list);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Razorpay Payment History')),
      body: RefreshIndicator(
        onRefresh: _loadPayments,
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null
                ? Center(child: Text(_error!))
                : _payments.isEmpty
                    ? ListView(
                        padding: const EdgeInsets.all(24),
                        children: const [
                          Card(
                            child: Padding(
                              padding: EdgeInsets.all(24),
                              child: Text(
                                'No Razorpay transactions recorded yet.',
                                textAlign: TextAlign.center,
                              ),
                            ),
                          ),
                        ],
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: _payments.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: (context, idx) {
                          final tx = _payments[idx];
                          return Card(
                            child: ListTile(
                              leading: CircleAvatar(
                                backgroundColor: KuriColors.lightGreen,
                                foregroundColor: KuriColors.primaryGreen,
                                child: const Icon(Icons.payment_rounded, size: 20),
                              ),
                              title: Text(
                                '₹${tx.amount} · ${tx.purpose.replaceAll('_', ' ')}',
                                style: const TextStyle(fontWeight: FontWeight.w700),
                              ),
                              subtitle: Text(
                                'Order: ${tx.razorpayOrderId}\n${tx.razorpayPaymentId != null ? 'Payment: ${tx.razorpayPaymentId}' : 'Awaiting settlement'}',
                                style: const TextStyle(fontSize: 12),
                              ),
                              isThreeLine: true,
                              trailing: StatusBadge(value: tx.status),
                            ),
                          );
                        },
                      ),
      ),
    );
  }
}
