class LuckyDrawParticipant {
  final String memberId;
  final String memberNumber;
  final String fullName;
  final String eligibilityReason;
  final int wheelIndex;

  LuckyDrawParticipant({
    required this.memberId,
    required this.memberNumber,
    required this.fullName,
    required this.eligibilityReason,
    required this.wheelIndex,
  });

  factory LuckyDrawParticipant.fromJson(Map<String, dynamic> json) {
    return LuckyDrawParticipant(
      memberId: (json['memberId'] ?? '').toString(),
      memberNumber: (json['memberNumber'] ?? '').toString(),
      fullName: (json['fullName'] ?? '').toString(),
      eligibilityReason: (json['eligibilityReason'] ?? 'ELIGIBLE').toString(),
      wheelIndex: (json['wheelIndex'] as num?)?.toInt() ?? 0,
    );
  }
}

class LuckyDrawExcluded {
  final String memberId;
  final String memberNumber;
  final String fullName;
  final String exclusionReason;

  LuckyDrawExcluded({
    required this.memberId,
    required this.memberNumber,
    required this.fullName,
    required this.exclusionReason,
  });

  factory LuckyDrawExcluded.fromJson(Map<String, dynamic> json) {
    return LuckyDrawExcluded(
      memberId: (json['memberId'] ?? '').toString(),
      memberNumber: (json['memberNumber'] ?? '').toString(),
      fullName: (json['fullName'] ?? '').toString(),
      exclusionReason: (json['exclusionReason'] ?? '').toString(),
    );
  }
}

class DrawWinnerModel {
  final String memberId;
  final String memberNumber;
  final String fullName;
  final int wheelIndex;
  final String prizeAmount;

  DrawWinnerModel({
    required this.memberId,
    required this.memberNumber,
    required this.fullName,
    required this.wheelIndex,
    required this.prizeAmount,
  });

  factory DrawWinnerModel.fromJson(Map<String, dynamic> json) {
    return DrawWinnerModel(
      memberId: (json['memberId'] ?? '').toString(),
      memberNumber: (json['memberNumber'] ?? '').toString(),
      fullName: (json['fullName'] ?? '').toString(),
      wheelIndex: (json['wheelIndex'] as num?)?.toInt() ?? 0,
      prizeAmount: (json['prizeAmount'] ?? '0.00').toString(),
    );
  }
}

class DrawSessionModel {
  final String id;
  final String drawSessionId;
  final int cycleNumber;
  final String status;
  final List<LuckyDrawParticipant> participantSnapshot;
  final DrawWinnerModel winner;
  final String verificationHash;
  final DateTime? finalizedAt;
  final bool isImmutable;

  DrawSessionModel({
    required this.id,
    required this.drawSessionId,
    required this.cycleNumber,
    required this.status,
    required this.participantSnapshot,
    required this.winner,
    required this.verificationHash,
    this.finalizedAt,
    required this.isImmutable,
  });

  factory DrawSessionModel.fromJson(Map<String, dynamic> json) {
    final rawParticipants = (json['participantSnapshot'] as List<dynamic>?) ?? [];
    final participants = rawParticipants
        .map((e) => LuckyDrawParticipant.fromJson(e as Map<String, dynamic>))
        .toList()
      ..sort((a, b) => a.wheelIndex.compareTo(b.wheelIndex));

    return DrawSessionModel(
      id: (json['_id'] ?? '').toString(),
      drawSessionId: (json['drawSessionId'] ?? '').toString(),
      cycleNumber: (json['cycleNumber'] as num?)?.toInt() ?? 1,
      status: (json['status'] ?? 'FINALIZED').toString(),
      participantSnapshot: participants,
      winner: DrawWinnerModel.fromJson(
        (json['winner'] as Map<String, dynamic>?) ?? {},
      ),
      verificationHash: (json['verificationHash'] ?? '').toString(),
      finalizedAt: json['finalizedAt'] != null
          ? DateTime.tryParse(json['finalizedAt'].toString())
          : null,
      isImmutable: json['isImmutable'] == true,
    );
  }
}

class EligibleMembersResult {
  final int cycleNumber;
  final DrawSessionModel? alreadyFinalizedDraw;
  final List<LuckyDrawParticipant> eligibleMembers;
  final List<LuckyDrawExcluded> excludedMembers;

  EligibleMembersResult({
    required this.cycleNumber,
    this.alreadyFinalizedDraw,
    required this.eligibleMembers,
    required this.excludedMembers,
  });

  factory EligibleMembersResult.fromJson(Map<String, dynamic> json) {
    final elig = ((json['eligibleMembers'] as List<dynamic>?) ?? [])
        .map((e) => LuckyDrawParticipant.fromJson(e as Map<String, dynamic>))
        .toList()
      ..sort((a, b) => a.wheelIndex.compareTo(b.wheelIndex));

    final excl = ((json['excludedMembers'] as List<dynamic>?) ?? [])
        .map((e) => LuckyDrawExcluded.fromJson(e as Map<String, dynamic>))
        .toList();

    final existingRaw = json['alreadyFinalizedDraw'] as Map<String, dynamic>?;

    return EligibleMembersResult(
      cycleNumber: (json['cycleNumber'] as num?)?.toInt() ?? 1,
      alreadyFinalizedDraw:
          existingRaw != null ? DrawSessionModel.fromJson(existingRaw) : null,
      eligibleMembers: elig,
      excludedMembers: excl,
    );
  }
}
