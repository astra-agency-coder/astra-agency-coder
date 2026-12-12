import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api/api_client.dart';
import '../models/models.dart';

/// Support tickets (tier-prioritized) + account stats (Personal Ledger).
class SupportState {
  SupportState({
    this.tickets = const [],
    this.loading = false,
    this.sending = false,
    this.error,
    this.openTicketId,
    this.openMessages = const [],
  });

  final List<Ticket> tickets;
  final bool loading;
  final bool sending;
  final String? error;
  final String? openTicketId;
  final List<TicketMessage> openMessages;

  SupportState copyWith({
    List<Ticket>? tickets,
    bool? loading,
    bool? sending,
    String? error,
    bool clearError = false,
    String? openTicketId,
    List<TicketMessage>? openMessages,
  }) =>
      SupportState(
        tickets: tickets ?? this.tickets,
        loading: loading ?? this.loading,
        sending: sending ?? this.sending,
        error: clearError ? null : (error ?? this.error),
        openTicketId: openTicketId ?? this.openTicketId,
        openMessages: openMessages ?? this.openMessages,
      );
}

class SupportNotifier extends StateNotifier<SupportState> {
  SupportNotifier() : super(SupportState());

  Future<void> load() async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      final res = await ApiClient.instance.dio.get('/support/tickets');
      final list = (Map<String, dynamic>.from(res.data as Map)['tickets'] as List? ?? [])
          .map((e) => Ticket.fromMap(Map<String, dynamic>.from(e as Map)))
          .toList();
      state = state.copyWith(tickets: list, loading: false);
    } on DioException catch (e) {
      state = state.copyWith(loading: false, error: ApiClient.messageOf(e, 'تعذر تحميل التذاكر'));
    }
  }

  Future<void> openTicket(String ticketId) async {
    state = state.copyWith(openTicketId: ticketId);
    try {
      final res = await ApiClient.instance.dio.get('/support/tickets/$ticketId');
      final data = Map<String, dynamic>.from(res.data as Map);
      final msgs = (data['messages'] as List? ?? [])
          .map((e) => TicketMessage.fromMap(Map<String, dynamic>.from(e as Map)))
          .toList();
      state = state.copyWith(openMessages: msgs);
    } on DioException catch (e) {
      state = state.copyWith(error: ApiClient.messageOf(e, 'تعذر فتح المحادثة'));
    }
  }

  Future<bool> createTicket(String subject, String message) async {
    state = state.copyWith(sending: true, clearError: true);
    try {
      await ApiClient.instance.dio.post('/support/tickets', data: {
        'subject': subject,
        'message': message,
      });
      await load();
      state = state.copyWith(sending: false);
      return true;
    } on DioException catch (e) {
      state = state.copyWith(sending: false, error: ApiClient.messageOf(e, 'تعذر إنشاء التذكرة'));
      return false;
    }
  }

  Future<bool> reply(String ticketId, String message) async {
    state = state.copyWith(sending: true, clearError: true);
    try {
      await ApiClient.instance.dio.post('/support/tickets/$ticketId/messages', data: {'message': message});
      await openTicket(ticketId);
      state = state.copyWith(sending: false);
      return true;
    } on DioException catch (e) {
      state = state.copyWith(sending: false, error: ApiClient.messageOf(e, 'تعذر إرسال الرد'));
      return false;
    }
  }
}

final supportProvider =
    StateNotifierProvider<SupportNotifier, SupportState>((ref) => SupportNotifier());

class AccountState {
  AccountState({this.ledger, this.loading = false});

  final Ledger? ledger;
  final bool loading;

  AccountState copyWith({Ledger? ledger, bool? loading}) => AccountState(
        ledger: ledger ?? this.ledger,
        loading: loading ?? this.loading,
      );
}

class AccountNotifier extends StateNotifier<AccountState> {
  AccountNotifier() : super(AccountState());

  Future<void> loadLedger({String? month}) async {
    state = state.copyWith(loading: true);
    try {
      final res = await ApiClient.instance.dio.get(
        '/stats/me/ledger',
        queryParameters: month == null ? null : {'month': month},
      );
      state = state.copyWith(
        ledger: Ledger.fromMap(Map<String, dynamic>.from(res.data as Map)),
        loading: false,
      );
    } on DioException {
      state = state.copyWith(loading: false);
    }
  }
}

final accountProvider =
    StateNotifierProvider<AccountNotifier, AccountState>((ref) => AccountNotifier());
