# GUEST_ACCESS_AND_ACCOUNT_LINKING_AR.md
POST /auth/guest (8/ساعة/IP، lang∈ar/en/tr) → هوية accounts+users موثقة (is_guest:true، tier free) + access/refresh.
POST /auth/guest/link (mode=create|existing|google): نقل اللغة/التفضيلات/الإعجابات/التسجيلات/الأجهزة/التذاكر بدمج بلا تكرار + إبطال جلسات الضيف + Idempotency (guest_already_linked) + audit.
الضيف محكوم: tier=free ثابت، لا مسارات محلل/إدارة. Google: يتطلب GOOGLE_CLIENT_ID/SECRET — بلا مفاتيح يعيد 501 صادقاً مع دليل الإعداد.
العميل: زر «ابدأ مجاناً» (جوال+ويب) + بطاقة ترقية في الإعدادات تنقل بياناتك عند الربط.
