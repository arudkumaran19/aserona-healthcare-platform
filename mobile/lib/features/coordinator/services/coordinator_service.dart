import 'dart:async';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_exceptions.dart';
import '../../../core/storage/secure_storage.dart';
import '../models/coordinator_models.dart';

class CoordinatorService {
  final ApiClient _apiClient;

  CoordinatorService({ApiClient? apiClient})
      : _apiClient = apiClient ?? ApiClient();

  /// Starts an orchestration workflow via CoordinatorAgent through ASP.NET Core gateway
  Future<CoordinatorWorkflowRun> startWorkflow({
    required String objective,
    String? workflowType = 'StockRedistribution',
    String? facilityId,
    String? medicineId,
    String? transferRequestId,
    String? sessionId,
    Map<String, dynamic>? parameters,
  }) async {
    final user = await SecureStorageService().getUser();
    final userId =
        user?['userId']?.toString() ?? user?['id']?.toString() ?? '';

    final payload = {
      'objective': objective,
      'workflowType': workflowType,
      if (facilityId != null && facilityId.isNotEmpty) 'facilityId': facilityId,
      if (medicineId != null && medicineId.isNotEmpty) 'medicineId': medicineId,
      if (transferRequestId != null && transferRequestId.isNotEmpty)
        'transferRequestId': transferRequestId,
      if (sessionId != null && sessionId.isNotEmpty) 'sessionId': sessionId,
      if (userId.isNotEmpty) 'initiatorUserId': userId,
      if (parameters != null) 'parameters': parameters,
    };

    final response = await _apiClient.post('/api/workflows', body: payload);
    if (response is Map<String, dynamic>) {
      final data = response['data'] ?? response;
      return CoordinatorWorkflowRun.fromJson(data as Map<String, dynamic>);
    }
    throw ApiException(
      statusCode: 500,
      message: 'Failed to initiate Coordinator workflow.',
    );
  }

  /// Retrieves the current status and state of a workflow run
  Future<CoordinatorWorkflowRun> getWorkflow(String id) async {
    final response = await _apiClient.get('/api/workflows/$id');
    if (response is Map<String, dynamic>) {
      final data = response['data'] ?? response;
      return CoordinatorWorkflowRun.fromJson(data as Map<String, dynamic>);
    }
    throw ApiException(
      statusCode: 404,
      message: 'Workflow run $id not found.',
    );
  }

  /// Polls the workflow run until terminal state or timeout
  Future<CoordinatorWorkflowRun> pollWorkflow(
    String id, {
    Duration pollInterval = const Duration(seconds: 1),
    Duration timeout = const Duration(seconds: 30),
  }) async {
    final stopwatch = Stopwatch()..start();
    while (stopwatch.elapsed < timeout) {
      final run = await getWorkflow(id);
      final status = run.status;
      if (status == 'Completed' ||
          status == 'WaitingForApproval' ||
          status == 'Failed' ||
          status == 'Rejected' ||
          status == 'Cancelled') {
        return run;
      }
      final completer = Completer<void>();
      Timer(pollInterval, () {
        if (!completer.isCompleted) completer.complete();
      });
      await completer.future;
    }
    return await getWorkflow(id);
  }

  /// Submits human-in-the-loop approval or rejection for protected redistribution actions
  Future<WorkflowApprovalModel> submitApproval({
    required String workflowId,
    required String approvalId,
    required String decision, // 'Approved' or 'Rejected'
    String? comments,
  }) async {
    final payload = {
      'decision': decision,
      if (comments != null && comments.isNotEmpty) 'comments': comments,
    };

    final response = await _apiClient.post(
      '/api/workflows/$workflowId/approvals/$approvalId',
      body: payload,
    );
    if (response is Map<String, dynamic>) {
      final data = response['data'] ?? response;
      return WorkflowApprovalModel.fromJson(data as Map<String, dynamic>);
    }
    throw ApiException(
      statusCode: 500,
      message: 'Failed to record approval decision.',
    );
  }

  /// Retrieves existing workflows in the active session
  Future<List<CoordinatorWorkflowRun>> getWorkflowsBySession(
      String sessionId) async {
    final response =
        await _apiClient.get('/api/workflows/session/$sessionId');
    if (response is List) {
      return response
          .map((item) =>
              CoordinatorWorkflowRun.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    return [];
  }
}
