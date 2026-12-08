import 'package:material_ui/material_ui.dart';
import '../config/app_theme.dart';

class StatusBadge extends StatelessWidget {
  final String value;

  const StatusBadge({super.key, required this.value});

  @override
  Widget build(BuildContext context) {
    final norm = value.toUpperCase();
    Color bg = KuriColors.lightGreen;
    Color fg = KuriColors.primaryGreen;

    if (norm.contains('PENDING') || norm == 'PARTIAL') {
      bg = KuriColors.warningBg;
      fg = KuriColors.warningAmber;
    } else if (norm == 'SUSPENDED' ||
        norm == 'REJECTED' ||
        norm == 'REVOKED' ||
        norm == 'CANCELLED' ||
        norm == 'UNPAID' ||
        norm == 'DEFAULTED') {
      bg = KuriColors.dangerBg;
      fg = KuriColors.dangerRed;
    } else if (norm == 'DRAFT') {
      bg = const Color(0xFFF1F5F9);
      fg = const Color(0xFF475569);
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        norm.replaceAll('_', ' '),
        style: TextStyle(
          color: fg,
          fontSize: 11,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.3,
        ),
      ),
    );
  }
}
