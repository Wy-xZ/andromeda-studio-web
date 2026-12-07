import { supabase } from './supabase';
import { env } from './env';
import type {
  BugReport,
  CloudPresetItem,
  CommunityPreset,
  LicenseSeat,
  PluginRelease,
  UserConfigRow,
} from '@/types/database.types';

export async function fetchPluginReleases(): Promise<PluginRelease[]> {
  const { data, error } = await supabase
    .from('andromeda_plugin_releases')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as PluginRelease[];
}

export async function fetchPluginRelease(pluginId: string): Promise<PluginRelease | null> {
  const { data, error } = await supabase
    .from('andromeda_plugin_releases')
    .select('*')
    .eq('plugin_id', pluginId)
    .maybeSingle();

  if (error) throw error;
  return (data as PluginRelease | null) ?? null;
}

export async function fetchUserConfig(userId: string): Promise<UserConfigRow | null> {
  const { data, error } = await supabase
    .from('andromeda_user_configs')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return (data as UserConfigRow | null) ?? null;
}

export async function fetchMyLicenseSeats(pluginId = 'proton'): Promise<LicenseSeat[]> {
  const { data, error } = await supabase.rpc('get_my_andromeda_license_seats', {
    p_plugin_id: pluginId,
  });

  if (error) throw error;
  return (data ?? []) as LicenseSeat[];
}

export async function unlinkDevice(
  pluginId: string,
  machineId: string,
): Promise<{ ok: boolean; message?: string }> {
  const { data, error } = await supabase.rpc('release_my_andromeda_license_seat', {
    p_plugin_id: pluginId,
    p_machine_id: machineId,
  });

  if (error) {
    return { ok: false, message: error.message };
  }
  return { ok: Boolean(data) };
}

export async function requestDownloadUrl(pluginId = 'proton'): Promise<string> {
  const release = await fetchPluginRelease(pluginId);
  return release?.download_url || env.VITE_GUMROAD_LIBRARY_URL;
}

export async function saveCloudPresets(params: {
  pluginId: string;
  discordId: string;
  discordUsername: string;
  discordAvatar: string;
  presets: CloudPresetItem[];
  existingPluginConfig?: Record<string, unknown>;
}): Promise<void> {
  const nextConfig = {
    ...(params.existingPluginConfig ?? {}),
    userPresets: params.presets,
  };

  const { error } = await supabase.rpc('upsert_andromeda_plugin_config', {
    p_plugin_id: params.pluginId,
    p_discord_username: params.discordUsername,
    p_discord_avatar: params.discordAvatar,
    p_shared_profile: {},
    p_plugin_config: nextConfig,
    p_discord_id: params.discordId,
  });

  if (error) throw error;
}

export async function enqueueDiscordRoleSync(params: {
  userId: string;
  discordId: string;
  discordUsername: string;
  pluginId?: string;
}): Promise<void> {
  const { error } = await supabase.from('andromeda_bot_actions').insert({
    user_id: params.userId,
    discord_id: params.discordId,
    discord_username: params.discordUsername,
    action_type: 'sync_roles',
    payload: {
      plugin_id: params.pluginId ?? 'proton',
      source: 'andromeda-web',
    },
    status: 'pending',
  });

  if (error) throw error;
}

export async function fetchCommunityPresets(): Promise<CommunityPreset[]> {
  const { data, error } = await supabase
    .from('andromeda_community_presets')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(24);

  if (error) throw error;
  return (data ?? []) as CommunityPreset[];
}

export async function recordCommunityPresetDownload(presetId: string): Promise<void> {
  await supabase.rpc('increment_community_preset_downloads', { p_preset_id: presetId });
}

export async function fetchMyBugReports(userId: string): Promise<BugReport[]> {
  const { data, error } = await supabase
    .from('andromeda_bug_reports')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) throw error;
  return (data ?? []) as BugReport[];
}

export async function submitWebBugReport(payload: {
  userId: string | null;
  discordId: string;
  authorName: string;
  reportType: 'bug' | 'feature' | 'plugin_idea';
  pluginId: string;
  aeVersion: string;
  osPlatform: string;
  title: string;
  description: string;
}): Promise<void> {
  const { error } = await supabase.from('andromeda_bug_reports').insert({
    user_id: payload.userId,
    discord_id: payload.discordId,
    author_name: payload.authorName,
    report_type: payload.reportType,
    plugin_id: payload.pluginId,
    ae_version: payload.aeVersion,
    os_platform: payload.osPlatform,
    title: payload.title.trim().slice(0, 100),
    description: payload.description.trim().slice(0, 1500),
    status: 'open',
  });

  if (error) throw error;
}
