class AuthFormValidators {
  AuthFormValidators._();

  static final RegExp _emailRegex = RegExp(
    r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$',
  );
  static final RegExp _phoneRegex = RegExp(r'^\+?[0-9\s\-()]{7,20}$');

  static String? validateEmail(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'Email address is required';
    if (v.length > 180) return 'Email must be 180 characters or fewer';
    if (!_emailRegex.hasMatch(v)) return 'Enter a valid email address';
    return null;
  }

  static String? validateLoginPassword(String? value) {
    if (value == null || value.isEmpty) return 'Password is required';
    return null;
  }

  static String? validateRegisterPassword(String? value) {
    final v = value ?? '';
    if (v.isEmpty) return 'Password is required';
    if (v.length < 8) return 'Password must be at least 8 characters';
    if (v.length > 128) return 'Password must be 128 characters or fewer';
    if (!RegExp(r'[A-Za-z]').hasMatch(v) || !RegExp(r'[0-9]').hasMatch(v)) {
      return 'Include at least 1 letter and 1 number';
    }
    return null;
  }

  static String? validateConfirmPassword(String? value, String password) {
    if (value == null || value.isEmpty) return 'Please confirm your password';
    if (value != password) return 'Passwords do not match';
    return null;
  }

  static String? validateFullName(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'Full name is required';
    if (v.length < 2) return 'Name must be at least 2 characters';
    if (v.length > 120) return 'Name must be 120 characters or fewer';
    return null;
  }

  static String? validateBusinessName(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'Business / Foreman name is required';
    if (v.length < 2) return 'Business name must be at least 2 characters';
    if (v.length > 160) return 'Business name must be 160 characters or fewer';
    return null;
  }

  static String? validatePhone(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'Phone number is required';
    if (!_phoneRegex.hasMatch(v)) return 'Enter a valid phone number (7–20 digits)';
    final digitCount = v.replaceAll(RegExp(r'[^0-9]'), '').length;
    if (digitCount < 7 || digitCount > 15) {
      return 'Phone number must contain 7 to 15 digits';
    }
    return null;
  }

  static String? validateLicenseNumber(String? value) {
    final v = value?.trim() ?? '';
    if (v.length > 80) return 'License number must be 80 characters or fewer';
    return null;
  }
}

class SchemeFormValidators {
  SchemeFormValidators._();

  static final RegExp _codeRegex = RegExp(r'^[A-Za-z0-9\-_]+$');

  static String? validateSchemeCode(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'Scheme code is required';
    if (v.length < 3 || v.length > 40) return 'Code must be 3 to 40 characters';
    if (!_codeRegex.hasMatch(v)) {
      return 'Use only letters, numbers, hyphens, or underscores';
    }
    return null;
  }

  static String? validateSchemeTitle(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'Scheme title is required';
    if (v.length < 3 || v.length > 160) return 'Title must be 3 to 160 characters';
    return null;
  }

  static String? validateJurisdiction(String? value) {
    if (value == null || value.trim().isEmpty) return 'Select a jurisdiction';
    return null;
  }

  static String? validateModeForJurisdiction(
    String? mode,
    List<String>? permittedModes,
    String? jurisdictionCode,
  ) {
    if (mode == null || mode.isEmpty) return 'Select a mode';
    if (permittedModes != null &&
        permittedModes.isNotEmpty &&
        !permittedModes.contains(mode)) {
      return '$mode is not permitted in ${jurisdictionCode ?? 'selected region'}';
    }
    return null;
  }

  static String? validateTotalPool(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'Total pool amount is required';
    final parsed = double.tryParse(v);
    if (parsed == null || !parsed.isFinite || parsed <= 0) {
      return 'Enter a valid amount greater than 0';
    }
    return null;
  }

  static String? validateMemberCapacity(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'Member capacity is required';
    final parsed = int.tryParse(v);
    if (parsed == null || parsed < 2 || parsed > 500) {
      return 'Enter an integer between 2 and 500';
    }
    return null;
  }

  static String? validateCommissionPercent(
    String? value, {
    double maxAllowed = 20.0,
  }) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return null; // Optional
    final parsed = double.tryParse(v);
    if (parsed == null || !parsed.isFinite || parsed < 0) {
      return 'Enter a valid non-negative percentage';
    }
    final effectiveCap = maxAllowed.clamp(0.0, 20.0);
    if (parsed > effectiveCap) {
      return 'Cannot exceed ${effectiveCap.toStringAsFixed(2)}% cap';
    }
    return null;
  }

  static String? validateServiceCharge(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return null; // Optional
    final parsed = double.tryParse(v);
    if (parsed == null || !parsed.isFinite || parsed < 0) {
      return 'Enter a valid non-negative amount';
    }
    return null;
  }

  static String? validatePaymentDueDay(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'Monthly due day is required';
    final parsed = int.tryParse(v);
    if (parsed == null || parsed < 1 || parsed > 31) {
      return 'Enter a day between 1 and 31';
    }
    return null;
  }
}
