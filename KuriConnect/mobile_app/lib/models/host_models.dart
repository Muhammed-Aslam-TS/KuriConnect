class HostUser {
  final String id;
  final String email;
  final String phone;
  final String fullName;
  final String role;
  final String status;
  final String businessName;
  final String jurisdiction;
  final String kycStatus;

  HostUser({
    required this.id,
    required this.email,
    required this.phone,
    required this.fullName,
    required this.role,
    required this.status,
    required this.businessName,
    required this.jurisdiction,
    required this.kycStatus,
  });

  factory HostUser.fromJson(Map<String, dynamic> json) {
    final profile = (json['hostProfile'] as Map<String, dynamic>?) ?? {};
    return HostUser(
      id: (json['_id'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      phone: (json['phone'] ?? '').toString(),
      fullName: (json['fullName'] ?? '').toString(),
      role: (json['role'] ?? '').toString(),
      status: (json['status'] ?? '').toString(),
      businessName: (profile['businessName'] ?? '').toString(),
      jurisdiction: (profile['jurisdiction'] ?? '').toString(),
      kycStatus: (profile['kycStatus'] ?? 'PENDING').toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        '_id': id,
        'email': email,
        'phone': phone,
        'fullName': fullName,
        'role': role,
        'status': status,
        'hostProfile': {
          'businessName': businessName,
          'jurisdiction': jurisdiction,
          'kycStatus': kycStatus,
        },
      };
}

class SchemeModel {
  final String id;
  final String schemeCode;
  final String title;
  final String mode;
  final String jurisdiction;
  final String totalValue;
  final int memberCapacity;
  final int totalCycles;
  final int currentCycle;
  final String installmentAmount;
  final String commissionPercent;
  final String serviceCharge;
  final int paymentDueDayOfMonth;
  final String complianceStatus;
  final bool liveOperationsEnabled;
  final String status;
  final bool allowDuplicateWinners;
  final bool requireZeroArrears;
  final String prizeCalculationFormula;

  SchemeModel({
    required this.id,
    required this.schemeCode,
    required this.title,
    required this.mode,
    required this.jurisdiction,
    required this.totalValue,
    required this.memberCapacity,
    required this.totalCycles,
    required this.currentCycle,
    required this.installmentAmount,
    required this.commissionPercent,
    this.serviceCharge = '0.00',
    this.paymentDueDayOfMonth = 10,
    required this.complianceStatus,
    required this.liveOperationsEnabled,
    required this.status,
    required this.allowDuplicateWinners,
    required this.requireZeroArrears,
    required this.prizeCalculationFormula,
  });

  factory SchemeModel.fromJson(Map<String, dynamic> json) {
    final rules = (json['rules'] as Map<String, dynamic>?) ?? {};
    return SchemeModel(
      id: (json['_id'] ?? '').toString(),
      schemeCode: (json['schemeCode'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      mode: (json['mode'] ?? 'DRAW').toString(),
      jurisdiction: (json['jurisdiction'] ?? '').toString(),
      totalValue: (json['totalValue'] ?? '0').toString(),
      memberCapacity: (json['memberCapacity'] as num?)?.toInt() ?? 0,
      totalCycles: (json['totalCycles'] as num?)?.toInt() ?? 0,
      currentCycle: (json['currentCycle'] as num?)?.toInt() ?? 1,
      installmentAmount: (json['installmentAmount'] ?? '0').toString(),
      commissionPercent: (json['commissionPercent'] ?? '0.00').toString(),
      serviceCharge: (json['serviceCharge'] ?? '0.00').toString(),
      paymentDueDayOfMonth: (json['paymentDueDayOfMonth'] as num?)?.toInt() ?? 10,
      complianceStatus: (json['complianceStatus'] ?? 'DRAFT').toString(),
      liveOperationsEnabled: json['liveOperationsEnabled'] == true,
      status: (json['status'] ?? 'DRAFT').toString(),
      allowDuplicateWinners: rules['allowDuplicateWinners'] == true,
      requireZeroArrears: rules['requireZeroArrears'] != false,
      prizeCalculationFormula: (rules['prizeCalculationFormula'] ?? 'FIXED_POOL').toString(),
    );
  }
}

class MemberModel {
  final String id;
  final String memberNumber;
  final String fullName;
  final String phone;
  final String status;
  final bool hasWon;
  final int? wonCycle;
  final String? wonSource;

  MemberModel({
    required this.id,
    required this.memberNumber,
    required this.fullName,
    required this.phone,
    required this.status,
    required this.hasWon,
    this.wonCycle,
    this.wonSource,
  });

  factory MemberModel.fromJson(Map<String, dynamic> json) {
    return MemberModel(
      id: (json['_id'] ?? '').toString(),
      memberNumber: (json['memberNumber'] ?? '').toString(),
      fullName: (json['fullName'] ?? '').toString(),
      phone: (json['phone'] ?? '').toString(),
      status: (json['status'] ?? 'ACTIVE').toString(),
      hasWon: json['hasWon'] == true,
      wonCycle: (json['wonCycle'] as num?)?.toInt(),
      wonSource: json['wonSource']?.toString(),
    );
  }
}

class InstallmentRecord {
  final String memberId;
  final String memberNumber;
  final String fullName;
  final String paymentStatus;
  final String amountDue;
  final String amountPaid;
  final DateTime? dueDate;

  InstallmentRecord({
    required this.memberId,
    required this.memberNumber,
    required this.fullName,
    required this.paymentStatus,
    required this.amountDue,
    required this.amountPaid,
    this.dueDate,
  });

  factory InstallmentRecord.fromJson(Map<String, dynamic> json) {
    return InstallmentRecord(
      memberId: (json['memberId'] ?? '').toString(),
      memberNumber: (json['memberNumber'] ?? '').toString(),
      fullName: (json['fullName'] ?? '').toString(),
      paymentStatus: (json['paymentStatus'] ?? 'UNPAID').toString(),
      amountDue: (json['amountDue'] ?? '0.00').toString(),
      amountPaid: (json['amountPaid'] ?? '0.00').toString(),
      dueDate: json['dueDate'] != null
          ? DateTime.tryParse(json['dueDate'].toString())
          : null,
    );
  }
}

class AuctionModel {
  final String id;
  final int cycleNumber;
  final String status;
  final int bidCount;
  final String? winnerName;
  final String? winnerNumber;
  final String? prizeAmount;

  AuctionModel({
    required this.id,
    required this.cycleNumber,
    required this.status,
    required this.bidCount,
    this.winnerName,
    this.winnerNumber,
    this.prizeAmount,
  });

  factory AuctionModel.fromJson(Map<String, dynamic> json) {
    final winner = json['winner'] as Map<String, dynamic>?;
    final bids = json['bids'] as List<dynamic>? ?? [];
    return AuctionModel(
      id: (json['_id'] ?? '').toString(),
      cycleNumber: (json['cycleNumber'] as num?)?.toInt() ?? 1,
      status: (json['status'] ?? 'OPEN').toString(),
      bidCount: bids.length,
      winnerName: winner?['fullName']?.toString(),
      winnerNumber: winner?['memberNumber']?.toString(),
      prizeAmount: winner?['prizeAmount']?.toString(),
    );
  }
}

class CycleTrendPoint {
  final int cycleNumber;
  final String label;
  final double collected;
  final double expected;

  CycleTrendPoint({
    required this.cycleNumber,
    required this.label,
    required this.collected,
    required this.expected,
  });

  double get ratio => expected > 0 ? (collected / expected).clamp(0.0, 1.0) : 0.0;

  factory CycleTrendPoint.fromJson(Map<String, dynamic> json) {
    return CycleTrendPoint(
      cycleNumber: (json['cycleNumber'] as num?)?.toInt() ?? 1,
      label: (json['label'] ?? 'C1').toString(),
      collected: (json['collected'] as num?)?.toDouble() ?? 0.0,
      expected: (json['expected'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class JurisdictionRuleModel {
  final String code;
  final String name;
  final List<String> permittedModes;
  final String maxCommissionPercent;

  JurisdictionRuleModel({
    required this.code,
    required this.name,
    required this.permittedModes,
    required this.maxCommissionPercent,
  });

  factory JurisdictionRuleModel.fromJson(Map<String, dynamic> json) {
    return JurisdictionRuleModel(
      code: (json['jurisdictionCode'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      permittedModes: ((json['permittedModes'] as List<dynamic>?) ?? [])
          .map((e) => e.toString())
          .toList(),
      maxCommissionPercent: (json['maxCommissionPercent'] ?? '5.00').toString(),
    );
  }
}

class PremiumPlanModel {
  final String id;
  final String planCode;
  final String name;
  final String description;
  final String price;
  final String currency;
  final String billingCycle;
  final int maxActiveSchemes;
  final int maxMembersPerScheme;
  final bool luckyDrawEnabled;
  final bool pdfReportsEnabled;
  final List<String> features;
  final bool isPopular;

  PremiumPlanModel({
    required this.id,
    required this.planCode,
    required this.name,
    required this.description,
    required this.price,
    required this.currency,
    required this.billingCycle,
    required this.maxActiveSchemes,
    required this.maxMembersPerScheme,
    this.luckyDrawEnabled = true,
    this.pdfReportsEnabled = true,
    required this.features,
    required this.isPopular,
  });

  factory PremiumPlanModel.fromJson(Map<String, dynamic> json) {
    return PremiumPlanModel(
      id: (json['_id'] ?? '').toString(),
      planCode: (json['planCode'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      price: (json['price'] ?? '0.00').toString(),
      currency: (json['currency'] ?? 'INR').toString(),
      billingCycle: (json['billingCycle'] ?? 'MONTHLY').toString(),
      maxActiveSchemes: (json['maxActiveSchemes'] as num?)?.toInt() ?? 5,
      maxMembersPerScheme: (json['maxMembersPerScheme'] as num?)?.toInt() ?? 50,
      luckyDrawEnabled: json['luckyDrawEnabled'] != false,
      pdfReportsEnabled: json['pdfReportsEnabled'] != false,
      features: ((json['features'] as List<dynamic>?) ?? [])
          .map((e) => e.toString())
          .toList(),
      isPopular: json['isPopular'] == true,
    );
  }
}

class HostSubscriptionSummary {
  final bool hasPlan;
  final PremiumPlanModel? plan;
  final int activeSchemesCount;
  final int maxActiveSchemes;
  final int maxMembersPerScheme;
  final bool luckyDrawEnabled;
  final bool pdfReportsEnabled;
  final DateTime? expiresAt;

  HostSubscriptionSummary({
    required this.hasPlan,
    this.plan,
    required this.activeSchemesCount,
    required this.maxActiveSchemes,
    required this.maxMembersPerScheme,
    required this.luckyDrawEnabled,
    required this.pdfReportsEnabled,
    this.expiresAt,
  });

  bool get isSchemeLimitReached =>
      maxActiveSchemes != -1 && activeSchemesCount >= maxActiveSchemes;

  factory HostSubscriptionSummary.fromJson(Map<String, dynamic> json) {
    final usage = (json['usage'] as Map<String, dynamic>?) ?? {};
    final planJson = json['plan'] as Map<String, dynamic>?;
    final subJson = json['subscription'] as Map<String, dynamic>?;
    return HostSubscriptionSummary(
      hasPlan: json['hasPlan'] == true,
      plan: planJson != null ? PremiumPlanModel.fromJson(planJson) : null,
      activeSchemesCount: (usage['activeSchemesCount'] as num?)?.toInt() ?? 0,
      maxActiveSchemes: (usage['maxActiveSchemes'] as num?)?.toInt() ?? -1,
      maxMembersPerScheme: (usage['maxMembersPerScheme'] as num?)?.toInt() ?? -1,
      luckyDrawEnabled: usage['luckyDrawEnabled'] != false,
      pdfReportsEnabled: usage['pdfReportsEnabled'] != false,
      expiresAt: subJson?['expiresAt'] != null
          ? DateTime.tryParse(subJson!['expiresAt'].toString())
          : null,
    );
  }
}

class PaymentTransactionModel {
  final String id;
  final String purpose;
  final String status;
  final String amount;
  final String currency;
  final String razorpayOrderId;
  final String? razorpayPaymentId;
  final String receipt;
  final DateTime? createdAt;

  PaymentTransactionModel({
    required this.id,
    required this.purpose,
    required this.status,
    required this.amount,
    required this.currency,
    required this.razorpayOrderId,
    this.razorpayPaymentId,
    required this.receipt,
    this.createdAt,
  });

  factory PaymentTransactionModel.fromJson(Map<String, dynamic> json) {
    return PaymentTransactionModel(
      id: (json['_id'] ?? '').toString(),
      purpose: (json['purpose'] ?? '').toString(),
      status: (json['status'] ?? 'CREATED').toString(),
      amount: (json['amount'] ?? '0.00').toString(),
      currency: (json['currency'] ?? 'INR').toString(),
      razorpayOrderId: (json['razorpayOrderId'] ?? '').toString(),
      razorpayPaymentId: json['razorpayPaymentId']?.toString(),
      receipt: (json['receipt'] ?? '').toString(),
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }
}
