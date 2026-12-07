export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface LicenseRecord {
  key?: string;
  tier?: string;
  maxDevices?: number;
  verifiedAt?: string;
  productName?: string;
}

export interface CloudPresetItem {
  id: string;
  name: string;
  category?: string;
  createdAt?: string;
  data?: Json;
}

export interface SharedProfileJson {
  licenses?: Record<string, LicenseRecord>;
  displayName?: string;
  discordRole?: string;
  [key: string]: unknown;
}

export interface PluginConfigBucket {
  userPresets?: CloudPresetItem[];
  presets?: CloudPresetItem[];
  theme?: string;
  [key: string]: unknown;
}

export interface Database {
  public: {
    Tables: {
      andromeda_user_configs: {
        Row: {
          user_id: string;
          discord_id: string | null;
          discord_username: string | null;
          discord_avatar: string | null;
          shared_profile: SharedProfileJson;
          plugin_configs: Record<string, PluginConfigBucket>;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          discord_id?: string | null;
          discord_username?: string | null;
          discord_avatar?: string | null;
          shared_profile?: SharedProfileJson;
          plugin_configs?: Record<string, PluginConfigBucket>;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['andromeda_user_configs']['Insert']>;
      };
      andromeda_plugin_releases: {
        Row: {
          plugin_id: string;
          latest_version: string;
          download_url: string;
          release_notes: string | null;
          updated_at: string;
          storage_path?: string | null;
          sha256_checksum?: string | null;
        };
        Insert: {
          plugin_id: string;
          latest_version: string;
          download_url?: string;
          release_notes?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['andromeda_plugin_releases']['Insert']>;
      };
      andromeda_discord_roles: {
        Row: {
          role_id: string;
          role_name: string;
          priority: number;
        };
        Insert: {
          role_id: string;
          role_name: string;
          priority?: number;
        };
        Update: Partial<Database['public']['Tables']['andromeda_discord_roles']['Insert']>;
      };
      andromeda_community_presets: {
        Row: {
          id: string;
          author_id: string | null;
          author_name: string;
          author_avatar: string | null;
          author_role: string | null;
          plugin_id: string;
          name: string;
          category: string;
          description: string | null;
          preset_data: Json;
          downloads: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          author_id?: string | null;
          author_name: string;
          author_avatar?: string | null;
          author_role?: string | null;
          plugin_id?: string;
          name: string;
          category?: string;
          description?: string | null;
          preset_data: Json;
          downloads?: number;
        };
        Update: Partial<Database['public']['Tables']['andromeda_community_presets']['Insert']>;
      };
      andromeda_bug_reports: {
        Row: {
          id: string;
          user_id: string | null;
          discord_id: string | null;
          author_name: string;
          report_type: string;
          plugin_id: string;
          ae_version: string | null;
          os_platform: string | null;
          title: string;
          description: string;
          status: string;
          created_at: string;
          attachments: Json | null;
        };
        Insert: {
          user_id?: string | null;
          discord_id?: string | null;
          author_name: string;
          report_type?: string;
          plugin_id?: string;
          ae_version?: string | null;
          os_platform?: string | null;
          title: string;
          description: string;
          status?: string;
          attachments?: Json | null;
        };
        Update: Partial<Database['public']['Tables']['andromeda_bug_reports']['Insert']>;
      };
      andromeda_plugin_votes: {
        Row: {
          user_id: string;
          plugin_slug: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          plugin_slug: string;
        };
        Update: Partial<Database['public']['Tables']['andromeda_plugin_votes']['Insert']>;
      };
      andromeda_bot_actions: {
        Row: {
          id: string;
          user_id: string | null;
          discord_id: string;
          discord_username: string | null;
          action_type: string;
          payload: Json;
          status: string;
          result_message: string | null;
          created_at: string;
          processed_at: string | null;
        };
        Insert: {
          user_id?: string | null;
          discord_id: string;
          discord_username?: string | null;
          action_type: 'sync_roles' | 'join_server' | 'send_dm';
          payload?: Json;
          status?: string;
        };
        Update: Partial<Database['public']['Tables']['andromeda_bot_actions']['Insert']>;
      };
    };
    Functions: {
      get_my_andromeda_license_seats: {
        Args: { p_plugin_id?: string };
        Returns: {
          machine_id: string;
          device_name: string;
          tier_name: string;
          max_devices: number;
          activated_at: string;
          last_seen_at: string;
        }[];
      };
      release_my_andromeda_license_seat: {
        Args: { p_plugin_id: string; p_machine_id: string };
        Returns: boolean;
      };
      upsert_andromeda_plugin_config: {
        Args: {
          p_plugin_id: string;
          p_discord_username?: string;
          p_discord_avatar?: string;
          p_shared_profile?: Json;
          p_plugin_config?: Json;
          p_discord_id?: string;
        };
        Returns: boolean;
      };
      increment_community_preset_downloads: {
        Args: { p_preset_id: string };
        Returns: void;
      };
    };
  };
}

export type LicenseSeat =
  Database['public']['Functions']['get_my_andromeda_license_seats']['Returns'][number];
export type PluginRelease = Database['public']['Tables']['andromeda_plugin_releases']['Row'];
export type CommunityPreset = Database['public']['Tables']['andromeda_community_presets']['Row'];
export type BugReport = Database['public']['Tables']['andromeda_bug_reports']['Row'];
export type UserConfigRow = Database['public']['Tables']['andromeda_user_configs']['Row'];
