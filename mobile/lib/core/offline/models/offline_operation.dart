import 'dart:convert';
import 'package:flutter/foundation.dart';

enum OfflineOperationStatus {
  pending,
  syncing,
  synced,
  failed,
  conflict,
}

@immutable
class OfflineOperation {
  final String operationId;
  final String operationType;
  final String endpoint;
  final String httpMethod;
  final Map<String, dynamic> payload;
  final DateTime createdAt;
  final OfflineOperationStatus status;
  final int retryCount;
  final String? lastError;
  final String idempotencyKey;

  const OfflineOperation({
    required this.operationId,
    required this.operationType,
    required this.endpoint,
    this.httpMethod = 'POST',
    required this.payload,
    required this.createdAt,
    this.status = OfflineOperationStatus.pending,
    this.retryCount = 0,
    this.lastError,
    required this.idempotencyKey,
  });

  OfflineOperation copyWith({
    OfflineOperationStatus? status,
    int? retryCount,
    String? lastError,
  }) {
    return OfflineOperation(
      operationId: operationId,
      operationType: operationType,
      endpoint: endpoint,
      httpMethod: httpMethod,
      payload: payload,
      createdAt: createdAt,
      status: status ?? this.status,
      retryCount: retryCount ?? this.retryCount,
      lastError: lastError ?? this.lastError,
      idempotencyKey: idempotencyKey,
    );
  }

  Map<String, dynamic> toMap() => {
        'operationId': operationId,
        'operationType': operationType,
        'endpoint': endpoint,
        'httpMethod': httpMethod,
        'payload': jsonEncode(payload),
        'createdAt': createdAt.toIso8601String(),
        'status': status.name,
        'retryCount': retryCount,
        'lastError': lastError,
        'idempotencyKey': idempotencyKey,
      };

  factory OfflineOperation.fromMap(Map<String, dynamic> map) {
    return OfflineOperation(
      operationId: map['operationId'] as String,
      operationType: map['operationType'] as String,
      endpoint: map['endpoint'] as String,
      httpMethod: map['httpMethod'] as String? ?? 'POST',
      payload: jsonDecode(map['payload'] as String) as Map<String, dynamic>,
      createdAt: DateTime.parse(map['createdAt'] as String),
      status: OfflineOperationStatus.values.firstWhere(
        (e) => e.name == map['status'],
        orElse: () => OfflineOperationStatus.pending,
      ),
      retryCount: map['retryCount'] as int? ?? 0,
      lastError: map['lastError'] as String?,
      idempotencyKey: map['idempotencyKey'] as String? ?? map['operationId'] as String,
    );
  }
}

