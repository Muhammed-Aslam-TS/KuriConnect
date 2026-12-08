import 'dart:convert';
import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import '../models/lucky_draw_models.dart';
import '../services/api_client.dart';

class LuckyDrawProvider extends ChangeNotifier {
  final ApiClient apiClient;

  LuckyDrawProvider({required this.apiClient});

  bool _loading = false;
  bool _executing = false;
  String? _error;
  EligibleMembersResult? _eligibility;
  List<DrawSessionModel> _history = [];

  bool get isLoading => _loading;
  bool get isExecuting => _executing;
  String? get error => _error;
  EligibleMembersResult? get eligibility => _eligibility;
  List<DrawSessionModel> get history => _history;

  Future<void> loadDrawContext(String schemeId, {int? cycle}) async {
    _loading = true;
    _error = null;
    notifyListeners();
    try {
      final cycleQuery = cycle != null ? '?cycle=$cycle' : '';
      final results = await Future.wait([
        apiClient.request('/host/schemes/$schemeId/lucky-draw/eligible-members$cycleQuery'),
        apiClient.request('/host/schemes/$schemeId/lucky-draw/history'),
      ]);
      _eligibility = EligibleMembersResult.fromJson(
        results[0]['data'] as Map<String, dynamic>,
      );
      final rawHist = (results[1]['data']['drawSessions'] as List<dynamic>?) ?? [];
      _history = rawHist
          .map((e) => DrawSessionModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (e) {
      _error = e.toString();
      _eligibility = null;
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  /// Requests winner selection strictly from the backend CSPRNG endpoint.
  Future<DrawSessionModel> executeServerDraw(
    String schemeId, {
    required int cycleNumber,
  }) async {
    _executing = true;
    _error = null;
    notifyListeners();
    try {
      final idempotencyKey = _generateClientIdempotencyKey();
      final res = await apiClient.request(
        '/host/schemes/$schemeId/lucky-draw/execute',
        method: 'POST',
        extraHeaders: {'Idempotency-Key': idempotencyKey},
        body: {
          'cycleNumber': cycleNumber,
          'idempotencyKey': idempotencyKey,
        },
      );
      final session = DrawSessionModel.fromJson(
        res['data']['drawSession'] as Map<String, dynamic>,
      );
      return session;
    } finally {
      _executing = false;
      notifyListeners();
    }
  }

  Future<Map<String, dynamic>> verifyDraw(String drawSessionId) async {
    final res = await apiClient.request('/lucky-draw/verify/$drawSessionId');
    return res['data'] as Map<String, dynamic>;
  }

  Future<void> submitCancellationRequest(
    String drawSessionId, {
    required String reasonCode,
    required String reasonDetails,
  }) async {
    await apiClient.request(
      '/host/lucky-draw/$drawSessionId/cancellation-request',
      method: 'POST',
      body: {
        'reasonCode': reasonCode,
        'reasonDetails': reasonDetails,
      },
    );
  }

  Future<List<int>> downloadDrawPdfReport(String drawSessionId) {
    return apiClient.downloadBytes('/lucky-draw/reports/$drawSessionId/pdf');
  }

  Future<String> downloadDrawCsvReport(String drawSessionId) async {
    final bytes = await apiClient.downloadBytes('/lucky-draw/reports/$drawSessionId/csv');
    return utf8.decode(bytes);
  }

  Future<String> downloadSchemeHistoryCsv(String schemeId) async {
    final bytes = await apiClient.downloadBytes('/host/schemes/$schemeId/lucky-draw/history/csv');
    return utf8.decode(bytes);
  }

  String _generateClientIdempotencyKey() {
    final rnd = math.Random.secure();
    final bytes = List<int>.generate(12, (_) => rnd.nextInt(256));
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return 'host-draw-${DateTime.now().millisecondsSinceEpoch}-$hex';
  }
}
