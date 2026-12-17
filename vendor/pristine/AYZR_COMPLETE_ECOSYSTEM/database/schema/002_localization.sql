-- ============================================================
-- AYZR Migration 002 — نظام الترجمة والتوطين (إضافي بحت — لا يعدل جداول قائمة)
-- التطبيق المرجعي: مخزن JSON المركزي (contentTranslations/translationJobs/
-- translateSettings/glossary تُنشأ تلقائياً عند أول استخدام — انظر core/store.js).
-- هذا الملف لتطبيقات PostgreSQL (بنية 001 + الطبقة الجديدة أدناه).
-- ============================================================

-- 1) سجل المحتوى الأصلي (النص الحر فقط — الـpayload المنظم يبقى في جداول التوصيات)
CREATE TABLE IF NOT EXISTS content_translations_meta (
  id            BIGSERIAL PRIMARY KEY,
  content_id    TEXT NOT NULL,               -- rec-1234 / cm-567 / vm-… / rec-…-ts
  content_type  TEXT NOT NULL,               -- recommendation_note | channel_message | vip_message | vip_reply | rec_update_detail
  author_role   TEXT NOT NULL DEFAULT 'analyst',
  source_lang   TEXT NOT NULL DEFAULT 'ar',
  source_text   TEXT NOT NULL,               -- الأصل كما كتبه صاحبه — لا يُعدل أبداً
  source_hash   TEXT NOT NULL,               -- sha256[:16] — تغيّره يعني إصداراً جديداً
  version       INT  NOT NULL DEFAULT 1,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (content_id, version)
);
CREATE INDEX IF NOT EXISTS ix_ctm_type ON content_translations_meta (content_type, created_at DESC);

-- 2) الترجمات — واحدة لكل (محتوى، إصدار، لغة) توزَّع على كل المستخدمين (لا ترجمة لكل مستخدم)
CREATE TABLE IF NOT EXISTS content_translations (
  id             BIGSERIAL PRIMARY KEY,
  content_id     TEXT NOT NULL,
  version        INT  NOT NULL,
  language_code  TEXT NOT NULL,              -- en | tr | (لغات مستقبلية)
  translated_text TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'queued'
                 CHECK (status IN ('queued','processing','completed','failed','needs_review')),
  provider       TEXT,                       -- zai-cli | openai-compatible | builtin | manual
  model_version  TEXT,
  chars          INT,
  numeric_check  TEXT DEFAULT 'pass',        -- pass | mismatch (حماية البيانات التداولية)
  translated_at  TIMESTAMPTZ,
  reviewed_at    TIMESTAMPTZ,                -- مراجعة/تعديل يدوي من مركز التوطين
  reviewed_by    TEXT,
  UNIQUE (content_id, version, language_code)
);
CREATE INDEX IF NOT EXISTS ix_ct_status ON content_translations (status, language_code);

-- 3) طابور الترجمة — وظيفة لكل (محتوى، إصدار، لغة) مع retry بـExponential Backoff
CREATE TABLE IF NOT EXISTS translation_jobs (
  id             BIGSERIAL PRIMARY KEY,
  content_id     TEXT NOT NULL,
  content_type   TEXT,
  version        INT  NOT NULL DEFAULT 1,
  source_language TEXT NOT NULL DEFAULT 'ar',
  target_language TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'queued'
                 CHECK (status IN ('queued','processing','completed','failed','needs_review')),
  retry_count    INT NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ,
  error_message  TEXT,
  provider       TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at   TIMESTAMPTZ
);
-- SKIP LOCKED للعاملين المتعددين (توسع أفقي آمن)
CREATE INDEX IF NOT EXISTS ix_tj_pick ON translation_jobs (status, next_attempt_at NULLS FIRST)
  WHERE status IN ('queued','retry_wait');
CREATE UNIQUE INDEX IF NOT EXISTS ux_tj_dedupe ON translation_jobs (content_id, version, target_language)
  WHERE status <> 'failed';

-- 4) قاموس المصطلحات المركزي (الافتراضي المدمج في الكود؛ هذا الجدول للتعديلات من لوحة المالك)
CREATE TABLE IF NOT EXISTS translation_glossary (
  ar_text  TEXT PRIMARY KEY,
  en_text  TEXT,
  tr_text  TEXT,
  lang4    TEXT,                             -- عمود لغة رابعة مستقبلية
  category TEXT DEFAULT 'custom',
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5) إعدادات التوطين (مفتاح واحد) — المزود/اللغات/الحدود بلا أسرار
CREATE TABLE IF NOT EXISTS translate_settings (
  id            INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled       BOOLEAN NOT NULL DEFAULT true,
  languages     TEXT[] NOT NULL DEFAULT '{en,tr}',
  default_source TEXT NOT NULL DEFAULT 'ar',
  provider      TEXT NOT NULL DEFAULT 'auto',   -- auto | zai-cli | openai-compatible | builtin
  model         TEXT,
  daily_char_cap BIGINT NOT NULL DEFAULT 500000,
  simulation    TEXT NOT NULL DEFAULT 'none',   -- none | outage | numeric_mismatch
  stats_json    JSONB NOT NULL DEFAULT '{}',
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6) سجل استخدام/تكلفة يومي (المراقبة وحدود الإنفاق)
CREATE TABLE IF NOT EXISTS translation_usage_daily (
  day      DATE PRIMARY KEY,
  chars    BIGINT NOT NULL DEFAULT 0,
  requests INT NOT NULL DEFAULT 0,
  completed INT NOT NULL DEFAULT 0,
  failed   INT NOT NULL DEFAULT 0
);

-- قواعد صارمة مطبقة على مستوى التطبيق (كما في المخزن المركزي):
--  * النص الأصلي لا يُحدَّث إلا بحقل version جديد (تريغر اختياري أدناه).
--  * الترجمة تُقدَّم للمستخدم فقط عند status='completed' وnumeric_check='pass' — وإلا الأصل العربي.
--  * مزود الترجمة لا يرى إلا النص الحر — لا أسعار ولا اتجاهات ولا هويات مستخدمين.
/*
CREATE OR REPLACE FUNCTION forbid_source_edit() RETURNS trigger AS $$
BEGIN
  IF NEW.source_hash <> OLD.source_hash AND NEW.version <= OLD.version THEN
    RAISE EXCEPTION 'changing source text requires a new version';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_ctm_source_lock BEFORE UPDATE ON content_translations_meta
  FOR EACH ROW EXECUTE FUNCTION forbid_source_edit();
*/
