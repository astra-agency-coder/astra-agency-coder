# KNOWN_LIMITATIONS_AR.md — القيود الصادقة
1. Docker run / APK build / HTTPS issuance: لم تُنفذ هنا (لا Docker/Android SDK/نطاق) — الملفات جاهزة وموثقة خطوة بخطوة.
2. Google OAuth + Web Push + مزود دفع خارجي: Requires External Credentials — المسارات جاهزة وتعيد حالات صادقة بلا مفاتيح.
3. جودة LLM: z-ai CLI متاح ببيئة البناء (توليد حقيقي مختبر) — على VPS ثبّت z-ai أو ضبط ANALYSIS_API_*.
4. Multi-size image variants: تُخزن الصورة الأصلية فقط — التحويل يتطلب sharp/ffmpeg على VPS (hook موثق).
5. Scenario Monitoring (10.5): البنية جاهزة (شروط تفعيل/إبطال في السجل) — المراقبة الآلية لاحقة، لا تحويل لتوصيات أبداً.
6. flutters analyze-green مؤكد لكل التطبيقات؛ تدفق الضيف مختبر عبر API (تجربة UI يدوية على الأجهزة).
