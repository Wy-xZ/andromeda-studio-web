/**
 * Proton Interactive Web Demo Sandbox Configuration
 * Disables license lock and external Supabase/Gumroad writes so visitors can test
 * the real Proton CEP UI, 3D Engine, Curve Editor and 24 Presets safely in browser-sim mode.
 */
(function (global) {
    'use strict';

    global.PROTON_CONFIG = {
        PLUGIN_ID: 'proton',
        PLUGIN_NAME: 'Proton',
        PLUGIN_VERSION: '1.0',
        GUMROAD_PRODUCT_ID: '',
        GUMROAD_PRODUCT_PERMALINK: '',
        GUMROAD_PRODUCT_ID_5_DEVICES: '',
        DEFAULT_MAX_DEVICES: 2,
        GUMROAD_TIER_LIMITS: [],
        GUMROAD_STORE_URL: 'https://andromedafx.gumroad.com/l/proton',
        GUMROAD_LIBRARY_URL: 'https://gumroad.com/library',
        REQUIRE_LICENSE_TO_USE: false,
        UPDATE_CHECK_URL: '',
        UPDATE_DOWNLOAD_URL: 'https://gumroad.com/library',
        FORCE_SHOW_UPDATE_BTN: false,
        DISCORD_INVITE_URL: 'https://discord.gg/j6PA3VUUQj',
        SUPABASE_URL: '',
        SUPABASE_ANON_KEY: '',
        OAUTH_CALLBACK_PORT: 48921,
        CLOUD_TABLE: 'andromeda_user_configs',
        RELEASES_TABLE: 'andromeda_plugin_releases',
        ROLES_TABLE: 'andromeda_discord_roles',
        DISCORD_GUILD_ID: '',
        DISCORD_ROLE_MAP: {}
    };

    // Mark welcome overlay as dismissed for sandboxed web demo
    try {
        var key = 'andromeda_plugin_proton_v1';
        var raw = global.localStorage.getItem(key);
        var state = raw ? JSON.parse(raw) : {};
        state.welcomeDismissed = true;
        global.localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {}
})(window);
