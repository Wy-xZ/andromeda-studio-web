// Supabase Edge Function: unlink-device
// Enforces anti-abuse quota (max 3 unlinks per 30 days via `andromeda_audit_logs`)
// before deleting the machine seat from `andromeda_license_seats`.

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
      return jsonResponse({ ok: false, status: 'error', message: 'Unauthorized' }, 401);
    }

    const body = await req.json();
    const pluginId = String(body?.plugin_id ?? 'proton').trim().toLowerCase();
    const machineId = String(body?.machine_id ?? '').trim();
    if (!machineId) {
      return jsonResponse({ ok: false, status: 'error', message: 'Missing machine_id' }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const { count } = await admin
      .from('andromeda_audit_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('plugin_id', pluginId)
      .eq('action', 'device_unlinked')
      .gte('created_at', since);

    if ((count ?? 0) >= 3) {
      return jsonResponse(
        {
          ok: false,
          status: 'rate_limited',
          message:
            'You reached the 3 unlinks / 30 days anti-abuse limit. Open a private ticket in Discord for immediate assistance.',
        },
        429,
      );
    }

    const { data: cfg } = await admin
      .from('andromeda_user_configs')
      .select('shared_profile')
      .eq('user_id', user.id)
      .maybeSingle();

    const licenseKey = (
      cfg?.shared_profile as Record<string, Record<string, { key?: string }>> | null
    )?.licenses?.[pluginId]?.key;

    if (!licenseKey) {
      return jsonResponse(
        { ok: false, status: 'error', message: 'No linked license found.' },
        403,
      );
    }

    await admin
      .from('andromeda_license_seats')
      .delete()
      .eq('plugin_id', pluginId)
      .eq('license_key', licenseKey.trim().toUpperCase())
      .eq('machine_id', machineId);

    await admin.from('andromeda_audit_logs').insert({
      user_id: user.id,
      plugin_id: pluginId,
      action: 'device_unlinked',
      metadata: { machine_id: machineId },
    });

    return jsonResponse({ ok: true, status: 'success' });
  } catch (err) {
    return jsonResponse({ ok: false, status: 'error', message: String(err) }, 500);
  }
});
