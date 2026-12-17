/// نموذج المستخدم والباقات — العقد المرجعي من domain_test (tierFromServer/
/// roleFromServer) وعقد userPublic في Backend المركزي.
/// لغة الحساب هنا مصدر مزامنة الأجهزة (تصحيح F10).
library;

/// أدوار الحسابات — analyst فقط يُحوَّل لشاشة التطبيق الخاطئ في تطبيق المتداول.
enum AccountRole { user, trader, analyst, staff, owner }

/// خريطة الأدوار: analyst يميز المحلل؛ كل ما عداها مستخدم (domain_test).
AccountRole roleFromServer(String? raw) =>
    (raw ?? '').toLowerCase() == 'analyst' ? AccountRole.analyst : AccountRole.user;

/// مستويات الاشتراك الثلاثة + المجاني — ثابتة (لا إضافة Plus مستويات جديدة).
enum SubscriptionTier { free, plus, pro, vip }

/// خريطة المستويات من الخادم — VIP_GOLD/VIP GOLD تُعتبر VIP (domain_test).
SubscriptionTier tierFromServer(String? raw) {
  final t = (raw ?? '').toUpperCase().replaceAll('_', ' ').trim();
  if (t == 'PLUS') return SubscriptionTier.plus;
  if (t == 'PRO') return SubscriptionTier.pro;
  if (t == 'VIP' || t == 'VIP GOLD') return SubscriptionTier.vip;
  return SubscriptionTier.free;
}

class UserModel {
  const UserModel({
    required this.id,
    required this.name,
    required this.email,
    this.username,
    required this.role,
    required this.tier,
    this.publicId,
    this.renewalDate,
    this.avatarUrl,
    this.language,
    this.isGuest = false,
  });

  final String id;
  final String name;
  final String email;
  final String? username;
  final AccountRole role;
  final SubscriptionTier tier;
  final String? publicId;
  /// تاريخ التجديد كـDateTime (عقد شاشة الملف: Formatters.dateYMD).
  final DateTime? renewalDate;
  final String? avatarUrl;
  /// لغة الحساب المحفوظة في الخادم (ar | en | tr) — تُعاد عند كل دخول.
  final String? language;
  /// جلسة ضيف — الترقية تتم بربط حساب دائم دون فقدان البيانات (أمر التنفيذ قسم 6).
  final bool isGuest;

  bool get isTrader => role == AccountRole.user;
  bool get isVip => tier == SubscriptionTier.vip;

  UserModel copyWith({String? language, SubscriptionTier? tier}) => UserModel(
        id: id,
        name: name,
        email: email,
        username: username,
        role: role,
        tier: tier ?? this.tier,
        publicId: publicId,
        renewalDate: renewalDate,
        avatarUrl: avatarUrl,
        language: language ?? this.language,
      );

  factory UserModel.fromJson(Map<String, dynamic> j) => UserModel(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? j['full_name'] ?? '').toString(),
        email: (j['email'] ?? '').toString(),
        username: j['username']?.toString(),
        role: roleFromServer(j['role']?.toString()),
        tier: tierFromServer(j['tier']?.toString()),
        publicId: j['public_id']?.toString(),
        renewalDate: DateTime.tryParse((j['renewal_date'] ?? '').toString()),
        avatarUrl: j['avatar_url']?.toString(),
        language: j['language']?.toString(),
        isGuest: j['is_guest'] == true,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'email': email,
        if (username != null) 'username': username,
        'role': role.name,
        'tier': tier.name.toUpperCase(),
        if (publicId != null) 'public_id': publicId,
        if (renewalDate != null) 'renewal_date': renewalDate,
        if (avatarUrl != null) 'avatar_url': avatarUrl,
        if (language != null) 'language': language,
      };
}
