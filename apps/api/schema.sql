-- Inkpipe Production PostgreSQL Schema (v3.0)
-- Zero user PDF files are ever stored in this database.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS teams (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(120) NOT NULL,
  owner_id    UUID NOT NULL,
  max_seats   INT NOT NULL DEFAULT 5 CHECK (max_seats >= 1 AND max_seats <= 50),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_teams_owner_id ON teams(owner_id);

CREATE TABLE IF NOT EXISTS users (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email               VARCHAR(255) UNIQUE NOT NULL,
  email_verified      BOOLEAN NOT NULL DEFAULT FALSE,
  full_name           VARCHAR(120) NOT NULL DEFAULT '',
  password_hash       VARCHAR(255) NOT NULL,
  plan                VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'team')),
  team_id             UUID REFERENCES teams(id) ON DELETE SET NULL,
  team_role           VARCHAR(20) CHECK (team_role IS NULL OR team_role IN ('owner', 'member')),
  billing_provider    VARCHAR(30),
  billing_customer_id VARCHAR(120),
  plan_expires_at     TIMESTAMPTZ,
  daily_runs_count    INT NOT NULL DEFAULT 0,
  daily_runs_date     DATE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_users_plan ON users(plan);
CREATE INDEX IF NOT EXISTS ix_users_team_id ON users(team_id);

CREATE TABLE IF NOT EXISTS auth_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose    VARCHAR(30) NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
  token_hash VARCHAR(128) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_auth_tokens_lookup ON auth_tokens(user_id, purpose);

CREATE TABLE IF NOT EXISTS team_invites (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id       UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  email         VARCHAR(255) NOT NULL,
  invited_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
  status        VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at   TIMESTAMPTZ,
  UNIQUE (team_id, email)
);
CREATE INDEX IF NOT EXISTS ix_team_invites_email ON team_invites(email);

CREATE TABLE IF NOT EXISTS recipes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id        UUID REFERENCES users(id) ON DELETE SET NULL,
  team_id         UUID REFERENCES teams(id) ON DELETE SET NULL,
  slug            VARCHAR(140) UNIQUE NOT NULL,
  title           VARCHAR(160) NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  category        VARCHAR(40) NOT NULL DEFAULT 'Personal',
  schema_version  INT NOT NULL DEFAULT 1,
  nodes_json      JSONB NOT NULL,
  is_public       BOOLEAN NOT NULL DEFAULT FALSE,
  is_team_shared  BOOLEAN NOT NULL DEFAULT FALSE,
  fork_count      INT NOT NULL DEFAULT 0,
  run_count       INT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_recipes_public_gallery ON recipes(is_public, category, fork_count DESC);
CREATE INDEX IF NOT EXISTS ix_recipes_team_shared ON recipes(team_id, is_team_shared);

CREATE TABLE IF NOT EXISTS brand_assets (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  team_id     UUID REFERENCES teams(id) ON DELETE SET NULL,
  label       VARCHAR(120) NOT NULL,
  asset_type  VARCHAR(16) NOT NULL CHECK (asset_type IN ('png', 'svg', 'jpg', 'font')),
  storage_key VARCHAR(255) NOT NULL,
  size_bytes  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS billing_events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID REFERENCES users(id) ON DELETE SET NULL,
  provider     VARCHAR(30) NOT NULL CHECK (provider IN ('lemonsqueezy', 'paypal', 'paymob', 'dev')),
  event_id     VARCHAR(160) UNIQUE NOT NULL,
  event_type   VARCHAR(80) NOT NULL,
  user_email   VARCHAR(255),
  payload_json JSONB NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  action       VARCHAR(80) NOT NULL,
  target_type  VARCHAR(40),
  target_id    VARCHAR(64),
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_audit_logs_actor_time ON audit_logs(actor_id, created_at DESC);
