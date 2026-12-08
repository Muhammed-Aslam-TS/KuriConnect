import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';

class ApiException implements Exception {
  final String message;
  final String code;
  final int statusCode;

  ApiException(this.message, {this.code = 'API_ERROR', this.statusCode = 500});

  @override
  String toString() => message;
}

class ApiClient {
  final http.Client _httpClient;
  String? accessToken;
  String? refreshToken;
  Future<void> Function(String access, String refresh, Map<String, dynamic> user)? onTokensRefreshed;
  Future<void> Function()? onSessionExpired;

  ApiClient({http.Client? httpClient}) : _httpClient = httpClient ?? http.Client();

  Future<Map<String, dynamic>> request(
    String path, {
    String method = 'GET',
    Map<String, dynamic>? body,
    bool skipAuth = false,
    bool allowRetry = true,
    Map<String, String>? extraHeaders,
  }) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}$path');
    final headers = <String, String>{
      'Content-Type': 'application/json',
      ...?extraHeaders,
      if (!skipAuth && accessToken != null && accessToken!.isNotEmpty)
        'Authorization': 'Bearer $accessToken',
    };

    final encodedBody = body != null ? jsonEncode(body) : null;
    late http.Response response;

    switch (method.toUpperCase()) {
      case 'POST':
        response = await _httpClient.post(uri, headers: headers, body: encodedBody);
        break;
      case 'PATCH':
        response = await _httpClient.patch(uri, headers: headers, body: encodedBody);
        break;
      case 'PUT':
        response = await _httpClient.put(uri, headers: headers, body: encodedBody);
        break;
      case 'DELETE':
        response = await _httpClient.delete(uri, headers: headers, body: encodedBody);
        break;
      default:
        response = await _httpClient.get(uri, headers: headers);
    }

    if (response.statusCode == 401 && allowRetry && !skipAuth && refreshToken != null) {
      final refreshed = await _tryRefresh();
      if (refreshed) {
        return request(
          path,
          method: method,
          body: body,
          skipAuth: skipAuth,
          allowRetry: false,
          extraHeaders: extraHeaders,
        );
      }
    }

    final decoded = _safeJsonDecode(response.body);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final errorObj = decoded['error'] as Map<String, dynamic>?;
      throw ApiException(
        errorObj?['message']?.toString() ?? 'Request failed (${response.statusCode})',
        code: errorObj?['code']?.toString() ?? 'API_ERROR',
        statusCode: response.statusCode,
      );
    }

    return decoded;
  }

  Future<List<int>> downloadBytes(String path, {bool allowRetry = true}) async {
    final uri = Uri.parse('${ApiConfig.baseUrl}$path');
    final headers = <String, String>{
      if (accessToken != null && accessToken!.isNotEmpty)
        'Authorization': 'Bearer $accessToken',
    };
    final response = await _httpClient.get(uri, headers: headers);
    if (response.statusCode == 401 && allowRetry && refreshToken != null) {
      final refreshed = await _tryRefresh();
      if (refreshed) {
        return downloadBytes(path, allowRetry: false);
      }
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final decoded = _safeJsonDecode(response.body);
      final errorObj = decoded['error'] as Map<String, dynamic>?;
      throw ApiException(
        errorObj?['message']?.toString() ?? 'Report download failed (${response.statusCode})',
        code: errorObj?['code']?.toString() ?? 'API_ERROR',
        statusCode: response.statusCode,
      );
    }
    return response.bodyBytes;
  }

  Future<bool> _tryRefresh() async {
    try {
      final res = await _httpClient.post(
        Uri.parse('${ApiConfig.baseUrl}/auth/refresh'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'refreshToken': refreshToken}),
      );
      if (res.statusCode != 200) {
        await onSessionExpired?.call();
        return false;
      }
      final json = _safeJsonDecode(res.body);
      final data = json['data'] as Map<String, dynamic>;
      final tokens = data['tokens'] as Map<String, dynamic>;
      final nextAccess = tokens['accessToken'].toString();
      final nextRefresh = tokens['refreshToken'].toString();
      accessToken = nextAccess;
      refreshToken = nextRefresh;
      await onTokensRefreshed?.call(
        nextAccess,
        nextRefresh,
        data['user'] as Map<String, dynamic>,
      );
      return true;
    } catch (_) {
      await onSessionExpired?.call();
      return false;
    }
  }

  Map<String, dynamic> _safeJsonDecode(String raw) {
    if (raw.trim().isEmpty) return {};
    try {
      final decoded = jsonDecode(raw);
      return decoded is Map<String, dynamic> ? decoded : {'data': decoded};
    } catch (_) {
      return {};
    }
  }
}
