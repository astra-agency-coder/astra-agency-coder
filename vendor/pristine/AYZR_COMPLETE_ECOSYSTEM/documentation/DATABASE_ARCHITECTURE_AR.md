# DATABASE_ARCHITECTURE_AR.md
الإنتاج: PostgreSQL 16 (Docker) + migrations 001–003 (فهرسة/قيود/append-only audit) + Redis للطوابير.
التحقق هنا: تنفيذ SQL فعلي عبر pg-mem لكل الملفات الثلاثة ✓ — الاتصال الإنتاجي على VPS.
JSON store يبقى fallback للتطوير — لا يُعرض كقاعدة إنتاج (موثق سابقاً ويبقى صادقاً).
