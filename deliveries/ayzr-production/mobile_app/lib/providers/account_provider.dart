import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api/api_client.dart';
import '../models/models.dart';

/// Account ledger: monthly performance stats + per-signal outcome history.
class AccountState {
  AccountState({this.ledger, this.loading = false, this.error});

  final Ledger? ledger;
  final bool loading;
  final String? error;

  AccountState copyWith({
    Ledger? ledger,
    bool? loading,
    String? error,
    bool clearError = false,
  }) =>
      AccountState(
        ledger: ledger ?? this.ledger,
        loading: loading ?? this.loading,
        error: clearError ? null : (error ?? this.error),
      );
}

class AccountNotifier extends StateNotifier<AccountState> {
  AccountNotifier() : super(AccountState());

  Future<void> loadLedger() async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      final res = await ApiClient.instance.dio.get('/stats/me/ledger');
      final map = Map<String, dynamic>.from(res.data as Map);
      final ledgerMap = map['ledger'] as Map?;
      state = state.copyWith(
        ledger: ledgerMap == null
            ? null
            : Ledger.fromMap(Map<String, dynamic>.from(ledgerMap)),
        loading: false,
      );
    } on DioException catch (e) {
      state = state.copyWith(
        loading: false,
        error: e.response?.data is Map
            ? (e.response!.data as Map)['message']?.toString()
            : 'NETWORK_ERROR',
      );
    }
  }
}

final accountProvider =
    StateNotifierProvider<AccountNotifier, AccountState>((ref) => AccountNotifier());
