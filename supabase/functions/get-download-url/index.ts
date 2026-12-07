// Supabase Edge Function: get-download-url
// Verifies active license and issues a 90-second Signed URL from private bucket `releases-zxp`
// (or falls back to `andromeda_plugin_releases.download_url`).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authErr,
    } = await userClient.auth.getUser();
    if (authErr || !user) {
      return jsonResponse({ ok: false, message: 'Unauthorized' }, 401);
    }

    const body = await req.json();
    const pluginId = String(body?.plugin_id ?? 'proton').trim().toLowerCase();
    const admin = createClient(supabaseUrl, serviceKey);

    const { data: cfg } = await admin
      .from('andromeda_user_configs')
      .select('shared_profile')
      .eq('user_id', user.id)
      .maybeSingle();

    const lic = (cfg?.shared_profile as Record<string, Record<string, { key?: string }>> | null)
      ?.licenses?.[pluginId];
    if (!lic?.key) {
      return jsonResponse({ ok: false, message: 'No active license linked for this plugin.' }, 403);
    }

    const { data: rel } = await admin
      .from('andromeda_plugin_releases')
      .select('*')
      .eq('plugin_id', pluginId)
      .maybeSingle();

    let finalUrl = rel?.download_url || 'https://gumroad.com/library';

    if (rel?.storage_path) {
      const { data: signed } = await admin.storage
        .from('releases-zxp')
        .createSignedUrl(rel.storage_path, 90);
      if (signed?.signedUrl) {
        finalUrl = signed.signedUrl;
      }
    }

    await admin.from('andromeda_audit_logs').insert({
      user_id: user.id,
      plugin_id: pluginId,
      action: 'download_signed',
      metadata: { version: rel?.latest_version ?? '1.0' },
    });

    return jsonResponse({ ok: true, url: finalUrl, version: rel?.latest_version ?? '1.0' });
  } catch (err) {
    return jsonResponse({ ok: false, message: String(err) }, 500);
  }
});
