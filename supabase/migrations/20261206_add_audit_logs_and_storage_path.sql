-- Additive, non-destructive migration for Andromeda Studio Web Platform
-- Preserves all existing `andromeda_*` tables used by Proton v1.0 & andromeda-bot

CREATE TABLE IF NOT EXISTS public.andromeda_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  plugin_id text NOT NULL DEFAULT 'proton',
  action text NOT NULL, -- 'license_claimed', 'device_unlinked', 'download_signed'
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.andromeda_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_action_created
  ON public.andromeda_audit_logs (user_id, action, created_at DESC);

ALTER TABLE public.andromeda_plugin_releases
  ADD COLUMN IF NOT EXISTS storage_path text,
  ADD COLUMN IF NOT EXISTS sha256_checksum text;
