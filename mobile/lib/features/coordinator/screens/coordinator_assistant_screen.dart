import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/text_styles.dart';
import '../../auth/presentation/auth_controller.dart';
import '../models/coordinator_models.dart';
import '../services/coordinator_service.dart';

class ChatMessageItem {
  final String id;
  final bool isUser;
  final String text;
  final DateTime timestamp;
  final CoordinatorWorkflowRun? workflowRun;
  final bool isProcessing;
  final String? error;

  ChatMessageItem({
    required this.id,
    required this.isUser,
    required this.text,
    required this.timestamp,
    this.workflowRun,
    this.isProcessing = false,
    this.error,
  });
}

class CoordinatorAssistantScreen extends ConsumerStatefulWidget {
  final String? initialPrompt;
  final String? facilityId;

  const CoordinatorAssistantScreen({
    super.key,
    this.initialPrompt,
    this.facilityId,
  });

  @override
  ConsumerState<CoordinatorAssistantScreen> createState() =>
      _CoordinatorAssistantScreenState();
}

class _CoordinatorAssistantScreenState
    extends ConsumerState<CoordinatorAssistantScreen> {
  final TextEditingController _promptController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final CoordinatorService _coordinatorService = CoordinatorService();

  late final String _sessionId;
  final List<ChatMessageItem> _messages = [];
  bool _isSending = false;

  final List<String> _suggestedPrompts = [
    'Find facilities with surplus stock for Paracetamol 500mg',
    'Plan redistribution for urgent shortage at my facility',
    'Evaluate nearest candidate donors within 50 km',
    'Summarize active transfer statuses',
  ];

  @override
  void initState() {
    super.initState();
    _sessionId = 'sess-${DateTime.now().millisecondsSinceEpoch}-${Random().nextInt(9999)}';
    
    // Add initial greeting from CoordinatorAgent
    _messages.add(
      ChatMessageItem(
        id: 'greet-1',
        isUser: false,
        text:
            'Hello! I am the Aserona Supply Coordinator Agent. I can evaluate surplus inventory across regional facilities, identify optimal redistribution corridors, calculate road logistics, and draft transfer proposals.',
        timestamp: DateTime.now(),
      ),
    );

    if (widget.initialPrompt != null && widget.initialPrompt!.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _handleSend(widget.initialPrompt!);
      });
    }
  }

  @override
  void dispose() {
    _promptController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _handleSend([String? presetText]) async {
    final text = presetText ?? _promptController.text.trim();
    if (text.isEmpty || _isSending) return;

    _promptController.clear();
    final userMsgId = 'usr-${DateTime.now().millisecondsSinceEpoch}';
    final agentMsgId = 'agt-${DateTime.now().millisecondsSinceEpoch}';

    setState(() {
      _isSending = true;
      _messages.add(
        ChatMessageItem(
          id: userMsgId,
          isUser: true,
          text: text,
          timestamp: DateTime.now(),
        ),
      );
      _messages.add(
        ChatMessageItem(
          id: agentMsgId,
          isUser: false,
          text: 'Analyzing objective and dispatching to Redistribution Specialist...',
          timestamp: DateTime.now(),
          isProcessing: true,
        ),
      );
    });
    _scrollToBottom();

    final user = ref.read(authControllerProvider).user;
    final facilityId = widget.facilityId ?? user?.facilityId;

    try {
      final initialRun = await _coordinatorService.startWorkflow(
        objective: text,
        facilityId: facilityId,
        sessionId: _sessionId,
      );

      // Poll until terminal or approval state
      final completedRun = await _coordinatorService.pollWorkflow(initialRun.id);

      if (!mounted) return;
      setState(() {
        final idx = _messages.indexWhere((m) => m.id == agentMsgId);
        if (idx != -1) {
          _messages[idx] = ChatMessageItem(
            id: agentMsgId,
            isUser: false,
            text: completedRun.summaryText,
            timestamp: DateTime.now(),
            workflowRun: completedRun,
            isProcessing: false,
            error: completedRun.errorMessage,
          );
        }
        _isSending = false;
      });
      _scrollToBottom();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        final idx = _messages.indexWhere((m) => m.id == agentMsgId);
        if (idx != -1) {
          _messages[idx] = ChatMessageItem(
            id: agentMsgId,
            isUser: false,
            text: 'Unable to complete coordination request.',
            timestamp: DateTime.now(),
            isProcessing: false,
            error: e.toString().replaceFirst('ApiException: ', ''),
          );
        }
        _isSending = false;
      });
      _scrollToBottom();
    }
  }

  Future<void> _handleApprovalDecision(
    CoordinatorWorkflowRun run,
    WorkflowApprovalModel approval,
    String decision,
  ) async {
    setState(() => _isSending = true);
    try {
      await _coordinatorService.submitApproval(
        workflowId: run.id,
        approvalId: approval.id,
        decision: decision,
        comments: 'Decision submitted from mobile console.',
      );

      // Re-fetch workflow
      final updatedRun = await _coordinatorService.getWorkflow(run.id);
      if (!mounted) return;
      setState(() {
        final idx = _messages.indexWhere((m) => m.workflowRun?.id == run.id);
        if (idx != -1) {
          _messages[idx] = ChatMessageItem(
            id: _messages[idx].id,
            isUser: false,
            text: decision == 'Approved'
                ? 'Proposal approved! Stock reservation and transfer creation have been authorized.'
                : 'Proposal was declined.',
            timestamp: DateTime.now(),
            workflowRun: updatedRun,
          );
        }
        _isSending = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _isSending = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Failed to record approval: $e'),
          backgroundColor: AppColors.error,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                color: AppColors.primary,
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Icon(
                Icons.psychology_rounded,
                color: Colors.white,
                size: 20,
              ),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Coordinator AI', style: AppTextStyles.titleMedium),
                Row(
                  children: [
                    Container(
                      width: 6,
                      height: 6,
                      decoration: const BoxDecoration(
                        color: AppColors.success,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 4),
                    Text(
                      'Grounded • Orchestrator Mode',
                      style: AppTextStyles.bodySmall.copyWith(fontSize: 10),
                    ),
                  ],
                ),
              ],
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Clear Session',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () {
              setState(() {
                _messages.clear();
                _messages.add(
                  ChatMessageItem(
                    id: 'greet-new',
                    isUser: false,
                    text: 'Session reset. Ready for your redistribution or inventory coordination request.',
                    timestamp: DateTime.now(),
                  ),
                );
              });
            },
          ),
        ],
      ),
      body: Column(
        children: [
          // Operational Domain Boundary Banner
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            color: AppColors.primarySurface,
            child: Row(
              children: [
                const Icon(
                  Icons.shield_outlined,
                  size: 16,
                  color: AppColors.primaryDark,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Operational Supply Boundary: redistribution & logistics only. No clinical prescribing or dosing.',
                    style: AppTextStyles.bodySmall.copyWith(
                      color: AppColors.primaryDark,
                      fontSize: 11,
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Messages View
          Expanded(
            child: ListView.builder(
              controller: _scrollController,
              padding: const EdgeInsets.all(16),
              itemCount: _messages.length,
              itemBuilder: (context, index) {
                final msg = _messages[index];
                return _buildMessageBubble(msg);
              },
            ),
          ),

          // Suggested Prompts (when idle)
          if (!_isSending) ...[
            SizedBox(
              height: 38,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: _suggestedPrompts.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (context, i) {
                  return ActionChip(
                    label: Text(
                      _suggestedPrompts[i],
                      style: AppTextStyles.bodySmall.copyWith(
                        color: AppColors.primaryDark,
                        fontWeight: FontWeight.w500,
                        fontSize: 12,
                      ),
                    ),
                    backgroundColor: AppColors.primarySurface,
                    side: BorderSide(color: AppColors.primary.withOpacity(0.3)),
                    onPressed: () => _handleSend(_suggestedPrompts[i]),
                  );
                },
              ),
            ),
            const SizedBox(height: 8),
          ],

          // Input Bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: AppColors.surface,
              border: const Border(top: BorderSide(color: AppColors.border)),
            ),
            child: SafeArea(
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _promptController,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _handleSend(),
                      decoration: InputDecoration(
                        hintText: 'Ask Coordinator to plan redistribution...',
                        hintStyle: AppTextStyles.bodySmall,
                        filled: true,
                        fillColor: AppColors.background,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 12,
                        ),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(24),
                          borderSide: const BorderSide(color: AppColors.border),
                        ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(24),
                          borderSide: const BorderSide(color: AppColors.border),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(24),
                          borderSide: const BorderSide(color: AppColors.primary),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  CircleAvatar(
                    backgroundColor: _isSending ? AppColors.border : AppColors.primary,
                    child: IconButton(
                      icon: _isSending
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : const Icon(Icons.arrow_upward_rounded, color: Colors.white),
                      onPressed: _isSending ? null : () => _handleSend(),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMessageBubble(ChatMessageItem msg) {
    if (msg.isUser) {
      return Align(
        alignment: Alignment.centerRight,
        child: Container(
          margin: const EdgeInsets.only(bottom: 12, left: 48),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          decoration: BoxDecoration(
            color: AppColors.primary,
            borderRadius: const BorderRadius.only(
              topLeft: Radius.circular(16),
              topRight: Radius.circular(16),
              bottomLeft: Radius.circular(16),
              bottomRight: Radius.circular(4),
            ),
          ),
          child: Text(
            msg.text,
            style: AppTextStyles.bodyMedium.copyWith(color: Colors.white),
          ),
        ),
      );
    }

    final run = msg.workflowRun;
    final candidates = run?.candidateDonors ?? [];
    final pendingApproval = run?.approvals.where((a) => a.decision == 'Pending').firstOrNull;

    return Align(
      alignment: Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: 16, right: 32),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Agent header
            Row(
              children: [
                const CircleAvatar(
                  radius: 12,
                  backgroundColor: AppColors.primarySurface,
                  child: Icon(Icons.psychology, size: 14, color: AppColors.primary),
                ),
                const SizedBox(width: 8),
                Text('Coordinator Agent', style: AppTextStyles.titleSmall),
                const SizedBox(width: 8),
                if (run != null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: run.status == 'Completed'
                          ? AppColors.successLight
                          : run.status == 'WaitingForApproval'
                              ? AppColors.warningLight
                              : AppColors.infoLight,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      run.status,
                      style: AppTextStyles.badge.copyWith(
                        color: run.status == 'Completed'
                            ? AppColors.success
                            : run.status == 'WaitingForApproval'
                                ? AppColors.warning
                                : AppColors.info,
                        fontSize: 9,
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 6),

            // Message Body Container
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: const BorderRadius.only(
                  topLeft: Radius.circular(4),
                  topRight: Radius.circular(16),
                  bottomLeft: Radius.circular(16),
                  bottomRight: Radius.circular(16),
                ),
                border: Border.all(color: AppColors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (msg.isProcessing) ...[
                    Row(
                      children: [
                        const SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(msg.text, style: AppTextStyles.bodySmall),
                        ),
                      ],
                    ),
                  ] else ...[
                    Text(msg.text, style: AppTextStyles.bodyMedium),
                  ],

                  if (msg.error != null) ...[
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: AppColors.errorLight,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.error_outline, size: 16, color: AppColors.error),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              msg.error!,
                              style: AppTextStyles.bodySmall.copyWith(color: AppColors.error),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],

                  // Candidate Donors Section
                  if (candidates.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    const Divider(),
                    const SizedBox(height: 8),
                    Text(
                      'RANKED REDISTRIBUTION CANDIDATES',
                      style: AppTextStyles.badge.copyWith(color: AppColors.textSecondary),
                    ),
                    const SizedBox(height: 8),
                    ListView.separated(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      itemCount: candidates.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 8),
                      itemBuilder: (context, idx) {
                        final donor = candidates[idx];
                        return Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: idx == 0 ? AppColors.primarySurface : AppColors.background,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: idx == 0
                                  ? AppColors.primary.withOpacity(0.4)
                                  : AppColors.border,
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Text(
                                      '#${idx + 1} ${donor.facilityName}',
                                      style: AppTextStyles.titleSmall.copyWith(
                                        color: idx == 0 ? AppColors.primaryDark : AppColors.textPrimary,
                                      ),
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                    decoration: BoxDecoration(
                                      color: AppColors.successLight,
                                      borderRadius: BorderRadius.circular(6),
                                    ),
                                    child: Text(
                                      'Surplus: ${donor.surplus} units',
                                      style: AppTextStyles.badge.copyWith(color: AppColors.success),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Row(
                                children: [
                                  const Icon(Icons.route_outlined, size: 14, color: AppColors.textSecondary),
                                  const SizedBox(width: 4),
                                  Text(
                                    '${donor.distanceKm.toStringAsFixed(1)} km',
                                    style: AppTextStyles.bodySmall,
                                  ),
                                  const SizedBox(width: 12),
                                  const Icon(Icons.timer_outlined, size: 14, color: AppColors.textSecondary),
                                  const SizedBox(width: 4),
                                  Text(
                                    '${donor.durationMinutes.toStringAsFixed(0)} mins',
                                    style: AppTextStyles.bodySmall,
                                  ),
                                  const Spacer(),
                                  Text(
                                    'Score: ${(donor.score * 100).toStringAsFixed(0)}%',
                                    style: AppTextStyles.bodySmall.copyWith(
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.primary,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                  ],

                  // Approval & Human Confirmation Card
                  if (pendingApproval != null) ...[
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: AppColors.warningLight,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppColors.warning.withOpacity(0.5)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              const Icon(Icons.verified_user_outlined, color: AppColors.warning, size: 20),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'Human-in-the-Loop Confirmation Required',
                                  style: AppTextStyles.titleSmall.copyWith(color: AppColors.warning),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'Authorize stock allocation and create formal transfer request.',
                            style: AppTextStyles.bodySmall.copyWith(color: AppColors.textPrimary),
                          ),
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              Expanded(
                                child: OutlinedButton(
                                  onPressed: _isSending
                                      ? null
                                      : () => _handleApprovalDecision(run!, pendingApproval, 'Rejected'),
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: AppColors.error,
                                    side: const BorderSide(color: AppColors.error),
                                  ),
                                  child: const Text('Decline'),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: ElevatedButton(
                                  onPressed: _isSending
                                      ? null
                                      : () => _handleApprovalDecision(run!, pendingApproval, 'Approved'),
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: AppColors.primary,
                                    foregroundColor: Colors.white,
                                  ),
                                  child: const Text('Confirm & Authorize'),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],

                  // Link to Resulting Transfer (if present)
                  if (run?.transferRequestId != null && run!.transferRequestId!.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    ElevatedButton.icon(
                      icon: const Icon(Icons.arrow_forward_rounded, size: 16),
                      label: const Text('Open Transfer Record'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.secondary,
                        foregroundColor: Colors.white,
                      ),
                      onPressed: () => context.push('/transfers/${run.transferRequestId}'),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
