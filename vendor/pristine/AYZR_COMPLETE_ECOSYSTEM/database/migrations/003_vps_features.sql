-- 003_vps_features.sql — أمر التنفيذ الشامل: ضيوف/بنرات/CMS/AI (إضافية آمنة، Rollback في التعليق)
CREATE TABLE IF NOT EXISTS guest_sessions (
  id TEXT PRIMARY KEY,
  guest_account_id TEXT NOT NULL,
  linked_account_id TEXT,
  language VARCHAR(2) NOT NULL DEFAULT 'ar',
  device_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  linked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_guest_sessions_linked ON guest_sessions(linked_account_id) WHERE linked_account_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS banner_campaigns (
  id TEXT PRIMARY KEY,
  name VARCHAR(60) NOT NULL,
  title_ar TEXT, title_en TEXT, title_tr TEXT,
  subtitle_ar TEXT, subtitle_en TEXT, subtitle_tr TEXT,
  cta_label_ar TEXT, cta_label_en TEXT, cta_label_tr TEXT,
  image_url TEXT,
  cta_route TEXT, cta_kind VARCHAR(20) NOT NULL DEFAULT 'internal_route',
  positions TEXT[] DEFAULT '{}',
  priority INT NOT NULL DEFAULT 0,
  schedule_start TIMESTAMPTZ, schedule_end TIMESTAMPTZ,
  targeting JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(12) NOT NULL DEFAULT 'draft',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_banner_status ON banner_campaigns(status);

CREATE TABLE IF NOT EXISTS banner_events (
  id BIGSERIAL PRIMARY KEY,
  banner_id TEXT NOT NULL,
  kind VARCHAR(12) NOT NULL, -- impression | click
  user_id TEXT, is_guest BOOLEAN NOT NULL DEFAULT false,
  platform VARCHAR(16), lang VARCHAR(2),
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_banner_events_banner ON banner_events(banner_id, kind);

CREATE TABLE IF NOT EXISTS website_cms (
  key TEXT NOT NULL,               -- 'article' | 'news' | 'faq' | 'hero' | 'links' | 'seo'
  id TEXT,
  status VARCHAR(10) NOT NULL DEFAULT 'draft',
  content JSONB NOT NULL DEFAULT '{}'::jsonb,  -- {ar,en,tr,...}
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (key, id)
);
CREATE INDEX IF NOT EXISTS idx_cms_status ON website_cms(key, status);

CREATE TABLE IF NOT EXISTS ai_analyses (
  id TEXT PRIMARY KEY,
  analyst_id TEXT NOT NULL,
  depth VARCHAR(8) NOT NULL DEFAULT 'medium',
  timeframes TEXT[] DEFAULT '{daily}',
  audiences TEXT[] DEFAULT '{all}',
  status VARCHAR(12) NOT NULL DEFAULT 'requested',
  result JSONB, provider VARCHAR(24), error TEXT,
  data_snapshot JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_ai_status ON ai_analyses(status);

CREATE TABLE IF NOT EXISTS gold_data_sync (
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ok BOOLEAN, quality VARCHAR(12), spot NUMERIC(12,4),
  errors JSONB
);
CREATE INDEX IF NOT EXISTS idx_gold_sync_at ON gold_data_sync(at DESC);

-- Rollback:
-- DROP TABLE IF EXISTS guest_sessions, banner_campaigns, banner_events, website_cms, ai_analyses, gold_data_sync CASCADE;
