// Supabase Edge Function: verify-and-claim-license
// Validates Gumroad License Key server-side, updates `andromeda_user_configs`,
// links seats via `link_discord_to_seats` and enqueues `sync_roles` for `andromeda-bot`.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const gumroadProductId = Deno.env.get('GUMROAD_PRODUCT_ID') ?? 'piOl2xOM9PWd9pmd26DVHw==';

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
    const licenseKey = String(body?.license_key ?? '').trim().toUpperCase();
    const pluginId = String(body?.plugin_id ?? 'proton').trim().toLowerCase();

    if (licenseKey.length < 8) {
      return jsonResponse({
        ok: false,
        status: 'invalid_key',
        message: 'License key is too short.',
      });
    }

    // 1. Verify against Gumroad API v2 (server-side)
    const params = new URLSearchParams({
      product_id: gumroadProductId,
      license_key: licenseKey,
      increment_uses_count: 'false',
    });

    const gRes = await fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    const gData = await gRes.json();

    if (!gData?.success) {
      return jsonResponse({
        ok: false,
        status: 'invalid_key',
        message: gData?.message || 'License key not found for Proton.',
      });
    }

    const purchase = gData.purchase ?? {};
    if (purchase.refunded || purchase.chargebacked || purchase.disputed) {
      return jsonResponse({
        ok: false,
        status: 'refunded',
        message: 'This license has been refunded or disputed.',
      });
    }

    const variantStr = String(
      purchase.variants || purchase.variant_name || purchase.product_name || '',
    ).toLowerCase();
    const isStudio = /5|studio|team|agency/.test(variantStr);
    const maxDevices = isStudio ? 5 : 2;
    const tierName = isStudio ? 'Studio (5 Devices)' : 'Personal (2 Devices)';

    const admin = createClient(supabaseUrl, serviceKey);
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const discordId = String(meta.provider_id ?? meta.sub ?? '');
    const discordHandle = String(meta.name ?? meta.preferred_username ?? meta.full_name ?? '');
    const avatarUrl = String(meta.avatar_url ?? meta.picture ?? '');

    // 2. Store in `andromeda_user_configs.shared_profile.licenses[pluginId]`
    const { data: existingRow } = await admin
      .from('andromeda_user_configs')
      .select('shared_profile')
      .eq('user_id', user.id)
      .maybeSingle();

    const prevShared = (existingRow?.shared_profile ?? {}) as Record<string, unknown>;
    const prevLicenses = ((prevShared.licenses as Record<string, unknown>) ?? {});
    const nextShared = {
      ...prevShared,
      licenses: {
        ...prevLicenses,
        [pluginId]: {
          key: licenseKey,
          tier: tierName,
          maxDevices,
          verifiedAt: new Date().toISOString(),
          productName: purchase.product_name || 'Proton',
        },
      },
    };

    await admin.from('andromeda_user_configs').upsert(
      {
        user_id: user.id,
        discord_id: discordId,
        discord_username: discordHandle,
        discord_avatar: avatarUrl,
        shared_profile: nextShared,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );

    // 3. Link existing seats (or create discord-verified placeholder matching andromeda-bot /activar)
    //    so `syncMemberRoles` immediately grants the Pro role even before opening AE.
    if (discordId) {
      const { data: linkedCount } = await admin.rpc('link_discord_to_seats', {
        p_discord_id: discordId,
        p_license_key: licenseKey,
        p_machine_id: null,
      });

      if (!linkedCount || Number(linkedCount) === 0) {
        await admin.from('andromeda_license_seats').upsert(
          {
            plugin_id: pluginId,
            license_key: licenseKey,
            machine_id: `discord-verified-${discordId}`,
            device_name: 'Web Portal Verified',
            tier_name: tierName,
            max_devices: maxDevices,
            discord_id: discordId,
            buyer_email: String(purchase.email ?? ''),
            last_seen_at: new Date().toISOString(),
          },
          { onConflict: 'plugin_id,license_key,machine_id' },
        );
      }

      await admin.from('andromeda_bot_actions').insert({
        user_id: user.id,
        discord_id: discordId,
        discord_username: discordHandle,
        action_type: 'sync_roles',
        payload: { plugin_id: pluginId, tier_name: tierName },
        status: 'pending',
      });
    }

    // 4. Audit log (if table exists)
    await admin.from('andromeda_audit_logs').insert({
      user_id: user.id,
      plugin_id: pluginId,
      action: 'license_claimed',
      metadata: { tier: tierName, max_devices: maxDevices, last4: licenseKey.slice(-4) },
    });

    return jsonResponse({
      ok: true,
      status: 'success',
      tier: tierName,
      maxDevices,
      message: `Verified ${tierName}. Your Discord role sync has been queued.`,
    });
  } catch (err) {
    return jsonResponse({ ok: false, status: 'error', message: String(err) }, 500);
  }
});
