import 'package:flutter/foundation.dart';
import '../models/host_models.dart';
import '../services/api_client.dart';
import '../services/razorpay_checkout_service.dart';

class HostProvider extends ChangeNotifier {
  final ApiClient apiClient;
  final RazorpayGateway razorpayGateway;

  HostProvider({
    required this.apiClient,
    RazorpayGateway? razorpayGateway,
  }) : razorpayGateway = razorpayGateway ?? DefaultRazorpayGateway();

  bool _loading = false;
  String? _error;
  Map<String, dynamic> _kpis = {};
  List<CycleTrendPoint> _cycleTrend = [];
  List<SchemeModel> _schemes = [];
  List<JurisdictionRuleModel> _jurisdictions = [];
  List<PremiumPlanModel> _plans = [];
  HostSubscriptionSummary? _subscriptionSummary;

  bool get isLoading => _loading;
  String? get error => _error;
  Map<String, dynamic> get kpis => _kpis;
  List<CycleTrendPoint> get cycleTrend => _cycleTrend;
  List<SchemeModel> get schemes => _schemes;
  List<JurisdictionRuleModel> get jurisdictions => _jurisdictions;
  List<PremiumPlanModel> get plans => _plans;
  HostSubscriptionSummary? get subscriptionSummary => _subscriptionSummary;

  Future<void> loadDashboardAndSchemes() async {
    _loading = true;
    _error = null;
    notifyListeners();
    try {
      final results = await Future.wait([
        apiClient.request('/host/overview'),
        apiClient.request('/host/schemes'),
        apiClient.request('/host/reference-data'),
      ]);
      _kpis = (results[0]['data']['kpis'] as Map<String, dynamic>?) ?? {};
      final subRaw = results[0]['data']['subscriptionSummary'] as Map<String, dynamic>?;
      if (subRaw != null) {
        _subscriptionSummary = HostSubscriptionSummary.fromJson(subRaw);
      }
      final rawTrend = (results[0]['data']['cycleTrend'] as List<dynamic>?) ?? [];
      _cycleTrend = rawTrend
          .map((e) => CycleTrendPoint.fromJson(e as Map<String, dynamic>))
          .toList();
      final rawSchemes = (results[1]['data']['schemes'] as List<dynamic>?) ?? [];
      _schemes = rawSchemes
          .map((e) => SchemeModel.fromJson(e as Map<String, dynamic>))
          .toList();
      final rawJurisdictions =
          (results[2]['data']['jurisdictions'] as List<dynamic>?) ?? [];
      _jurisdictions = rawJurisdictions
          .map((e) => JurisdictionRuleModel.fromJson(e as Map<String, dynamic>))
          .toList();
      final rawPlans = (results[2]['data']['plans'] as List<dynamic>?) ?? [];
      _plans = rawPlans
          .map((e) => PremiumPlanModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (e) {
      _error = e.toString();
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<void> subscribeToPlan(String planId) async {
    final res = await apiClient.request(
      '/host/plans/subscribe',
      method: 'POST',
      body: {'planId': planId},
    );
    final data = res['data'] as Map<String, dynamic>?;
    if (data != null) {
      _subscriptionSummary = HostSubscriptionSummary.fromJson(data);
    }
    await loadDashboardAndSchemes();
  }

  /// Handles free plan activation directly, or Razorpay Order -> Checkout -> Verify for paid plans.
  Future<void> payAndSubscribePlan(PremiumPlanModel plan) async {
    final price = double.tryParse(plan.price) ?? 0.0;
    if (price <= 0) {
      await subscribeToPlan(plan.id);
      return;
    }

    final orderRes = await apiClient.request(
      '/host/payments/razorpay/create-order',
      method: 'POST',
      body: {
        'purpose': 'PLAN_SUBSCRIPTION',
        'planId': plan.id,
      },
    );
    final orderPayload = RazorpayOrderPayload.fromJson(
      orderRes['data'] as Map<String, dynamic>,
    );
    final checkoutResult = await razorpayGateway.openCheckout(orderPayload);

    await apiClient.request(
      '/host/payments/razorpay/verify',
      method: 'POST',
      body: {
        'razorpayOrderId': checkoutResult.orderId,
        'razorpayPaymentId': checkoutResult.paymentId,
        'razorpaySignature': checkoutResult.signature,
      },
    );
    await loadDashboardAndSchemes();
  }

  Future<void> payInstallmentViaRazorpay(
    String schemeId, {
    required String memberId,
    required int cycleNumber,
  }) async {
    final orderRes = await apiClient.request(
      '/host/payments/razorpay/create-order',
      method: 'POST',
      body: {
        'purpose': 'INSTALLMENT_PAYMENT',
        'schemeId': schemeId,
        'memberId': memberId,
        'cycleNumber': cycleNumber,
      },
    );
    final orderPayload = RazorpayOrderPayload.fromJson(
      orderRes['data'] as Map<String, dynamic>,
    );
    final checkoutResult = await razorpayGateway.openCheckout(orderPayload);

    await apiClient.request(
      '/host/payments/razorpay/verify',
      method: 'POST',
      body: {
        'razorpayOrderId': checkoutResult.orderId,
        'razorpayPaymentId': checkoutResult.paymentId,
        'razorpaySignature': checkoutResult.signature,
      },
    );
    await loadDashboardAndSchemes();
  }

  Future<List<PaymentTransactionModel>> fetchPayments() async {
    final res = await apiClient.request('/host/payments');
    final list = (res['data']['payments'] as List<dynamic>?) ?? [];
    return list
        .map((e) => PaymentTransactionModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> createScheme(Map<String, dynamic> payload) async {
    await apiClient.request('/host/schemes', method: 'POST', body: payload);
    await loadDashboardAndSchemes();
  }

  Future<SchemeModel> updateScheme(
    String schemeId,
    Map<String, dynamic> payload,
  ) async {
    final res = await apiClient.request(
      '/host/schemes/$schemeId',
      method: 'PATCH',
      body: payload,
    );
    final updated = SchemeModel.fromJson(
      res['data']['scheme'] as Map<String, dynamic>,
    );
    await loadDashboardAndSchemes();
    return updated;
  }

  Future<void> submitForCompliance(String schemeId) async {
    await apiClient.request(
      '/host/schemes/$schemeId/submit-compliance',
      method: 'POST',
    );
    await loadDashboardAndSchemes();
  }

  Future<List<MemberModel>> fetchMembers(String schemeId) async {
    final res = await apiClient.request('/host/schemes/$schemeId/members');
    final list = (res['data']['members'] as List<dynamic>?) ?? [];
    return list.map((e) => MemberModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<void> addMember(String schemeId, Map<String, dynamic> payload) async {
    await apiClient.request(
      '/host/schemes/$schemeId/members',
      method: 'POST',
      body: payload,
    );
  }

  Future<List<InstallmentRecord>> fetchInstallments(String schemeId, int cycle) async {
    final res = await apiClient.request(
      '/host/schemes/$schemeId/installments?cycle=$cycle',
    );
    final list = (res['data']['records'] as List<dynamic>?) ?? [];
    return list
        .map((e) => InstallmentRecord.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> recordInstallment(
    String schemeId, {
    required String memberId,
    required int cycleNumber,
    required double amountPaid,
  }) async {
    await apiClient.request(
      '/host/schemes/$schemeId/installments/record',
      method: 'POST',
      body: {
        'memberId': memberId,
        'cycleNumber': cycleNumber,
        'amountPaid': amountPaid,
      },
    );
  }

  Future<List<AuctionModel>> fetchAuctions(String schemeId) async {
    final res = await apiClient.request('/host/schemes/$schemeId/auctions');
    final list = (res['data']['auctions'] as List<dynamic>?) ?? [];
    return list.map((e) => AuctionModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<void> openAuction(String schemeId, int cycleNumber) async {
    await apiClient.request(
      '/host/schemes/$schemeId/auctions/open',
      method: 'POST',
      body: {'cycleNumber': cycleNumber},
    );
  }

  Future<void> submitBid(
    String schemeId,
    String auctionId, {
    required String memberId,
    required double bidDiscountPercent,
  }) async {
    await apiClient.request(
      '/host/schemes/$schemeId/auctions/$auctionId/bid',
      method: 'POST',
      body: {
        'memberId': memberId,
        'bidDiscountPercent': bidDiscountPercent,
      },
    );
  }

  Future<void> finalizeAuction(String schemeId, String auctionId) async {
    await apiClient.request(
      '/host/schemes/$schemeId/auctions/$auctionId/finalize',
      method: 'POST',
    );
  }
}
