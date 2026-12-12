-- AYZR PostgreSQL 16 Complete Production Schema (24/7 VPS Ready)
-- Mirrors the approved 04_Database_And_VPS_Infrastructure/01_schema.sql
-- + economic_events table (High-Impact News Pulse feature).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE user_role AS ENUM ('SUPER_ADMIN', 'ANALYST', 'SUPPORT_AGENT', 'USER');
CREATE TYPE subscription_tier AS ENUM ('FREE', 'PRO', 'VIP_GOLD');
CREATE TYPE signal_direction AS ENUM ('BUY', 'SELL');
CREATE TYPE signal_status AS ENUM (
    'ACTIVE', 'TP1_HIT', 'TP2_HIT', 'TP3_HIT',
    'BREAK_EVEN_SECURED', 'BE_HIT', 'SL_HIT', 'CLOSED_MANUAL'
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(180) UNIQUE NOT NULL,
    password_hash TEXT,
    google_id VARCHAR(180) UNIQUE,
    role user_role NOT NULL DEFAULT 'USER',
    tier subscription_tier NOT NULL DEFAULT 'FREE',
    tier_expires_at TIMESTAMPTZ,
    preferred_lang VARCHAR(5) NOT NULL DEFAULT 'ar',
    theme_mode VARCHAR(10) NOT NULL DEFAULT 'dark',
    fcm_token TEXT,
    is_banned BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notification_preferences (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    notify_new_signals BOOLEAN NOT NULL DEFAULT TRUE,
    notify_tp_hits BOOLEAN NOT NULL DEFAULT TRUE,
    notify_break_even BOOLEAN NOT NULL DEFAULT TRUE,
    notify_daily_reports BOOLEAN NOT NULL DEFAULT TRUE,
    notify_analyst_broadcasts BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE signals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analyst_id UUID NOT NULL REFERENCES users(id),
    symbol VARCHAR(20) NOT NULL DEFAULT 'XAUUSD',
    direction signal_direction NOT NULL,
    entry_price NUMERIC(12, 2) NOT NULL,
    tp1_price NUMERIC(12, 2) NOT NULL,
    tp2_price NUMERIC(12, 2),
    tp3_price NUMERIC(12, 2),
    sl_price NUMERIC(12, 2) NOT NULL,
    break_even_price NUMERIC(12, 2),
    status signal_status NOT NULL DEFAULT 'ACTIVE',
    pips_result INTEGER NOT NULL DEFAULT 0,
    min_tier subscription_tier NOT NULL DEFAULT 'VIP_GOLD',
    likes_boost_offset INTEGER NOT NULL DEFAULT 0,
    registrations_boost_offset INTEGER NOT NULL DEFAULT 0,
    analyst_note_ar TEXT,
    analyst_note_en TEXT,
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Real user likes on signal card
CREATE TABLE signal_likes (
    signal_id UUID NOT NULL REFERENCES signals(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (signal_id, user_id)
);

-- Real user trade registrations ("سجلت التوصية") + Personal Trader Ledger
CREATE TABLE signal_registrations (
    signal_id UUID NOT NULL REFERENCES signals(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    custom_lot_size NUMERIC(8, 2),
    realized_pips INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (signal_id, user_id)
);

-- Live Analyst Timeline Updates per Signal
CREATE TABLE signal_updates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    signal_id UUID NOT NULL REFERENCES signals(id) ON DELETE CASCADE,
    analyst_id UUID NOT NULL REFERENCES users(id),
    event_type VARCHAR(40) NOT NULL,
    message_ar TEXT NOT NULL,
    message_en TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Analyst Broadcast Messages Channel
CREATE TABLE analyst_broadcasts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analyst_id UUID NOT NULL REFERENCES users(id),
    title_ar VARCHAR(200) NOT NULL,
    title_en VARCHAR(200) NOT NULL,
    body_ar TEXT NOT NULL,
    body_en TEXT NOT NULL,
    category VARCHAR(20) NOT NULL DEFAULT 'announcement',
    fire_boost_offset INTEGER NOT NULL DEFAULT 0,
    like_boost_offset INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Real user emoji reactions (🔥 / 👍) on broadcast posts
CREATE TABLE broadcast_reactions (
    broadcast_id UUID NOT NULL REFERENCES analyst_broadcasts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reaction VARCHAR(10) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (broadcast_id, user_id)
);

-- Promotional Banners CMS
CREATE TABLE promo_banners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title_ar VARCHAR(180) NOT NULL,
    title_en VARCHAR(180) NOT NULL,
    subtitle_ar VARCHAR(255),
    subtitle_en VARCHAR(255),
    cta_text_ar VARCHAR(60),
    cta_text_en VARCHAR(60),
    action_url TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Daily Market Reports
CREATE TABLE daily_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_date DATE UNIQUE NOT NULL,
    summary_ar TEXT NOT NULL,
    summary_en TEXT NOT NULL,
    support_levels VARCHAR(120),
    resistance_levels VARCHAR(120),
    outlook_ar TEXT,
    outlook_en TEXT,
    pdf_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tier-Prioritized Support Tickets
CREATE TABLE support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    priority_weight INTEGER NOT NULL DEFAULT 1, -- 3 = VIP_GOLD, 2 = PRO, 1 = FREE
    subject VARCHAR(200) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE support_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id),
    message_text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- High-impact economic events (News Pulse countdowns: CPI / NFP / FOMC)
CREATE TABLE economic_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title_ar VARCHAR(200) NOT NULL,
    title_en VARCHAR(200) NOT NULL,
    currency VARCHAR(8) NOT NULL DEFAULT 'USD',
    impact VARCHAR(20) NOT NULL DEFAULT 'HIGH',
    event_time TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_signals_published_at ON signals(published_at DESC);
CREATE INDEX idx_tickets_priority ON support_tickets(status, priority_weight DESC, last_message_at DESC);
CREATE INDEX idx_economic_events_time ON economic_events(event_time);
