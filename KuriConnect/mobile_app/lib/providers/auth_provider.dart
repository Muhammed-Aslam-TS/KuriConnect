import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/host_models.dart';
import '../services/api_client.dart';

class AuthProvider extends ChangeNotifier {
  static const _kAccess = 'kc_host_access';
  static const _kRefresh = 'kc_host_refresh';
  static const _kUser = 'kc_host_user';

  final ApiClient apiClient;
  HostUser? _user;
  bool _loading = true;

  AuthProvider({required this.apiClient}) {
    apiClient.onTokensRefreshed = (access, refresh, userMap) async {
      _user = HostUser.fromJson(userMap);
      await _persist(access, refresh, _user!);
      notifyListeners();
    };
    apiClient.onSessionExpired = () async {
      await clearSession();
    };
  }

  HostUser? get user => _user;
  bool get isAuthenticated => _user != null;
  bool get isLoading => _loading;

  Future<void> initialize() async {
    _loading = true;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      final access = prefs.getString(_kAccess);
      final refresh = prefs.getString(_kRefresh);
      final userJson = prefs.getString(_kUser);

      if (access != null && refresh != null && userJson != null) {
        apiClient.accessToken = access;
        apiClient.refreshToken = refresh;
        _user = HostUser.fromJson(jsonDecode(userJson) as Map<String, dynamic>);

        try {
          final me = await apiClient.request('/auth/me');
          final fetched = HostUser.fromJson(me['data']['user'] as Map<String, dynamic>);
          if (fetched.role != 'CHITTY_HOST') {
            await clearSession();
          } else {
            _user = fetched;
          }
        } catch (_) {
          // Keep cached user on transient offline error unless session explicitly expired
        }
      }
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<void> login(String email, String password) async {
    final res = await apiClient.request(
      '/auth/login',
      method: 'POST',
      skipAuth: true,
      body: {'email': email.trim(), 'password': password},
    );

    final data = res['data'] as Map<String, dynamic>;
    final loggedInUser = HostUser.fromJson(data['user'] as Map<String, dynamic>);
    if (loggedInUser.role != 'CHITTY_HOST') {
      throw ApiException(
        'Only Chitty Host accounts may sign in to this mobile application.',
        code: 'FORBIDDEN',
        statusCode: 403,
      );
    }

    final tokens = data['tokens'] as Map<String, dynamic>;
    final access = tokens['accessToken'].toString();
    final refresh = tokens['refreshToken'].toString();
    apiClient.accessToken = access;
    apiClient.refreshToken = refresh;
    _user = loggedInUser;

    await _persist(access, refresh, loggedInUser);
    notifyListeners();
  }

  Future<String> registerHost({
    required String fullName,
    required String email,
    required String phone,
    required String password,
    required String businessName,
    required String jurisdiction,
    String licenseNumber = '',
  }) async {
    final res = await apiClient.request(
      '/auth/register-host',
      method: 'POST',
      skipAuth: true,
      body: {
        'fullName': fullName.trim(),
        'email': email.trim(),
        'phone': phone.trim(),
        'password': password,
        'businessName': businessName.trim(),
        'jurisdiction': jurisdiction.trim().toUpperCase(),
        'licenseNumber': licenseNumber.trim(),
      },
    );
    return res['message']?.toString() ??
        'Registration submitted for Super Admin approval.';
  }

  Future<void> logout() async {
    try {
      if (apiClient.accessToken != null) {
        await apiClient.request(
          '/auth/logout',
          method: 'POST',
          body: {'refreshToken': apiClient.refreshToken},
        );
      }
    } catch (_) {
      // Ignore network errors during logout
    }
    await clearSession();
  }

  Future<void> clearSession() async {
    apiClient.accessToken = null;
    apiClient.refreshToken = null;
    _user = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kAccess);
    await prefs.remove(_kRefresh);
    await prefs.remove(_kUser);
    notifyListeners();
  }

  Future<void> _persist(String access, String refresh, HostUser user) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kAccess, access);
    await prefs.setString(_kRefresh, refresh);
    await prefs.setString(_kUser, jsonEncode(user.toJson()));
  }
}
