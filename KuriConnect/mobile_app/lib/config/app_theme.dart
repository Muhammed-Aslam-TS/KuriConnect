import 'package:material_ui/material_ui.dart';

/// Strict Green & White Fintech Color Palette (zero blue/navy blue).
class KuriColors {
  KuriColors._();

  // Brand Greens, Forest-Gradient & Electric Lime Accents
  static const Color primaryGreen = Color(0xFF166534);
  static const Color forestDeep = Color(0xFF14452F);
  static const Color forestSurface = Color(0xFF1B5E3A);
  static const Color secondaryGreen = Color(0xFF15803D);
  static const Color emerald = Color(0xFF22C55E);
  static const Color limeAccent = Color(0xFFBEF264);
  static const Color limeBright = Color(0xFFC4F542);
  static const Color lightGreen = Color(0xFFDCFCE7);
  static const Color background = Color(0xFFF5F9F5);
  static const Color card = Color(0xFFFFFFFF);
  static const Color primaryText = Color(0xFF172B1B);
  static const Color secondaryText = Color(0xFF64748B);
  static const Color border = Color(0xFFE2E8E2);

  // Dark Theme Greens
  static const Color darkBackground = Color(0xFF0B140E);
  static const Color darkCard = Color(0xFF122017);
  static const Color darkCardElevated = Color(0xFF182B1F);
  static const Color darkPrimaryText = Color(0xFFECFDF5);
  static const Color darkSecondaryText = Color(0xFF94A3B8);
  static const Color darkBorder = Color(0xFF233D2C);
  static const Color darkLightGreenTint = Color(0xFF143320);

  // Semantic non-blue status colors
  static const Color warningAmber = Color(0xFFD97706);
  static const Color warningBg = Color(0xFFFEF3C7);
  static const Color dangerRed = Color(0xFFDC2626);
  static const Color dangerBg = Color(0xFFFEE2E2);
}

class KuriTheme {
  KuriTheme._();

  static ThemeData light() {
    const colorScheme = ColorScheme(
      brightness: Brightness.light,
      primary: KuriColors.primaryGreen,
      onPrimary: Colors.white,
      primaryContainer: KuriColors.lightGreen,
      onPrimaryContainer: KuriColors.primaryGreen,
      secondary: KuriColors.secondaryGreen,
      onSecondary: Colors.white,
      secondaryContainer: KuriColors.lightGreen,
      onSecondaryContainer: KuriColors.primaryText,
      tertiary: KuriColors.emerald,
      onTertiary: Colors.white,
      error: KuriColors.dangerRed,
      onError: Colors.white,
      surface: KuriColors.card,
      onSurface: KuriColors.primaryText,
      surfaceContainerHighest: KuriColors.background,
      onSurfaceVariant: KuriColors.secondaryText,
      outline: KuriColors.border,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: KuriColors.background,
      cardTheme: CardThemeData(
        color: KuriColors.card,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: const BorderSide(color: KuriColors.border),
        ),
        margin: EdgeInsets.zero,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: KuriColors.card,
        foregroundColor: KuriColors.primaryText,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: KuriColors.primaryText,
          fontSize: 18,
          fontWeight: FontWeight.w700,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: KuriColors.card,
        indicatorColor: KuriColors.lightGreen,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 12,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? KuriColors.primaryGreen : KuriColors.secondaryText,
          );
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return IconThemeData(
            color: selected ? KuriColors.primaryGreen : KuriColors.secondaryText,
          );
        }),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: KuriColors.primaryGreen,
          foregroundColor: Colors.white,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: KuriColors.primaryGreen,
          side: const BorderSide(color: KuriColors.border),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: KuriColors.card,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: KuriColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: KuriColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: KuriColors.secondaryGreen, width: 1.5),
        ),
      ),
      dividerTheme: const DividerThemeData(color: KuriColors.border, thickness: 1),
    );
  }

  static ThemeData dark() {
    const colorScheme = ColorScheme(
      brightness: Brightness.dark,
      primary: KuriColors.emerald,
      onPrimary: KuriColors.darkBackground,
      primaryContainer: KuriColors.darkLightGreenTint,
      onPrimaryContainer: KuriColors.darkPrimaryText,
      secondary: KuriColors.secondaryGreen,
      onSecondary: Colors.white,
      secondaryContainer: KuriColors.darkCardElevated,
      onSecondaryContainer: KuriColors.darkPrimaryText,
      tertiary: KuriColors.emerald,
      onTertiary: KuriColors.darkBackground,
      error: KuriColors.dangerRed,
      onError: Colors.white,
      surface: KuriColors.darkCard,
      onSurface: KuriColors.darkPrimaryText,
      surfaceContainerHighest: KuriColors.darkBackground,
      onSurfaceVariant: KuriColors.darkSecondaryText,
      outline: KuriColors.darkBorder,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: KuriColors.darkBackground,
      cardTheme: CardThemeData(
        color: KuriColors.darkCard,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: const BorderSide(color: KuriColors.darkBorder),
        ),
        margin: EdgeInsets.zero,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: KuriColors.darkCard,
        foregroundColor: KuriColors.darkPrimaryText,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: KuriColors.darkPrimaryText,
          fontSize: 18,
          fontWeight: FontWeight.w700,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: KuriColors.darkCard,
        indicatorColor: KuriColors.darkLightGreenTint,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 12,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? KuriColors.emerald : KuriColors.darkSecondaryText,
          );
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return IconThemeData(
            color: selected ? KuriColors.emerald : KuriColors.darkSecondaryText,
          );
        }),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: KuriColors.emerald,
          foregroundColor: KuriColors.darkBackground,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: KuriColors.emerald,
          side: const BorderSide(color: KuriColors.darkBorder),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: KuriColors.darkCardElevated,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: KuriColors.darkBorder),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: KuriColors.darkBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: KuriColors.emerald, width: 1.5),
        ),
      ),
      dividerTheme: const DividerThemeData(color: KuriColors.darkBorder, thickness: 1),
    );
  }
}
