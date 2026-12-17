-- ============================================================================
-- AYZR Central Backend — المخطط القياسي الإنتاجي (PostgreSQL 14+)
-- هذا الملف هو المرجع الكامل للجداول والعلاقات والفهارس.
-- طبقة التشغيل المرجعية في هذا المستودع (src/core/store.js) تحافظ على نفس العقد
-- حرفياً؛ عند الترحيل إلى PostgreSQL تُستبدل طبقة المستودعات فقط (Repositories)
-- دون أي تغيير في البوابات أو المنطق. انظر DATABASE_SCHEMA_AR.md للشرح.
-- سياسة الترحيل: Backup → Staging → اختبار توافق التطبيقات القديمة → خطة Rollback → نشر.
-- ============================================================================

-- ========= الهوية المركزية =========
CREATE TABLE IF NOT EXISTS accounts (
  id             VARCHAR(24) PRIMARY KEY,           -- u-xxxx / emp-xxx / an-xxx / owner-root
  username       VARCHAR(24) UNIQUE NOT NULL,       -- AYZR Account (فريد، محجوزات ممنوعة، فحص من الخادم)
  role           VARCHAR(16) NOT NULL CHECK (role IN ('trader','analyst','staff','owner')),
  staff_level    VARCHAR(16),                       -- manager/operator/agent/auditor (للموظفين)
  display_name   VARCHAR(60) NOT NULL,
  recovery_email VARCHAR(190) UNIQUE NOT NULL,      -- استرداد فقط — غير موثق (بلا OTP بقرار المالك)
  phone_e164     VARCHAR(16),
  country        VARCHAR(60),
  password_salt  VARCHAR(64) NOT NULL,
  password_hash  VARCHAR(128) NOT NULL,             -- scrypt/Argon2id — لا نص واضح أبداً
  mfa_secret     VARCHAR(64),                       -- إلزامي لـowner/staff/analyst
  audience_preference JSONB DEFAULT '[\"all\"]',    -- للمحللين
  vip_channel    BOOLEAN DEFAULT FALSE,
  status         VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','banned','inactive','disabled')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at  TIMESTAMPTZ,
  last_activity  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_accounts_role    ON accounts(role);
CREATE INDEX IF NOT EXISTS idx_accounts_status  ON accounts(status);

CREATE TABLE IF NOT EXISTS devices (
  id         VARCHAR(24) PRIMARY KEY,
  account_id VARCHAR(24) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  device_id  VARCHAR(80),
  platform   VARCHAR(8) NOT NULL CHECK (platform IN ('android','ios','web')),
  name       VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_devices_account ON devices(account_id);

CREATE TABLE IF NOT EXISTS push_tokens (
  id         VARCHAR(24) PRIMARY KEY,
  account_id VARCHAR(24) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  device_id  VARCHAR(80),
  platform   VARCHAR(8) NOT NULL,
  token      VARCHAR(300) NOT NULL,
  active     BOOLEAN NOT NULL DEFAULT TRUE,        -- يُعطّل ذاتياً عند Invalid/Unregistered
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (account_id, platform, token)
);
CREATE INDEX IF NOT EXISTS idx_push_tokens_account ON push_tokens(account_id) WHERE active;

CREATE TABLE IF NOT EXISTS sessions (
  id            VARCHAR(32) PRIMARY KEY,
  account_id    VARCHAR(24) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  device_id     VARCHAR(80),
  role          VARCHAR(16) NOT NULL,
  platform      VARCHAR(16),
  ua            VARCHAR(180),
  ip            VARCHAR(64),
  refresh_hash  CHAR(64) UNIQUE NOT NULL,           -- SHA-256 فقط — لا رموز خام
  family        VARCHAR(16) NOT NULL,               -- عائلة الـRotation لكشف إعادة الاستخدام
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_refresh  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ NOT NULL,
  revoked       BOOLEAN NOT NULL DEFAULT FALSE,
  replaced_by   VARCHAR(32),
  reused_detected BOOLEAN DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions(account_id) WHERE NOT revoked;
CREATE INDEX IF NOT EXISTS idx_sessions_family  ON sessions(family);

-- ========= الاسترداد (بلا OTP) =========
CREATE TABLE IF NOT EXISTS recovery_questions (
  id          BIGSERIAL PRIMARY KEY,
  account_id  VARCHAR(24) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  question    VARCHAR(140) NOT NULL,
  answer_salt VARCHAR(64) NOT NULL,
  answer_hash VARCHAR(128) NOT NULL,                -- توحيد + scrypt — لا نص واضح ولا عرض للموظفين
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_recq_account ON recovery_questions(account_id);

CREATE TABLE IF NOT EXISTS recovery_codes (
  id         BIGSERIAL PRIMARY KEY,
  account_id VARCHAR(24) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  code_hash  CHAR(64) NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT FALSE,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_recc_account ON recovery_codes(account_id) WHERE NOT used;

CREATE TABLE IF NOT EXISTS recovery_attempts (       -- مراقبة الأنشطة المشبوهة
  id          BIGSERIAL PRIMARY KEY,
  username_or_email VARCHAR(60),
  ok          BOOLEAN NOT NULL,
  reasons     JSONB,
  ip          VARCHAR(64),
  at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_recatt_at ON recovery_attempts(at);

CREATE TABLE IF NOT EXISTS password_resets (
  id          BIGSERIAL PRIMARY KEY,
  token_hash  CHAR(64) UNIQUE NOT NULL,
  account_id  VARCHAR(24) NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  via         VARCHAR(12) NOT NULL CHECK (via IN ('questions','code')),
  used        BOOLEAN NOT NULL DEFAULT FALSE,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);

-- ========= المتداولون والاشتراكات والمالية (عقد منظومة AYZR القائم) =========
CREATE TABLE IF NOT EXISTS users_profiles (
  id             VARCHAR(24) PRIMARY KEY REFERENCES accounts(id),
  name           VARCHAR(60) NOT NULL,
  email          VARCHAR(190),
  public_id      VARCHAR(16) UNIQUE NOT NULL,       -- AYZ-xxxxx
  tier           VARCHAR(8) NOT NULL DEFAULT 'free' CHECK (tier IN ('free','pro','vip')),
  state          VARCHAR(16) NOT NULL DEFAULT 'active',
  expiry         TIMESTAMPTZ,
  registered_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_activity  TIMESTAMPTZ,
  language       VARCHAR(2) DEFAULT 'ar',
  notifications_enabled BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS plans (
  id          VARCHAR(12) PRIMARY KEY,               -- free/pro/vip — ثلاثة فقط، لا Plus
  name_ar     VARCHAR(40) NOT NULL,
  price       NUMERIC(14,8) NOT NULL,
  currency    VARCHAR(8) NOT NULL,
  duration_months INT,
  visible     BOOLEAN DEFAULT TRUE,
  features_ar JSONB,
  history     JSONB DEFAULT '[]'                     -- سجل تعديلات السعر قبل/بعد
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id             VARCHAR(16) PRIMARY KEY,           -- sub-xxx
  user_id        VARCHAR(24) NOT NULL REFERENCES users_profiles(id),
  plan           VARCHAR(8) NOT NULL CHECK (plan IN ('pro','vip')),
  state          VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (state IN ('active','suspended','expired','cancelled')),
  start          TIMESTAMPTZ NOT NULL,
  expiry         TIMESTAMPTZ NOT NULL,
  activation_type VARCHAR(8) NOT NULL CHECK (activation_type IN ('paid','manual','comp')),
  activated_by   VARCHAR(60),
  payment_tx_id  VARCHAR(16),
  auto_renew     BOOLEAN DEFAULT TRUE,
  reason         TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_subs_user  ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subs_state ON subscriptions(state);
CREATE INDEX IF NOT EXISTS idx_subs_expiry ON subscriptions(expiry) WHERE state = 'active';

CREATE TABLE IF NOT EXISTS transactions (
  id              VARCHAR(16) PRIMARY KEY,          -- tx-xxxx
  user_id         VARCHAR(24) NOT NULL REFERENCES users_profiles(id),
  type            VARCHAR(8) NOT NULL CHECK (type IN ('payment','recharge')),
  currency        VARCHAR(8) NOT NULL CHECK (currency IN ('USDT','BTC','ETH')),
  amount          NUMERIC(20,8) NOT NULL,
  network         VARCHAR(8) NOT NULL,              -- TRC20/BEP20/ERC20/BTC
  wallet_address  VARCHAR(80),
  txid            VARCHAR(120),
  status          VARCHAR(12) NOT NULL CHECK (status IN ('completed','pending','failed')),
  verification    VARCHAR(12) DEFAULT 'unverified',
  provider        VARCHAR(24) DEFAULT 'crypto',
  subscription_id VARCHAR(16),
  correlation_id  VARCHAR(24),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at    TIMESTAMPTZ,
  timeline        JSONB DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS idx_tx_user    ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_tx_status  ON transactions(status) WHERE status = 'pending';

-- ========= التوصيات (دورة الحياة الكاملة) =========
CREATE TABLE IF NOT EXISTS recommendations (
  id           VARCHAR(16) PRIMARY KEY,             -- rec-xxxx
  symbol       VARCHAR(20) NOT NULL DEFAULT 'XAU/USD',
  direction    VARCHAR(4) NOT NULL CHECK (direction IN ('BUY','SELL')),
  status       VARCHAR(12) NOT NULL DEFAULT 'active'
               CHECK (status IN ('active','tp1','tp2','tp3','sl','closed','be_secured','be_hit')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ,
  watermark    VARCHAR(8) NOT NULL,
  entry NUMERIC(14,4), tp1 NUMERIC(14,4), tp2 NUMERIC(14,4), tp3 NUMERIC(14,4), sl NUMERIC(14,4),
  secured_at   NUMERIC(14,4),
  result_pips  NUMERIC(12,2),
  audience     VARCHAR(8) NOT NULL DEFAULT 'all' CHECK (audience IN ('all','pro','vip')),
  analyst_id   VARCHAR(24) NOT NULL REFERENCES accounts(id),
  analyst_name VARCHAR(60),
  note         TEXT,
  likes INTEGER DEFAULT 0, registrations INTEGER DEFAULT 0,
  timeline     JSONB DEFAULT '[]'                   -- أحداث السلم الزمني (created/tp1/tp2/tp3/be_secured/be_hit/sl/closed)
);
CREATE INDEX IF NOT EXISTS idx_recs_audience ON recommendations(audience);
CREATE INDEX IF NOT EXISTS idx_recs_created  ON recommendations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recs_analyst  ON recommendations(analyst_id);

-- ========= الدعم والمحادثات =========
CREATE TABLE IF NOT EXISTS tickets (
  id           VARCHAR(16) PRIMARY KEY,             -- tk-xxxx
  user_id      VARCHAR(24) NOT NULL REFERENCES users_profiles(id),
  subject      VARCHAR(140) NOT NULL,
  status       VARCHAR(16) NOT NULL DEFAULT 'open'
               CHECK (status IN ('new','open','waiting_staff','waiting_user','closed')),
  priority     VARCHAR(8) DEFAULT 'normal' CHECK (priority IN ('low','normal','high')),
  assignee_id  VARCHAR(24) REFERENCES accounts(id),
  assignee_name VARCHAR(60),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tickets_user   ON tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id          VARCHAR(32) PRIMARY KEY,
  ticket_id   VARCHAR(16) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author      VARCHAR(8) NOT NULL CHECK (author IN ('user','staff','note')),  -- note = ملاحظة داخلية لا تُسلَّم للمستخدم
  author_name VARCHAR(60),
  body        TEXT NOT NULL,
  image_url   TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tkmsg_ticket ON ticket_messages(ticket_id);

CREATE TABLE IF NOT EXISTS vip_conversations (
  id         VARCHAR(16) PRIMARY KEY,
  user_id    VARCHAR(24) NOT NULL REFERENCES users_profiles(id),
  analyst_id VARCHAR(24) NOT NULL REFERENCES accounts(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS vip_messages (
  id             VARCHAR(32) PRIMARY KEY,
  conversation_id VARCHAR(16) NOT NULL REFERENCES vip_conversations(id) ON DELETE CASCADE,
  author_id      VARCHAR(24) NOT NULL,
  author_role    VARCHAR(8) NOT NULL,
  author_name    VARCHAR(60),
  body           TEXT NOT NULL,
  image_url      TEXT,
  read_by_analyst BOOLEAN DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_vipmsg_conv ON vip_messages(conversation_id);

-- ========= محرك الإشعارات (Outbox + التسليم الصادق) =========
CREATE TABLE IF NOT EXISTS notification_events (     -- Transactional Outbox
  id             VARCHAR(24) PRIMARY KEY,
  idempotency_key VARCHAR(80) UNIQUE NOT NULL,       -- منع تكرار الحدث نفسه
  type           VARCHAR(40) NOT NULL,
  targeting      JSONB NOT NULL,
  title_ar       VARCHAR(150),
  body_ar        VARCHAR(400),
  payload        JSONB,
  deep_link      TEXT,
  priority       VARCHAR(8) DEFAULT 'normal',
  state          VARCHAR(12) NOT NULL DEFAULT 'created'
                 CHECK (state IN ('created','queued','processing','retry_wait','done','failed')),
  attempts       INT DEFAULT 0,
  next_attempt_at TIMESTAMPTZ,
  correlation_id VARCHAR(24),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at   TIMESTAMPTZ,
  error          TEXT
);
CREATE INDEX IF NOT EXISTS idx_nev_state ON notification_events(state, next_attempt_at);

CREATE TABLE IF NOT EXISTS notifications (           -- صندوق المستخدم + سجل التسليم
  id            VARCHAR(24) PRIMARY KEY,
  user_id       VARCHAR(24) NOT NULL REFERENCES users_profiles(id),
  type          VARCHAR(40) NOT NULL,
  title_ar      VARCHAR(150),
  body_ar       VARCHAR(400),
  payload       JSONB,
  deep_link     TEXT,
  priority      VARCHAR(8) DEFAULT 'normal',
  dedup_key     VARCHAR(120) UNIQUE NOT NULL,        -- Idempotency: (حدث + مستخدم)
  notif_event_id VARCHAR(24),
  read_at       TIMESTAMPTZ,
  delivery_status VARCHAR(16) NOT NULL DEFAULT 'queued'
                CHECK (delivery_status IN ('queued','retry_wait','submitted','delivered','opened','failed_final','in_app')),
  provider      VARCHAR(16),
  sent_at       TIMESTAMPTZ,
  delivered_at  TIMESTAMPTZ,                         -- فقط عند تأكيد موثوق
  opened_at     TIMESTAMPTZ,                         -- عند حدث فتح من التطبيق
  retry_count   INT DEFAULT 0,
  failure_reason TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notif_user  ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notif_unread ON notifications(user_id) WHERE read_at IS NULL;

-- ========= الإعلانات والبانرات =========
CREATE TABLE IF NOT EXISTS banners (
  id          VARCHAR(16) PRIMARY KEY,
  name        VARCHAR(60) NOT NULL,
  title       VARCHAR(120),
  subtitle    VARCHAR(200),
  image_url   TEXT,
  cta_label   VARCHAR(40),
  cta_route   TEXT NOT NULL,
  cta_kind    VARCHAR(16) NOT NULL CHECK (cta_kind IN ('internal_route','website_url','deep_link','custom_https')),
  type        VARCHAR(32) DEFAULT 'image_title_subtitle_button',
  status      VARCHAR(12) NOT NULL DEFAULT 'draft' CHECK (status IN ('active','draft','archived','hidden')),
  "order"     INT DEFAULT 0,
  schedule    JSONB,                                -- {start, end}
  targeting   JSONB,                                -- {audience, platform, language}
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by  VARCHAR(60),
  updated_at  TIMESTAMPTZ,
  updated_by  VARCHAR(60)
);
CREATE INDEX IF NOT EXISTS idx_banners_active ON banners(status) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS ad_events (
  id        VARCHAR(24) PRIMARY KEY,
  banner_id VARCHAR(16) NOT NULL REFERENCES banners(id),
  user_id   VARCHAR(24),
  kind      VARCHAR(12) NOT NULL CHECK (kind IN ('impression','click')),
  platform  VARCHAR(8),
  at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_adev_banner ON ad_events(banner_id, kind);
CREATE INDEX IF NOT EXISTS idx_adev_at     ON ad_events(at);

-- ========= إخلاء المسؤولية =========
CREATE TABLE IF NOT EXISTS disclaimer_versions (
  version    VARCHAR(12) PRIMARY KEY,
  active     BOOLEAN NOT NULL DEFAULT FALSE,
  text_ar    TEXT NOT NULL,
  text_en    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by VARCHAR(60)
);
CREATE TABLE IF NOT EXISTS disclaimer_consents (
  id          BIGSERIAL PRIMARY KEY,
  account_id  VARCHAR(24) NOT NULL REFERENCES accounts(id),
  version     VARCHAR(12) NOT NULL REFERENCES disclaimer_versions(version),
  locale      VARCHAR(5),
  app_version VARCHAR(20),
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (account_id, version)                      -- موافقة واحدة لكل إصدار
);
CREATE INDEX IF NOT EXISTS idx_consents_version ON disclaimer_consents(version);

-- ========= قنوات الدعم والإعدادات والتدقيق =========
CREATE TABLE IF NOT EXISTS support_channels_config (
  id INT PRIMARY KEY DEFAULT 1,
  telegram_enabled BOOLEAN DEFAULT FALSE,
  telegram_username VARCHAR(40),
  whatsapp_enabled BOOLEAN DEFAULT FALSE,
  whatsapp_phone_e164 VARCHAR(16),
  channel_order JSONB DEFAULT '[\"telegram\",\"whatsapp\"]',
  helper_text_ar VARCHAR(300),
  updated_at TIMESTAMPTZ,
  updated_by VARCHAR(60)
);

CREATE TABLE IF NOT EXISTS settings (
  key          VARCHAR(60) PRIMARY KEY,
  value        JSONB NOT NULL,
  description_ar VARCHAR(200),
  category     VARCHAR(24),
  updated_at   TIMESTAMPTZ,
  updated_by   VARCHAR(60),
  history      JSONB DEFAULT '[]'                   -- القيم السابقة قبل/بعد
);

CREATE TABLE IF NOT EXISTS audit_log (              -- Append-Only: لا UPDATE ولا DELETE (قاعدة مفعّلة أدناه)
  seq BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_type VARCHAR(12), actor_id VARCHAR(24), actor_name VARCHAR(60),
  action VARCHAR(60) NOT NULL,
  target_type VARCHAR(24), target_id VARCHAR(24), target_name VARCHAR(80),
  reason TEXT, before JSONB, after JSONB,
  result VARCHAR(20), ip VARCHAR(64), ua VARCHAR(180),
  app VARCHAR(10), correlation_id VARCHAR(24),
  prev_hash CHAR(64), hash CHAR(64)
);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_target ON audit_log(target_id);

CREATE TABLE IF NOT EXISTS financial_ledger (       -- Append-Only بسلسلة hash
  seq BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  type VARCHAR(24) NOT NULL,                        -- payment_confirmed/recharge_confirmed/adjustment/reversal
  direction VARCHAR(4) NOT NULL CHECK (direction IN ('in','out')),
  currency VARCHAR(8) NOT NULL,                     -- العملات منفصلة أبداً — لا تجميع
  amount NUMERIC(20,8) NOT NULL,
  ref_transaction_id VARCHAR(16),
  subscription_id VARCHAR(16),
  actor_name VARCHAR(60),
  reason TEXT,
  app VARCHAR(10),
  prev_hash CHAR(64), hash CHAR(64)
);
CREATE INDEX IF NOT EXISTS idx_ledger_currency ON financial_ledger(currency);

-- قاعدة الحماية: السجلات المالية والتدقيق Append-Only على مستوى قاعدة البيانات
CREATE OR REPLACE FUNCTION forbid_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'append-only table — التعديل والحذف ممنوع'; END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_audit_immutable ON audit_log;
CREATE TRIGGER trg_audit_immutable BEFORE UPDATE OR DELETE ON audit_log FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
DROP TRIGGER IF EXISTS trg_ledger_immutable ON financial_ledger;
CREATE TRIGGER trg_ledger_immutable BEFORE UPDATE OR DELETE ON financial_ledger FOR EACH ROW EXECUTE FUNCTION forbid_mutation();

-- ========= MCP والتطبيقات والمحتوى (مجموعات JSONB كما في العقد) =========
CREATE TABLE IF NOT EXISTS mcp_tokens (id VARCHAR(24) PRIMARY KEY, name VARCHAR(80), prefix VARCHAR(16), hash CHAR(64), scope VARCHAR(8), status VARCHAR(12), created_at TIMESTAMPTZ, expires_at TIMESTAMPTZ, daily_limit INT, monthly_limit INT, usage_today INT DEFAULT 0, usage_month INT DEFAULT 0, created_by VARCHAR(60));
CREATE TABLE IF NOT EXISTS mcp_clients (id VARCHAR(16) PRIMARY KEY, name VARCHAR(80), owner_id VARCHAR(24), status VARCHAR(12), scope VARCHAR(8), capabilities JSONB, connected_at TIMESTAMPTZ, last_seen TIMESTAMPTZ);
CREATE TABLE IF NOT EXISTS feature_flags (id VARCHAR(16) PRIMARY KEY, key VARCHAR(60) UNIQUE, title_ar VARCHAR(120), enabled BOOLEAN, rollout VARCHAR(16), updated_at TIMESTAMPTZ, updated_by VARCHAR(60));
CREATE TABLE IF NOT EXISTS app_products (id VARCHAR(20) PRIMARY KEY, name_ar VARCHAR(60), latest_version VARCHAR(20), released_at TIMESTAMPTZ, publish_status VARCHAR(12), min_supported_version VARCHAR(20), service_status VARCHAR(16));
