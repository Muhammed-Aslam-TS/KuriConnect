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
