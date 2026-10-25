import 'dart:convert';

class WorkflowStepModel {
  final String id;
  final int stepOrder;
  final String stepKey;
  final String agentName;
  final String action;
  final String status;
  final String? outputSummary;
  final String? outputJson;

  WorkflowStepModel({
    required this.id,
    required this.stepOrder,
    required this.stepKey,
    required this.agentName,
    required this.action,
    required this.status,
    this.outputSummary,
    this.outputJson,
  });

  factory WorkflowStepModel.fromJson(Map<String, dynamic> json) {
    return WorkflowStepModel(
      id: json['id']?.toString() ?? '',
      stepOrder: (json['stepOrder'] as num?)?.toInt() ?? 0,
      stepKey: json['stepKey']?.toString() ?? '',
      agentName: json['agentName']?.toString() ?? 'CoordinatorAgent',
      action: json['action']?.toString() ?? '',
      status: json['status']?.toString() ?? 'Pending',
      outputSummary: json['outputSummary']?.toString(),
      outputJson: json['outputJson']?.toString(),
    );
  }
}

class WorkflowApprovalModel {
  final String id;
  final String approvalType;
  final String requiredRole;
  final String decision;
  final String? decidedByUserId;
  final String? decidedByUserName;
  final String? comments;
  final DateTime requestedAt;
  final DateTime? decidedAt;

  WorkflowApprovalModel({
    required this.id,
    required this.approvalType,
    required this.requiredRole,
    required this.decision,
    this.decidedByUserId,
    this.decidedByUserName,
    this.comments,
    required this.requestedAt,
    this.decidedAt,
  });

  factory WorkflowApprovalModel.fromJson(Map<String, dynamic> json) {
    return WorkflowApprovalModel(
      id: json['id']?.toString() ?? '',
      approvalType: json['approvalType']?.toString() ?? 'RedistributionProposal',
      requiredRole: json['requiredRole']?.toString() ?? 'FacilityManager',
      decision: json['decision']?.toString() ?? 'Pending',
      decidedByUserId: json['decidedByUserId']?.toString(),
      decidedByUserName: json['decidedByUserName']?.toString(),
      comments: json['comments']?.toString(),
      requestedAt: json['requestedAt'] != null
          ? DateTime.tryParse(json['requestedAt'].toString()) ?? DateTime.now()
          : DateTime.now(),
      decidedAt: json['decidedAt'] != null
          ? DateTime.tryParse(json['decidedAt'].toString())
          : null,
    );
  }
}

class CandidateDonor {
  final String facilityId;
  final String facilityName;
  final int surplus;
  final double distanceKm;
  final double durationMinutes;
  final double score;

  CandidateDonor({
    required this.facilityId,
    required this.facilityName,
    required this.surplus,
    required this.distanceKm,
    required this.durationMinutes,
    required this.score,
  });

  factory CandidateDonor.fromJson(Map<String, dynamic> json) {
    return CandidateDonor(
      facilityId: json['facilityId']?.toString() ?? json['id']?.toString() ?? '',
      facilityName: json['facilityName']?.toString() ?? json['name']?.toString() ?? 'Facility',
      surplus: (json['availableSurplus'] ?? json['surplus'] as num?)?.toInt() ?? 0,
      distanceKm: (json['distanceKm'] ?? json['distance'] as num?)?.toDouble() ?? 0.0,
      durationMinutes: (json['durationMinutes'] ?? json['duration'] as num?)?.toDouble() ?? 0.0,
      score: (json['score'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class CoordinatorWorkflowRun {
  final String id;
  final String workflowType;
  final String objective;
  final String status;
  final String? facilityId;
  final String? medicineId;
  final String? transferRequestId;
  final bool requiresApproval;
  final String? errorMessage;
  final String? resultJson;
  final String? sessionId;
  final DateTime createdAt;
  final DateTime? completedAt;
  final List<WorkflowStepModel> steps;
  final List<WorkflowApprovalModel> approvals;

  CoordinatorWorkflowRun({
    required this.id,
    required this.workflowType,
    required this.objective,
    required this.status,
    this.facilityId,
    this.medicineId,
    this.transferRequestId,
    required this.requiresApproval,
    this.errorMessage,
    this.resultJson,
    this.sessionId,
    required this.createdAt,
    this.completedAt,
    this.steps = const [],
    this.approvals = const [],
  });

  factory CoordinatorWorkflowRun.fromJson(Map<String, dynamic> json) {
    var rawSteps = json['steps'];
    List<WorkflowStepModel> stepsList = [];
    if (rawSteps is List) {
      stepsList = rawSteps
          .map((s) => WorkflowStepModel.fromJson(s as Map<String, dynamic>))
          .toList();
    }

    var rawApprovals = json['approvals'];
    List<WorkflowApprovalModel> approvalsList = [];
    if (rawApprovals is List) {
      approvalsList = rawApprovals
          .map((a) => WorkflowApprovalModel.fromJson(a as Map<String, dynamic>))
          .toList();
    }

    return CoordinatorWorkflowRun(
      id: json['id']?.toString() ?? '',
      workflowType: json['workflowType']?.toString() ?? 'StockRedistribution',
      objective: json['objective']?.toString() ?? '',
      status: json['status']?.toString() ?? 'Pending',
      facilityId: json['facilityId']?.toString(),
      medicineId: json['medicineId']?.toString(),
      transferRequestId: json['transferRequestId']?.toString(),
      requiresApproval: json['requiresApproval'] as bool? ?? false,
      errorMessage: json['errorMessage']?.toString(),
      resultJson: json['resultJson']?.toString(),
      sessionId: json['sessionId']?.toString(),
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString()) ?? DateTime.now()
          : DateTime.now(),
      completedAt: json['completedAt'] != null
          ? DateTime.tryParse(json['completedAt'].toString())
          : null,
      steps: stepsList,
      approvals: approvalsList,
    );
  }

  Map<String, dynamic>? get parsedResult {
    if (resultJson == null || resultJson!.isEmpty) return null;
    try {
      return jsonDecode(resultJson!) as Map<String, dynamic>;
    } catch (_) {
      return null;
    }
  }

  List<CandidateDonor> get candidateDonors {
    final parsed = parsedResult;
    if (parsed == null) return [];
    final rawCandidates = parsed['candidates'] ?? parsed['candidate_donors'] ?? parsed['donors'];
    if (rawCandidates is List) {
      return rawCandidates
          .map((c) => CandidateDonor.fromJson(c as Map<String, dynamic>))
          .toList();
    }
    return [];
  }

  String get summaryText {
    final parsed = parsedResult;
    if (parsed != null) {
      final text = parsed['explanation'] ?? parsed['summary'] ?? parsed['response'] ?? parsed['message'];
      if (text != null && text.toString().isNotEmpty) {
        return text.toString();
      }
    }
    if (errorMessage != null && errorMessage!.isNotEmpty) {
      return errorMessage!;
    }
    if (status == 'Completed') {
      return 'Redistribution coordination completed successfully.';
    }
    if (status == 'WaitingForApproval') {
      return 'A redistribution plan has been prepared and requires your confirmation before stock is reserved.';
    }
    return 'Processing supply coordination request with CoordinatorAgent...';
  }
}
