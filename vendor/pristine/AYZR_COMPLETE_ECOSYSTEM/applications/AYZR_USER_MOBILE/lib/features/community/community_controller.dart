import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../../data/models/common_models.dart';
import '../../data/models/user_model.dart';
import '../../core/state/phase.dart';
import '../../data/repositories/repositories.dart';
import '../auth/auth_controller.dart';

/// Community (U15, read-only) + profile performance (U16/U17).
class CommunityController extends ChangeNotifier {
  CommunityController(this._community);

  final CommunityRepository _community;

  CommunitySummary? me;
  List<CommunityTrader> top = [];
  Phase phase = Phase.loading;

  Future<void> load() async {
    phase = Phase.loading;
    notifyListeners();
    try {
      final results = await Future.wait([_community.mySummary(), _community.topTraders()]);
      me = results[0] as CommunitySummary?;
      top = results[1] as List<CommunityTrader>;
      phase = Phase.ready;
    } on AppFailure {
      phase = Phase.error;
    }
    notifyListeners();
  }
}

/// Profile screen data: user identity (from session) + performance ledger.
class ProfileController extends ChangeNotifier {
  ProfileController(this._auth, this._profile);

  final AuthController _auth;
  final ProfileRepository _profile;

  UserModel? get user => _auth.user;

  PerformanceStats? performance;
  Phase phase = Phase.loading;

  Future<void> load() async {
    phase = Phase.loading;
    notifyListeners();
    try {
      performance = await _profile.performance();
      phase = Phase.ready;
    } on AppFailure {
      phase = Phase.error;
    }
    notifyListeners();
  }

  Future<void> logout() => _auth.logout();
}
