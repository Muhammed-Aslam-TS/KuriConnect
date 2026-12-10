import 'dart:math' as math;
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../config/app_theme.dart';
import '../providers/auth_provider.dart';
import '../providers/theme_provider.dart';
import '../utils/validators.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();

  bool _isRegisterMode = false;
  bool _submitted = false;
  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;
  bool _busy = false;
  String? _error;
  String? _success;

  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _confirmPasswordCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _businessCtrl = TextEditingController();
  final _licenseCtrl = TextEditingController();
  String _jurisdiction = 'IN-KL';

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    _confirmPasswordCtrl.dispose();
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _businessCtrl.dispose();
    _licenseCtrl.dispose();
    super.dispose();
  }

  void _toggleMode() {
    _formKey.currentState?.reset();
    _confirmPasswordCtrl.clear();
    setState(() {
      _isRegisterMode = !_isRegisterMode;
      _submitted = false;
      _error = null;
      _success = null;
    });
  }

  Future<void> _submit() async {
    setState(() {
      _submitted = true;
      _error = null;
      _success = null;
    });

    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }

    setState(() => _busy = true);
    final auth = context.read<AuthProvider>();
    try {
      if (_isRegisterMode) {
        final msg = await auth.registerHost(
          fullName: _nameCtrl.text,
          email: _emailCtrl.text,
          phone: _phoneCtrl.text,
          password: _passwordCtrl.text,
          businessName: _businessCtrl.text,
          jurisdiction: _jurisdiction,
          licenseNumber: _licenseCtrl.text,
        );
        if (mounted) {
          _formKey.currentState?.reset();
          _passwordCtrl.clear();
          _confirmPasswordCtrl.clear();
          setState(() {
            _success = msg;
            _isRegisterMode = false;
            _submitted = false;
          });
        }
      } else {
        await auth.login(_emailCtrl.text, _passwordCtrl.text);
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeProvider = context.watch<ThemeProvider>();
    final isDark = themeProvider.isDark;

    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            colors: [KuriColors.forestDeep, KuriColors.forestSurface, KuriColors.primaryGreen],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 440),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Top bar with KuriConnect brand + theme toggle
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 40,
                              height: 40,
                              decoration: BoxDecoration(
                                color: KuriColors.limeAccent,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Icon(
                                Icons.account_balance_rounded,
                                color: KuriColors.forestDeep,
                                size: 22,
                              ),
                            ),
                            const SizedBox(width: 10),
                            const Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'KuriConnect',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 19,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                                Text(
                                  'CHITTY HOST PORTAL',
                                  style: TextStyle(
                                    color: KuriColors.limeAccent,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: 1.1,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                        IconButton(
                          onPressed: themeProvider.toggleTheme,
                          tooltip: 'Toggle Light/Dark Theme',
                          style: IconButton.styleFrom(
                            backgroundColor: Colors.white.withValues(alpha: 0.14),
                          ),
                          icon: Icon(
                            isDark ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
                            color: Colors.white,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),

                    // Tilted Floating Fintech Cards Visual
                    if (!_isRegisterMode) ...[
                      SizedBox(
                        height: 142,
                        child: Stack(
                          alignment: Alignment.center,
                          children: [
                            Transform.translate(
                              offset: const Offset(-26, -8),
                              child: Transform.rotate(
                                angle: -0.10,
                                child: Container(
                                  width: 220,
                                  height: 106,
                                  padding: const EdgeInsets.all(14),
                                  decoration: BoxDecoration(
                                    gradient: const LinearGradient(
                                      colors: [Color(0xFFD9F99D), KuriColors.limeAccent],
                                    ),
                                    borderRadius: BorderRadius.circular(18),
                                    boxShadow: [
                                      BoxShadow(
                                        color: Colors.black.withValues(alpha: 0.2),
                                        blurRadius: 16,
                                        offset: const Offset(0, 8),
                                      ),
                                    ],
                                  ),
                                  child: const Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        'VERIFIED POOL',
                                        style: TextStyle(
                                          color: KuriColors.forestDeep,
                                          fontSize: 9,
                                          fontWeight: FontWeight.w800,
                                          letterSpacing: 0.8,
                                        ),
                                      ),
                                      Text(
                                        'Verified Pools',
                                        style: TextStyle(
                                          color: KuriColors.forestDeep,
                                          fontSize: 16,
                                          fontWeight: FontWeight.w900,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            Transform.translate(
                              offset: const Offset(28, 12),
                              child: Transform.rotate(
                                angle: math.pi / 36,
                                child: Container(
                                  width: 220,
                                  height: 106,
                                  padding: const EdgeInsets.all(14),
                                  decoration: BoxDecoration(
                                    gradient: const LinearGradient(
                                      colors: [KuriColors.emerald, Color(0xFF4ADE80)],
                                    ),
                                    borderRadius: BorderRadius.circular(18),
                                    boxShadow: [
                                      BoxShadow(
                                        color: Colors.black.withValues(alpha: 0.25),
                                        blurRadius: 18,
                                        offset: const Offset(0, 10),
                                      ),
                                    ],
                                  ),
                                  child: const Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Row(
                                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                        children: [
                                          Text(
                                            'LUCKY DRAW',
                                            style: TextStyle(
                                              color: KuriColors.forestDeep,
                                              fontSize: 9,
                                              fontWeight: FontWeight.w800,
                                              letterSpacing: 0.8,
                                            ),
                                          ),
                                          Icon(
                                            Icons.verified_rounded,
                                            size: 16,
                                            color: KuriColors.forestDeep,
                                          ),
                                        ],
                                      ),
                                      Text(
                                        'Server-Audited',
                                        style: TextStyle(
                                          color: KuriColors.forestDeep,
                                          fontSize: 16,
                                          fontWeight: FontWeight.w900,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 10),
                      const Text(
                        'Built for forward-looking\nChitty Hosts',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          height: 1.2,
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],

                    // Clean White / Dark Surface Auth Card with Form Validation
                    Card(
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(26),
                        side: BorderSide(
                          color: isDark ? KuriColors.darkBorder : Colors.white,
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(22),
                        child: Form(
                          key: _formKey,
                          autovalidateMode: _submitted
                              ? AutovalidateMode.onUserInteraction
                              : AutovalidateMode.disabled,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              if (_error != null) ...[
                                Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    color: KuriColors.dangerBg,
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    _error!,
                                    style: const TextStyle(
                                      color: KuriColors.dangerRed,
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 14),
                              ],
                              if (_success != null) ...[
                                Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    color: KuriColors.lightGreen,
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    _success!,
                                    style: const TextStyle(
                                      color: KuriColors.primaryGreen,
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 14),
                              ],
                              if (_isRegisterMode) ...[
                                TextFormField(
                                  controller: _nameCtrl,
                                  textInputAction: TextInputAction.next,
                                  validator: AuthFormValidators.validateFullName,
                                  decoration: const InputDecoration(
                                    labelText: 'Host Full Name',
                                    prefixIcon: Icon(Icons.person_outline),
                                  ),
                                ),
                                const SizedBox(height: 10),
                                TextFormField(
                                  controller: _businessCtrl,
                                  textInputAction: TextInputAction.next,
                                  validator: AuthFormValidators.validateBusinessName,
                                  decoration: const InputDecoration(
                                    labelText: 'Business / Foreman Name',
                                    prefixIcon: Icon(Icons.storefront_outlined),
                                  ),
                                ),
                                const SizedBox(height: 10),
                                TextFormField(
                                  controller: _phoneCtrl,
                                  keyboardType: TextInputType.phone,
                                  textInputAction: TextInputAction.next,
                                  validator: AuthFormValidators.validatePhone,
                                  decoration: const InputDecoration(
                                    labelText: 'Phone Number',
                                    hintText: '+919876543210',
                                    prefixIcon: Icon(Icons.phone_outlined),
                                  ),
                                ),
                                const SizedBox(height: 10),
                                DropdownButtonFormField<String>(
                                  initialValue: _jurisdiction,
                                  isExpanded: true,
                                  decoration: const InputDecoration(
                                    labelText: 'Jurisdiction',
                                    prefixIcon: Icon(Icons.public_outlined),
                                  ),
                                  items: const [
                                    DropdownMenuItem(
                                      value: 'IN-KL',
                                      child: Text('IN-KL (Kerala)'),
                                    ),
                                    DropdownMenuItem(
                                      value: 'IN-TN',
                                      child: Text('IN-TN (Tamil Nadu)'),
                                    ),
                                    DropdownMenuItem(
                                      value: 'IN-KA',
                                      child: Text('IN-KA (Karnataka)'),
                                    ),
                                  ],
                                  validator: (v) =>
                                      (v == null || v.isEmpty) ? 'Select a jurisdiction' : null,
                                  onChanged: (v) {
                                    if (v != null) setState(() => _jurisdiction = v);
                                  },
                                ),
                                const SizedBox(height: 10),
                                TextFormField(
                                  controller: _licenseCtrl,
                                  textInputAction: TextInputAction.next,
                                  validator: AuthFormValidators.validateLicenseNumber,
                                  decoration: const InputDecoration(
                                    labelText: 'Chit License # (Optional)',
                                    prefixIcon: Icon(Icons.badge_outlined),
                                  ),
                                ),
                                const SizedBox(height: 10),
                              ],
                              TextFormField(
                                controller: _emailCtrl,
                                keyboardType: TextInputType.emailAddress,
                                textInputAction: TextInputAction.next,
                                validator: AuthFormValidators.validateEmail,
                                decoration: const InputDecoration(
                                  labelText: 'Host Email',
                                  prefixIcon: Icon(Icons.mail_outline),
                                ),
                              ),
                              const SizedBox(height: 12),
                              TextFormField(
                                controller: _passwordCtrl,
                                obscureText: _obscurePassword,
                                textInputAction: _isRegisterMode
                                    ? TextInputAction.next
                                    : TextInputAction.done,
                                validator: _isRegisterMode
                                    ? AuthFormValidators.validateRegisterPassword
                                    : AuthFormValidators.validateLoginPassword,
                                onFieldSubmitted: (_) {
                                  if (!_isRegisterMode && !_busy) _submit();
                                },
                                decoration: InputDecoration(
                                  labelText: 'Password',
                                  helperText: _isRegisterMode
                                      ? 'Minimum 8 characters with letters and numbers'
                                      : null,
                                  prefixIcon: const Icon(Icons.lock_outline),
                                  suffixIcon: IconButton(
                                    onPressed: () => setState(
                                      () => _obscurePassword = !_obscurePassword,
                                    ),
                                    icon: Icon(
                                      _obscurePassword
                                          ? Icons.visibility_outlined
                                          : Icons.visibility_off_outlined,
                                    ),
                                  ),
                                ),
                              ),
                              if (_isRegisterMode) ...[
                                const SizedBox(height: 12),
                                TextFormField(
                                  controller: _confirmPasswordCtrl,
                                  obscureText: _obscureConfirmPassword,
                                  textInputAction: TextInputAction.done,
                                  validator: (val) =>
                                      AuthFormValidators.validateConfirmPassword(
                                    val,
                                    _passwordCtrl.text,
                                  ),
                                  onFieldSubmitted: (_) {
                                    if (!_busy) _submit();
                                  },
                                  decoration: InputDecoration(
                                    labelText: 'Confirm Password',
                                    prefixIcon: const Icon(Icons.lock_reset_outlined),
                                    suffixIcon: IconButton(
                                      onPressed: () => setState(
                                        () => _obscureConfirmPassword =
                                            !_obscureConfirmPassword,
                                      ),
                                      icon: Icon(
                                        _obscureConfirmPassword
                                            ? Icons.visibility_outlined
                                            : Icons.visibility_off_outlined,
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                              const SizedBox(height: 18),
                              ElevatedButton(
                                onPressed: _busy ? null : _submit,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: KuriColors.forestDeep,
                                  foregroundColor: Colors.white,
                                  padding: const EdgeInsets.symmetric(vertical: 15),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                ),
                                child: Row(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Text(
                                      _busy
                                          ? 'Please wait...'
                                          : _isRegisterMode
                                              ? 'Submit Host Registration'
                                              : 'Sign In as Chitty Host',
                                    ),
                                    if (!_busy) ...[
                                      const SizedBox(width: 10),
                                      Container(
                                        padding: const EdgeInsets.all(4),
                                        decoration: const BoxDecoration(
                                          color: KuriColors.limeAccent,
                                          shape: BoxShape.circle,
                                        ),
                                        child: const Icon(
                                          Icons.arrow_forward_rounded,
                                          size: 16,
                                          color: KuriColors.forestDeep,
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                              const SizedBox(height: 10),
                              TextButton(
                                onPressed: _busy ? null : _toggleMode,
                                child: Text(
                                  _isRegisterMode
                                      ? 'Already approved? Sign in'
                                      : 'New Chitty Host? Apply for onboarding',
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
