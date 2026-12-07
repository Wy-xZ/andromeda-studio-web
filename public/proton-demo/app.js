/**
 * Proton v1.0 — Master Application Controller
 */
(function () {
    'use strict';

    var cs = new CSInterface();
    var CFG = window.PROTON_CONFIG || {};
    var PLUGIN_ID = CFG.PLUGIN_ID || 'proton';
    var STORAGE_KEY = 'andromeda_plugin_' + PLUGIN_ID + '_v1';
    var LEGACY_STORAGE_KEY = 'proton_v1_0_state';
    var CAM_COLORS = ['#9333ea', '#f97316', '#22d3ee', '#ec4899', '#10b981', '#3b82f6', '#eab308'];
    var GRP_COLORS = ['#a855f7', '#f97316', '#22d3ee', '#10b981', '#ec4899', '#6366f1'];
    var GUMROAD_URL = CFG.GUMROAD_STORE_URL || 'https://andromedafx.gumroad.com';
    var GUMROAD_LIBRARY_URL = CFG.GUMROAD_LIBRARY_URL || 'https://gumroad.com/library';
    var DISCORD_URL = CFG.DISCORD_INVITE_URL || 'https://discord.gg/j6PA3VUUQj';
    var updateDownloadUrl = CFG.UPDATE_DOWNLOAD_URL || GUMROAD_LIBRARY_URL;

    var nodeFs = null, nodePath = null, nodeOs = null;
    try {
        var reqFn = (typeof window.AndromedaNodeRequire === 'function') ? window.AndromedaNodeRequire() : ((typeof require === 'function') ? require : null);
        if (reqFn && cs.isInCEP()) {
            nodeFs = reqFn('fs');
            nodePath = reqFn('path');
            nodeOs = reqFn('os');
        }
    } catch (e) {}

    function t(key) {
        return (window.AndromedaI18n && window.AndromedaI18n.t) ? window.AndromedaI18n.t(key) : key;
    }

    function uid(prefix) { return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }
    function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

    function createCamera(name, comp, colorIdx) {
        var c = comp || { width: 1920, height: 1080 };
        var baseZ = -Math.round(c.width * (50 / 36.0));
        var offsetX = (colorIdx || 0) * 320;
        return {
            id: uid('cam'), name: name || 'Cam 1',
            color: CAM_COLORS[(colorIdx || 0) % CAM_COLORS.length],
            enabled: true, startTime: 0,
            rig: {
                mode: 'overlapping', animEngine: 'keyframes',
                overlap: 0.45, focalLength: 50,
                replacePrevious: true, shyNulls: true, startAtPlayhead: false,
                dofEnabled: true, dofMode: 'auto', focusOffset: 0,
                manualFocusDist: Math.abs(baseZ), aperture: 65, blurLevel: 85,
                shakeEnabled: false, shakeAmp: 6, shakeFreq: 0.35
            },
            keyframes: [
                { id: uid('kf'), label: 'Base', pos: { x: offsetX, y: 0, z: baseZ }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: 50, duration: 0, ease: 82, curve: [0.65, 0, 0.35, 1] }
            ]
        };
    }

    function createBlankScene(name, compOverride) {
        var comp = compOverride ? deepClone(compOverride) : { name: 'Comp 1', width: 1920, height: 1080, frameRate: 30, duration: 10 };
        var cam1 = createCamera('Cam 1', comp, 0);
        return {
            id: uid('scene'), name: name || 'Scene 1', comp: comp,
            layers: [], groups: [], activeGroupId: null,
            selectedLayerIds: [], selectedKfIds: [cam1.keyframes[0].id], selectedKfTarget: 'pos',
            sequenceMultiCam: false, cameras: [cam1], activeCameraId: cam1.id,
            space3D: { stepX: 800, stepY: 500, stepZ: 450, gridCols: 0, compensateScale: true, autoOrientLayers: false }
        };
    }

    var DEFAULT_WS_PROFILES = [
        { id: 'ws_3d', name: '3D Stage', cols: 2, widgets: ['w-multicam', 'w-rig', 'w-groups', 'w-space-xyz'], wide: ['w-keyframes'] },
        { id: 'ws_cam', name: 'Camera & Focus', cols: 2, widgets: ['w-keyframes', 'w-focus-picker', 'w-autofocus', 'w-optics'], wide: ['w-keyframes'] },
        { id: 'ws_vfx', name: 'VFX Studio', cols: 2, widgets: ['w-stage-lights', 'w-multicam', 'w-optics'], wide: ['w-stage-lights'] }
    ];

    var state = {
        version: '1.0.0', activeSceneId: null, scenes: [], userPresets: [],
        settings: {
            theme: 'proton', accent: '#38bdf8', accent2: '#a855f7',
            lang: 'en', font: 'coolvetica', surface: 'glass', navLayout: 'left', uiAnim: true,
            guiScale: 100, glowIntensity: 55, uiRadius: 12, cardOpacity: 78,
            stardust: true, lightSweep: true, showHudTele: true, showSafeGuides: true,
            fastMode: false, compact: false, showGrid: true, showLayerMedia: true,
            uniformScale: true, layerAnimEngine: 'keyframes', welcomeSeenV1: false,
            profileName: '', profileStudio: '', profileAvatar: '',
            licenseKey: '', licenseVerified: false, licenseEmail: '', licenseActivatedAt: '', licenseTier: '', licenseMaxDevices: 2, licenseActiveDevices: 0,
            cloudAuth: null, lastCloudSync: '',
            machineId: (window.ProtonCloud && window.ProtonCloud.getStableMachineId) ? window.ProtonCloud.getStableMachineId() : ('PTN-' + Math.random().toString(36).slice(2, 10).toUpperCase()),
            wsProfiles: deepClone(DEFAULT_WS_PROFILES),
            activeWsProfileId: 'ws_3d',
            workspaceWidgets: ['w-multicam', 'w-rig', 'w-groups', 'w-space-xyz'],
            workspaceCols: 2, wideWidgets: ['w-keyframes'], collapsedWidgets: []
        }
    };

    var engine = null, curveEd = null;
    var isPlaying = false, playTime = 0, lastFrameTs = 0, rafId = null, hostReady = false;
    var activePanel = 'camera';

    // ============================================================
    // GLOWING SAAS RANGE SLIDER FILL UPDATER + DOUBLE-CLICK RESET
    // ============================================================
    function updateSliderVisual(el) {
        if (!el || el.type !== 'range') return;
        var min = parseFloat(el.min) || 0, max = parseFloat(el.max) || 100, val = parseFloat(el.value) || 0;
        var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
        el.style.setProperty('--pct', Math.max(0, Math.min(100, pct)).toFixed(1) + '%');
    }
    function syncAllRangeSliders() {
        document.querySelectorAll('input[type="range"]').forEach(updateSliderVisual);
    }

    // ============================================================
    // CUSTOM GLASS TOOLTIPS (WORKS ON ALL BUTTONS & OPTIONS)
    // ============================================================
    function initTooltips() {
        var tipEl = document.getElementById('andromedaTooltip');
        var activeTarget = null;
        function positionTip(target) {
            var rect = target.getBoundingClientRect();
            tipEl.style.left = '0px'; tipEl.style.top = '0px';
            var tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
            var left = rect.left + rect.width / 2 - tw / 2;
            var top = rect.top - th - 8;
            if (top < 8) top = rect.bottom + 8;
            left = Math.max(8, Math.min(window.innerWidth - tw - 8, left));
            tipEl.style.left = Math.round(left) + 'px';
            tipEl.style.top = Math.round(top) + 'px';
        }
        document.addEventListener('mouseover', function (e) {
            var target = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
            if (!target) return;
            var text = target.getAttribute('data-tip'); if (!text) return;
            activeTarget = target; tipEl.textContent = text; tipEl.classList.add('visible'); positionTip(target);
        });
        document.addEventListener('mouseout', function (e) {
            if (!activeTarget) return;
            if (e.relatedTarget && activeTarget.contains(e.relatedTarget)) return;
            tipEl.classList.remove('visible'); activeTarget = null;
        });
        document.addEventListener('mousedown', function () { tipEl.classList.remove('visible'); activeTarget = null; });
    }

    // ============================================================
    // PERSISTENCE
    // ============================================================
    // Strict per-plugin local storage path: ~/AndromedaStudio/plugins/<PLUGIN_ID>/config.json
    function getDiskConfigPath() {
        if (!nodeFs || !nodePath || !nodeOs) return null;
        var dir = nodePath.join(nodeOs.homedir(), 'AndromedaStudio', 'plugins', PLUGIN_ID);
        try { if (!nodeFs.existsSync(dir)) nodeFs.mkdirSync(dir, { recursive: true }); } catch (e) {}
        return nodePath.join(dir, 'config.json');
    }

    function getLegacyDiskConfigPath() {
        if (!nodeFs || !nodePath || !nodeOs) return null;
        return nodePath.join(nodeOs.homedir(), 'Proton', 'proton_config_v1_0.json');
    }

    // Shared Andromeda Studio account file across ALL installed Andromeda plugins on this PC
    function getSharedAndromedaAccountPath() {
        if (!nodeFs || !nodePath || !nodeOs) return null;
        var dir = nodePath.join(nodeOs.homedir(), 'AndromedaStudio');
        try { if (!nodeFs.existsSync(dir)) nodeFs.mkdirSync(dir, { recursive: true }); } catch (e) {}
        return nodePath.join(dir, 'shared_account.json');
    }

    function isLicenseUnlocked() {
        if (CFG && CFG.REQUIRE_LICENSE_TO_USE === false) return true;
        var s = state.settings || {};
        return Boolean(s.licenseVerified && s.licenseKey && String(s.licenseKey).trim().length >= 8);
    }

    function enforceLicenseGate() {
        var unlocked = isLicenseUnlocked();
        document.body.classList.toggle('license-locked', !unlocked);

        var wlc = document.getElementById('welcomeOverlay');
        var wlcBox = document.getElementById('welcomeLicenseBox');
        var wlcTag = document.getElementById('welcomeLicTag');
        var wlcInput = document.getElementById('welcomeLicenseInput');

        if (wlcInput && state.settings.licenseKey && !wlcInput.value) {
            wlcInput.value = state.settings.licenseKey;
        }
        if (wlcBox) wlcBox.classList.toggle('is-verified', unlocked);
        if (wlcTag) {
            wlcTag.textContent = unlocked ? t('lic_tag_verified') : t('wlc_lic_required');
            wlcTag.classList.toggle('verified', unlocked);
        }

        if (!unlocked) {
            if (wlc) wlc.classList.add('visible');
        } else if (!state.settings.welcomeSeenV1) {
            if (wlc) wlc.classList.add('visible');
        }
    }

    function buildSharedAccountObject() {
        var s = state.settings;
        var cloud = s.cloudAuth && s.cloudAuth.userId ? s.cloudAuth : null;
        var licenses = {};
        licenses[PLUGIN_ID] = {
            key: s.licenseKey || '',
            verified: Boolean(s.licenseVerified),
            email: s.licenseEmail || '',
            activatedAt: s.licenseActivatedAt || ''
        };
        return {
            discordDisplayName: cloud ? (cloud.displayName || '') : '',
            discordHandle: cloud ? (cloud.discordHandle || '') : '',
            discordAvatar: cloud ? (cloud.avatarUrl || '') : '',
            discordRole: cloud ? (cloud.discordRole || '') : '',
            inDiscordServer: cloud ? Boolean(cloud.inDiscordServer) : false,
            machineId: s.machineId || '',
            licenses: licenses,
            updatedAt: new Date().toISOString()
        };
    }

    // Strict per-plugin cloud payload (isolated under plugin_configs[PLUGIN_ID])
    function buildCloudPluginPayload() {
        var s = state.settings;
        var lightPresets = (state.userPresets || []).map(function (p) {
            var cp = deepClone(p);
            if (cp.previewGif && cp.previewGif.length > 220000) delete cp.previewGif;
            return cp;
        });
        return {
            schemaVersion: 1,
            pluginId: PLUGIN_ID,
            pluginVersion: CFG.PLUGIN_VERSION || '1.0',
            savedAt: new Date().toISOString(),
            settings: {
                theme: s.theme, accent: s.accent, accent2: s.accent2,
                lang: s.lang, font: s.font, surface: s.surface, navLayout: s.navLayout,
                uiAnim: s.uiAnim, guiScale: s.guiScale, glowIntensity: s.glowIntensity,
                uiRadius: s.uiRadius, cardOpacity: s.cardOpacity, stardust: s.stardust,
                showHudTele: s.showHudTele, showSafeGuides: s.showSafeGuides,
                fastMode: s.fastMode, compact: s.compact, showGrid: s.showGrid,
                showLayerMedia: s.showLayerMedia, uniformScale: s.uniformScale,
                wsProfiles: s.wsProfiles, activeWsProfileId: s.activeWsProfileId,
                workspaceWidgets: s.workspaceWidgets, workspaceCols: s.workspaceCols,
                wideWidgets: s.wideWidgets, collapsedWidgets: s.collapsedWidgets
            },
            userPresets: lightPresets
        };
    }

    // REPLACE local Proton settings & presets cleanly with cloud snapshot (zero duplicates!)
    function applyCloudRowToState(row) {
        if (!row) return false;
        var changed = false;
        var s = state.settings;

        if (row.shared_profile && typeof row.shared_profile === 'object') {
            var sp = row.shared_profile;
            if (sp.licenses && sp.licenses[PLUGIN_ID]) {
                var lic = sp.licenses[PLUGIN_ID];
                if (lic.key) s.licenseKey = lic.key;
                if (lic.verified) {
                    s.licenseVerified = true;
                    s.licenseEmail = lic.email || s.licenseEmail || '';
                    s.licenseActivatedAt = lic.activatedAt || s.licenseActivatedAt || '';
                }
                changed = true;
            }
            if (s.cloudAuth && sp.discordRole && !s.cloudAuth.discordRole) {
                s.cloudAuth.discordRole = sp.discordRole;
            }
        }

        if (row.plugin_configs && row.plugin_configs[PLUGIN_ID]) {
            var pc = row.plugin_configs[PLUGIN_ID];
            if (pc.settings && typeof pc.settings === 'object') {
                // Strictly replace plugin UI & workspace settings with cloud version
                var cloudKeys = [
                    'theme', 'accent', 'accent2', 'lang', 'font', 'surface', 'navLayout',
                    'uiAnim', 'guiScale', 'glowIntensity', 'uiRadius', 'cardOpacity', 'stardust',
                    'showHudTele', 'showSafeGuides', 'fastMode', 'compact', 'showGrid',
                    'showLayerMedia', 'uniformScale', 'wsProfiles', 'activeWsProfileId',
                    'workspaceWidgets', 'workspaceCols', 'wideWidgets', 'collapsedWidgets'
                ];
                cloudKeys.forEach(function (k) {
                    if (pc.settings[k] !== undefined) s[k] = deepClone(pc.settings[k]);
                });
                changed = true;
            }
            // Strictly REPLACE userPresets array (deduplicated by id) to avoid any duplication!
            if (Array.isArray(pc.userPresets)) {
                var seen = {};
                var cleanList = [];
                pc.userPresets.forEach(function (item) {
                    if (item && item.id && !seen[item.id]) {
                        seen[item.id] = true;
                        cleanList.push(deepClone(item));
                    }
                });
                state.userPresets = cleanList;
                changed = true;
            }
        }

        if (row.updated_at) s.lastCloudSync = row.updated_at;
        return changed;
    }

    function saveSharedAccount() {
        var p = getSharedAndromedaAccountPath();
        if (!p) return;
        try {
            var existing = {};
            if (nodeFs.existsSync(p)) {
                try { existing = JSON.parse(nodeFs.readFileSync(p, 'utf8')) || {}; } catch (e) {}
            }
            var cur = buildSharedAccountObject();
            var mergedLicenses = Object.assign({}, existing.licenses || {}, cur.licenses || {});
            var payload = Object.assign({}, existing, cur, {
                licenses: mergedLicenses,
                cloudAuth: state.settings.cloudAuth || null
            });
            nodeFs.writeFileSync(p, JSON.stringify(payload, null, 2), 'utf8');
        } catch (e) {}
    }

    function loadSharedAccount() {
        var p = getSharedAndromedaAccountPath();
        if (!p || !nodeFs.existsSync(p)) return;
        try {
            var shared = JSON.parse(nodeFs.readFileSync(p, 'utf8'));
            if (shared) {
                if (shared.machineId) state.settings.machineId = shared.machineId;
                if (shared.cloudAuth && shared.cloudAuth.userId) state.settings.cloudAuth = shared.cloudAuth;
                if (shared.licenses && shared.licenses[PLUGIN_ID]) {
                    var lic = shared.licenses[PLUGIN_ID];
                    if (lic.key) state.settings.licenseKey = lic.key;
                    if (lic.verified) {
                        state.settings.licenseVerified = true;
                        state.settings.licenseEmail = lic.email || '';
                        state.settings.licenseActivatedAt = lic.activatedAt || '';
                    }
                }
            }
        } catch (e) {}
    }

    // Local disk + shared account save (Cloud upload is EXPLICIT via "Save Config to Cloud" button!)
    function saveState() {
        var json = JSON.stringify(state, null, 2);
        try { localStorage.setItem(STORAGE_KEY, json); } catch (e) {}
        var diskPath = getDiskConfigPath();
        if (diskPath) { try { nodeFs.writeFileSync(diskPath, json, 'utf8'); } catch (e) {} }
        saveSharedAccount();
    }

    function migrateScene(sc) {
        if (!sc.cameras || !Array.isArray(sc.cameras) || sc.cameras.length === 0) {
            var c1 = createCamera('Cam 1', sc.comp, 0); sc.cameras = [c1]; sc.activeCameraId = c1.id;
        }
        sc.cameras.forEach(function (c) {
            if (!c.rig.animEngine) c.rig.animEngine = 'keyframes';
            (c.keyframes || []).forEach(function (k) {
                if (typeof k.rotX !== 'number') k.rotX = 0;
                if (typeof k.rotY !== 'number') k.rotY = 0;
                if (!Array.isArray(k.curve) || k.curve.length !== 4) k.curve = [0.65, 0, 0.35, 1];
            });
        });
        sc.groups = (sc.groups || []).map(function (g) {
            return Object.assign({ randPos: 0, randRot: 0, randSeed: 1, scale: 100, opacity: 100, addEffectControls: true }, g);
        });
        sc.space3D = Object.assign({ stepX: 800, stepY: 500, stepZ: 450, gridCols: 0, compensateScale: true, autoOrientLayers: false }, sc.space3D || {});
        sc.selectedLayerIds = sc.selectedLayerIds || [];
        sc.selectedKfIds = sc.selectedKfIds || [];
        sc.selectedKfTarget = sc.selectedKfTarget || 'pos';
        (sc.layers || []).forEach(function (l) {
            if (typeof l.opacity !== 'number') l.opacity = 100;
            if (!l.kind) l.kind = 'layer';
            if (!l.anim) l.anim = { preset: 'none', duration: 0.9, delay: 0, ease: 82, engine: 'keyframes' };
        });
        return sc;
    }

    function sanitizeWorkspaceState() {
        var validIds = allWidgets.map(function (w) { return w.id; });
        if (validIds.length === 0) return;
        state.settings.workspaceWidgets = (state.settings.workspaceWidgets || []).filter(function (id) { return validIds.indexOf(id) !== -1; });
        state.settings.wideWidgets = (state.settings.wideWidgets || []).filter(function (id) { return validIds.indexOf(id) !== -1; });
        state.settings.collapsedWidgets = (state.settings.collapsedWidgets || []).filter(function (id) { return validIds.indexOf(id) !== -1; });
        (state.settings.wsProfiles || []).forEach(function (p) {
            p.widgets = (p.widgets || []).filter(function (id) { return validIds.indexOf(id) !== -1; });
            p.wide = (p.wide || []).filter(function (id) { return validIds.indexOf(id) !== -1; });
        });
    }

    function loadState() {
        var raw = null;
        var diskPath = getDiskConfigPath();
        var legacyDiskPath = getLegacyDiskConfigPath();
        if (diskPath && nodeFs && nodeFs.existsSync(diskPath)) {
            try { raw = nodeFs.readFileSync(diskPath, 'utf8'); } catch (e) {}
        }
        if (!raw) {
            try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) {}
        }
        // One-time migration from pre-v1.0 storage
        if (!raw && legacyDiskPath && nodeFs && nodeFs.existsSync(legacyDiskPath)) {
            try { raw = nodeFs.readFileSync(legacyDiskPath, 'utf8'); } catch (e) {}
        }
        if (!raw) {
            try { raw = localStorage.getItem(LEGACY_STORAGE_KEY); } catch (e) {}
        }

        if (raw) {
            try {
                var parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
                    state = parsed;
                    state.scenes = state.scenes.map(migrateScene);
                    state.userPresets = state.userPresets || [];
                    state.settings = Object.assign({
                        theme: 'proton', accent: '#38bdf8', accent2: '#a855f7',
                        lang: 'en', font: 'coolvetica', surface: 'glass', navLayout: 'left', uiAnim: true,
                        guiScale: 100, glowIntensity: 55, uiRadius: 12, cardOpacity: 78,
                        stardust: true, lightSweep: true, showHudTele: true, showSafeGuides: true,
                        fastMode: false, compact: false, showGrid: true, showLayerMedia: true, uniformScale: true,
                        layerAnimEngine: 'keyframes', welcomeSeenV1: false,
                        licenseKey: '', licenseVerified: false, licenseEmail: '', licenseActivatedAt: '', licenseTier: '', licenseMaxDevices: 2, licenseActiveDevices: 0,
                        cloudAuth: null, lastCloudSync: '',
                        machineId: (window.ProtonCloud && window.ProtonCloud.getStableMachineId) ? window.ProtonCloud.getStableMachineId() : ('PTN-' + Math.random().toString(36).slice(2, 10).toUpperCase()),
                        wsProfiles: deepClone(DEFAULT_WS_PROFILES), activeWsProfileId: 'ws_3d',
                        workspaceWidgets: ['w-multicam', 'w-rig', 'w-groups', 'w-space-xyz'], workspaceCols: 2, wideWidgets: ['w-keyframes'], collapsedWidgets: []
                    }, state.settings || {});
                    loadSharedAccount();
                    if (window.ProtonCloud && window.ProtonCloud.getStableMachineId) state.settings.machineId = window.ProtonCloud.getStableMachineId(state.settings.machineId);
                    return;
                }
            } catch (e) {}
        }
        var first = createBlankScene('Scene 1');
        state.scenes = [first]; state.activeSceneId = first.id;
        loadSharedAccount();
    }

    function getScene() {
        for (var i = 0; i < state.scenes.length; i++) if (state.scenes[i].id === state.activeSceneId) return state.scenes[i];
        state.activeSceneId = state.scenes[0].id; return state.scenes[0];
    }
    function getActiveCam() {
        var sc = getScene();
        for (var i = 0; i < sc.cameras.length; i++) if (sc.cameras[i].id === sc.activeCameraId) return sc.cameras[i];
        sc.activeCameraId = sc.cameras[0].id; return sc.cameras[0];
    }
    function getActiveGroup() {
        var sc = getScene(); if (!sc.groups || sc.groups.length === 0) return null;
        for (var i = 0; i < sc.groups.length; i++) if (sc.groups[i].id === sc.activeGroupId) return sc.groups[i];
        sc.activeGroupId = sc.groups[0].id; return sc.groups[0];
    }

    function preloadSceneLayerAssets(sc) {
        if (!engine || !sc || !sc.layers || !nodeFs) return;
        sc.layers.forEach(function (l) {
            if (!l.sourcePath || !nodeFs.existsSync(l.sourcePath)) return;
            try {
                var ext = (l.sourcePath.split('.').pop() || '').toLowerCase();
                if (l.kind === 'image' && /^(png|jpg|jpeg|webp)$/.test(ext)) {
                    var mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : (ext === 'webp' ? 'image/webp' : 'image/png');
                    engine.registerLayerImage(l.sourcePath, 'data:' + mime + ';base64,' + nodeFs.readFileSync(l.sourcePath).toString('base64'));
                } else if (l.kind === 'video' && /^(mp4|webm|mov|m4v)$/.test(ext)) {
                    var normPath = l.sourcePath.replace(/\\/g, '/');
                    var fileUrl = 'file:///' + encodeURI(normPath.replace(/^\//, ''));
                    engine.registerLayerVideo(l.sourcePath, fileUrl);
                } else if (l.kind === 'model3d') {
                    var fSize = nodeFs.statSync(l.sourcePath).size;
                    if (ext === 'obj' && fSize < 15 * 1024 * 1024) {
                        engine.registerObjModel(l.sourcePath, nodeFs.readFileSync(l.sourcePath, 'utf8'));
                    } else if (ext === 'glb' && fSize < 25 * 1024 * 1024) {
                        var buf = nodeFs.readFileSync(l.sourcePath);
                        var ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
                        engine.registerGlbModel(l.sourcePath, ab);
                    } else if (ext === 'gltf' && fSize < 15 * 1024 * 1024) {
                        engine.registerGltfModel(l.sourcePath, nodeFs.readFileSync(l.sourcePath, 'utf8'));
                    }
                }
            } catch (e) {}
        });
    }

    // ============================================================
    // DRAG-TO-SCRUB INPUTS + DOUBLE-CLICK TO RESET ANY PARAMETER
    // ============================================================
    function getResetValueForInput(input) {
        var id = input.id;
        var sc = getScene(), cam = getActiveCam();
        if (id === 'kfPosZ') {
            return -Math.round((sc.comp.width || 1920) * ((cam.rig.focalLength || 50) / 36.0));
        }
        if (id === 'kfFocal') return cam.rig.focalLength || 50;
        if (id === 'kfDur') {
            var isFirst = sc.selectedKfIds.length === 1 && cam.keyframes[0] && cam.keyframes[0].id === sc.selectedKfIds[0];
            return isFirst ? 0 : 2.0;
        }
        if (id && id.indexOf('lyr') === 0 && sc.selectedLayerIds.length > 0) {
            var lyr = sc.layers.find(function (l) { return l.id === sc.selectedLayerIds[0]; });
            if (lyr) {
                if (id === 'lyrX') return typeof lyr.origX === 'number' ? Math.round(lyr.origX) : 0;
                if (id === 'lyrY') return typeof lyr.origY === 'number' ? Math.round(lyr.origY) : 0;
                if (id === 'lyrZ') return typeof lyr.origZ === 'number' ? Math.round(lyr.origZ) : 0;
                if (id === 'lyrRX') return typeof lyr.origRx === 'number' ? Math.round(lyr.origRx) : 0;
                if (id === 'lyrRY') return typeof lyr.origRy === 'number' ? Math.round(lyr.origRy) : 0;
                if (id === 'lyrRZ') return typeof lyr.origRz === 'number' ? Math.round(lyr.origRz) : 0;
                if (id === 'lyrSX') return typeof lyr.origScaleX === 'number' ? Math.round(lyr.origScaleX) : 100;
                if (id === 'lyrSY') return typeof lyr.origScaleY === 'number' ? Math.round(lyr.origScaleY) : 100;
                if (id === 'lyrOp') return typeof lyr.origOpacity === 'number' ? Math.round(lyr.origOpacity) : 100;
            }
        }
        if (input.dataset.default !== undefined && input.dataset.default !== '') {
            return parseFloat(input.dataset.default);
        }
        return 0;
    }

    function initScrubInputs() {
        document.querySelectorAll('.scrub-wrap').forEach(function (wrap) {
            var input = wrap.querySelector('.scrub-input'); if (!input) return;
            if (input.dataset.default === undefined && input.value !== '') {
                input.dataset.default = input.value;
            }
            var startX = 0, startVal = 0, dragging = false, moved = false;

            function onDown(e) {
                if (e.button !== 0) return;
                if (e.detail >= 2) return; // let dblclick handle reset cleanly
                if (document.activeElement === input && e.target === input) return;
                dragging = true; moved = false; startX = e.clientX; startVal = parseFloat(input.value) || 0;
                e.preventDefault(); e.stopPropagation();
                window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
            }
            function onMove(e) {
                if (!dragging) return;
                var dx = e.clientX - startX; if (!moved && Math.abs(dx) < 3) return;
                moved = true; wrap.classList.add('scrubbing'); document.body.style.cursor = 'ew-resize';
                var baseStep = parseFloat(input.dataset.step) || 1;
                var mult = e.shiftKey ? 10 : ((e.altKey || e.ctrlKey) ? 0.2 : 1);
                var nextVal = startVal + Math.round(dx / 2) * baseStep * mult;
                if (input.dataset.min !== undefined) nextVal = Math.max(parseFloat(input.dataset.min), nextVal);
                if (input.dataset.max !== undefined) nextVal = Math.min(parseFloat(input.dataset.max), nextVal);
                var dec = (String(baseStep).indexOf('.') !== -1) ? String(baseStep).split('.')[1].length : 0;
                input.value = dec > 0 ? Number(nextVal.toFixed(dec)) : Math.round(nextVal);
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
            }
            function onUp() {
                window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp);
                document.body.style.cursor = ''; wrap.classList.remove('scrubbing');
                if (!moved) { input.focus(); input.select(); }
                dragging = false;
            }
            function onDblClick(e) {
                e.preventDefault(); e.stopPropagation();
                var defVal = getResetValueForInput(input);
                input.value = defVal;
                input.blur();
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));
                showToast(t('msg_reset_val') + ': ' + defVal, '');
            }
            wrap.addEventListener('mousedown', onDown);
            wrap.addEventListener('dblclick', onDblClick);
        });

        // Double-click reset on range sliders too
        document.querySelectorAll('input[type="range"][data-default]').forEach(function (rng) {
            rng.addEventListener('dblclick', function (e) {
                e.preventDefault(); e.stopPropagation();
                rng.value = rng.dataset.default;
                updateSliderVisual(rng);
                rng.dispatchEvent(new Event('input', { bubbles: true }));
                rng.dispatchEvent(new Event('change', { bubbles: true }));
                showToast(t('msg_reset_val') + ': ' + rng.dataset.default, '');
            });
        });
    }

    // ============================================================
    // 100% MODIFIABLE WORKSPACE (HANDLE-ONLY DRAG-DROP — NEVER INTERFERES WITH CURVE EDITOR)
    // ============================================================
    var allWidgets = [], draggedWidgetId = null;

    function initModularWidgets() {
        allWidgets = [];
        document.querySelectorAll('.card[data-widget-id]').forEach(function (card) {
            var wid = card.dataset.widgetId, wtitle = card.dataset.widgetTitle || wid, homeParent = card.parentElement;
            allWidgets.push({ id: wid, title: wtitle, homeParent: homeParent, el: card });

            var titleBar = card.querySelector('.card-title'); if (!titleBar) return;
            var actions = titleBar.querySelector('.card-actions');
            if (!actions) { actions = document.createElement('div'); actions.className = 'card-actions'; titleBar.appendChild(actions); }

            var handle = document.createElement('span'); handle.className = 'drag-handle'; handle.textContent = '⋮⋮';
            handle.setAttribute('data-tip', t('tip_drag_module'));
            handle.setAttribute('data-i18n-tip', 'tip_drag_module');
            titleBar.insertBefore(handle, titleBar.firstChild);

            var spanBtn = document.createElement('button'); spanBtn.className = 'icon-btn ghost ws-only';
            spanBtn.setAttribute('data-tip', t('tip_span_module'));
            spanBtn.setAttribute('data-i18n-tip', 'tip_span_module');
            spanBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';
            spanBtn.addEventListener('click', function () {
                var wides = state.settings.wideWidgets || [], idx = wides.indexOf(wid);
                if (idx === -1) wides.push(wid); else wides.splice(idx, 1);
                state.settings.wideWidgets = wides; card.classList.toggle('span-2', idx === -1);
                syncActiveWsProfile(); saveState();
                if (curveEd) setTimeout(function () { curveEd.resize(); }, 20);
            });

            var colBtn = document.createElement('button'); colBtn.className = 'icon-btn ghost';
            colBtn.setAttribute('data-tip', t('tip_collapse_module'));
            colBtn.setAttribute('data-i18n-tip', 'tip_collapse_module');
            colBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="5" y1="12" x2="19" y2="12"></line></svg>';
            colBtn.addEventListener('click', function () {
                card.classList.toggle('collapsed');
                var idx = state.settings.collapsedWidgets.indexOf(wid);
                if (card.classList.contains('collapsed')) { if (idx === -1) state.settings.collapsedWidgets.push(wid); }
                else if (idx !== -1) state.settings.collapsedWidgets.splice(idx, 1);
                saveState();
            });

            var pinBtn = document.createElement('button'); pinBtn.className = 'icon-btn ghost'; pinBtn.dataset.pinWidget = wid;
            pinBtn.setAttribute('data-tip', t('tip_pin_module'));
            pinBtn.setAttribute('data-i18n-tip', 'tip_pin_module');
            pinBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>';
            pinBtn.addEventListener('click', function () { toggleWorkspaceWidget(wid); });

            actions.appendChild(spanBtn); actions.appendChild(colBtn); actions.appendChild(pinBtn);

            // Enable smooth card dragging from anywhere on the card header (never from canvas/inputs/buttons)
            card.setAttribute('draggable', 'false');
            titleBar.addEventListener('mousedown', function (e) {
                if (activePanel !== 'workspace') return;
                if (e.target && e.target.closest && e.target.closest('button, input, select')) return;
                card.setAttribute('draggable', 'true');
            });
            card.addEventListener('mouseup', function () { card.setAttribute('draggable', 'false'); });

            card.addEventListener('dragstart', function (e) {
                if (activePanel !== 'workspace' || card.getAttribute('draggable') !== 'true') {
                    e.preventDefault();
                    return;
                }
                if (e.target && e.target.closest && e.target.closest('canvas, input, select, button, .curve-box, .scrub-wrap')) {
                    e.preventDefault();
                    card.setAttribute('draggable', 'false');
                    return;
                }
                draggedWidgetId = wid;
                card.classList.add('dragging-card');
                e.dataTransfer.effectAllowed = 'move';
            });
            card.addEventListener('dragend', function () {
                draggedWidgetId = null;
                card.setAttribute('draggable', 'false');
                card.classList.remove('dragging-card');
                document.querySelectorAll('.card.drag-over').forEach(function (el) { el.classList.remove('drag-over'); });
            });
            card.addEventListener('dragover', function (e) {
                if (activePanel !== 'workspace' || !draggedWidgetId || draggedWidgetId === wid) return;
                e.preventDefault(); card.classList.add('drag-over');
            });
            card.addEventListener('dragleave', function () { card.classList.remove('drag-over'); });
            card.addEventListener('drop', function (e) {
                if (activePanel !== 'workspace' || !draggedWidgetId || draggedWidgetId === wid) return;
                e.preventDefault(); card.classList.remove('drag-over');
                var list = state.settings.workspaceWidgets || [];
                var fromIdx = list.indexOf(draggedWidgetId), toIdx = list.indexOf(wid);
                if (fromIdx !== -1 && toIdx !== -1) {
                    list.splice(fromIdx, 1); list.splice(toIdx, 0, draggedWidgetId);
                    state.settings.workspaceWidgets = list; syncActiveWsProfile(); saveState(); mountWorkspace();
                }
            });
        });

        var wsCont = document.getElementById('workspaceContainer');
        if (wsCont) {
            wsCont.addEventListener('dragover', function (e) {
                if (activePanel !== 'workspace' || !draggedWidgetId) return;
                e.preventDefault();
                wsCont.classList.add('ws-drop-active');
            });
            wsCont.addEventListener('dragleave', function (e) {
                if (e.target === wsCont) wsCont.classList.remove('ws-drop-active');
            });
            wsCont.addEventListener('drop', function (e) {
                wsCont.classList.remove('ws-drop-active');
                if (activePanel !== 'workspace' || !draggedWidgetId || e.target !== wsCont) return;
                e.preventDefault();
                var list = state.settings.workspaceWidgets || [];
                var fromIdx = list.indexOf(draggedWidgetId);
                if (fromIdx !== -1) {
                    list.splice(fromIdx, 1);
                    list.push(draggedWidgetId);
                    state.settings.workspaceWidgets = list;
                    syncActiveWsProfile(); saveState(); mountWorkspace();
                }
            });
        }
        sanitizeWorkspaceState();
        (state.settings.collapsedWidgets || []).forEach(function (wid) {
            var w = allWidgets.find(function (x) { return x.id === wid; });
            if (w) w.el.classList.add('collapsed');
        });
        updatePinButtons();
    }

    function syncActiveWsProfile() {
        var profs = state.settings.wsProfiles || [];
        var cur = profs.find(function (p) { return p.id === state.settings.activeWsProfileId; });
        if (cur) {
            cur.widgets = (state.settings.workspaceWidgets || []).slice();
            cur.cols = state.settings.workspaceCols || 2;
            cur.wide = (state.settings.wideWidgets || []).slice();
        }
    }

    function renderWorkspaceProfiles() {
        var bar = document.getElementById('wsProfilesBar'); if (!bar) return;
        bar.innerHTML = '';
        var profs = state.settings.wsProfiles || [];
        profs.forEach(function (p) {
            var chip = document.createElement('button');
            chip.className = 'ws-profile-chip' + (p.id === state.settings.activeWsProfileId ? ' active' : '');
            chip.textContent = p.name;
            chip.setAttribute('data-tip', 'Click to load • Double-click to rename');
            chip.addEventListener('click', function () {
                state.settings.activeWsProfileId = p.id;
                state.settings.workspaceWidgets = (p.widgets || []).slice();
                state.settings.workspaceCols = p.cols || 2;
                state.settings.wideWidgets = (p.wide || []).slice();
                saveState(); updatePinButtons(); mountWorkspace();
            });
            chip.addEventListener('dblclick', function () {
                var nn = prompt('Workspace profile name:', p.name);
                if (nn && nn.trim()) { p.name = nn.trim(); saveState(); renderWorkspaceProfiles(); }
            });
            bar.appendChild(chip);
        });
    }

    function updatePinButtons() {
        var pinned = state.settings.workspaceWidgets || [];
        document.querySelectorAll('[data-pin-widget]').forEach(function (btn) { btn.classList.toggle('pinned', pinned.indexOf(btn.dataset.pinWidget) !== -1); });
        var picker = document.getElementById('wsWidgetPicker'); if (!picker) return;
        picker.innerHTML = '';
        allWidgets.forEach(function (w) {
            var isPin = pinned.indexOf(w.id) !== -1;
            var label = w.el.dataset.widgetTitle || w.title;
            var chip = document.createElement('button'); chip.className = 'picker-chip' + (isPin ? ' active' : '');
            chip.textContent = (isPin ? '✓ ' : '+ ') + label;
            chip.addEventListener('click', function () { toggleWorkspaceWidget(w.id); });
            picker.appendChild(chip);
        });
    }

    function toggleWorkspaceWidget(wid) {
        var list = state.settings.workspaceWidgets || [], idx = list.indexOf(wid);
        if (idx === -1) { list.push(wid); showToast(t('msg_ws_pinned'), 'success'); }
        else { list.splice(idx, 1); showToast(t('msg_ws_unpinned'), ''); }
        state.settings.workspaceWidgets = list; syncActiveWsProfile(); saveState(); updatePinButtons();
        if (activePanel === 'workspace') mountWorkspace();
    }

    function restoreNativeWidgets() {
        allWidgets.forEach(function (w) {
            w.el.setAttribute('draggable', 'false'); w.el.classList.remove('span-2');
            if (w.homeParent && w.el.parentElement !== w.homeParent) w.homeParent.appendChild(w.el);
        });
    }

    function mountWorkspace() {
        restoreNativeWidgets();
        renderWorkspaceProfiles();
        var container = document.getElementById('workspaceContainer');
        var cols = state.settings.workspaceCols || 2;
        container.classList.toggle('cols-2', cols === 2);
        container.classList.toggle('cols-3', cols === 3);
        container.innerHTML = '';
        var pinned = state.settings.workspaceWidgets || [], wides = state.settings.wideWidgets || [];
        if (pinned.length === 0) {
            container.innerHTML = '<div class="empty-state">' + t('empty_ws') + '</div>';
            return;
        }
        pinned.forEach(function (wid) {
            var w = allWidgets.find(function (x) { return x.id === wid; });
            if (w) {
                w.el.setAttribute('draggable', 'false');
                w.el.classList.toggle('span-2', wides.indexOf(wid) !== -1);
                container.appendChild(w.el);
            }
        });
        if (curveEd) setTimeout(function () { curveEd.resize(); }, 25);
    }

    var PANELS_WITH_3D = ['camera', 'focus', 'space', 'presets', 'workspace'];

    function switchPanel(target) {
        if (!document.getElementById('panel-' + target)) target = 'camera';
        activePanel = target;
        var show3D = PANELS_WITH_3D.indexOf(target) !== -1;
        document.body.classList.toggle('hide-viewport', !show3D);
        if (target === 'workspace') mountWorkspace(); else restoreNativeWidgets();
        document.querySelectorAll('.rail-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.panel === target); });
        document.querySelectorAll('.panel-view').forEach(function (p) { p.classList.toggle('active', p.id === 'panel-' + target); });
        if (target === 'profile') renderProfile();
        if (show3D && engine) setTimeout(function () { engine.resize(); }, 30);
        if (curveEd) setTimeout(function () { curveEd.resize(); }, 30);
    }

    // ============================================================
    // TOAST & HOST BRIDGE
    // ============================================================
    var toastTimer = null;
    function showToast(msg, type) {
        var el = document.getElementById('toast');
        el.textContent = msg; el.className = 'toast show' + (type ? ' ' + type : '');
        clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.className = 'toast'; }, 2800);
    }

    function ensureHostLoaded(cb) {
        if (hostReady || !cs.isInCEP()) { cb(); return; }
        cs.evalScript('typeof andromedaPing === "function" ? "OK" : "MISSING"', function (res) {
            if (res === 'OK') { hostReady = true; cb(); }
            else {
                var jsxPath = (cs.getSystemPath(SystemPath.EXTENSION) + '/host/index.jsx').replace(/\\/g, '/');
                cs.evalScript('$.evalFile("' + jsxPath + '"); "LOADED"', function () { hostReady = true; cb(); });
            }
        });
    }

    function callHost(fnCall, cb) {
        if (fnCall.indexOf('andromedaPing') === -1 && !isLicenseUnlocked()) {
            enforceLicenseGate();
            showToast(t('msg_enter_key_unlock'), 'error');
            if (cb) cb({ ok: false, error: t('msg_enter_key_unlock') });
            return;
        }
        ensureHostLoaded(function () {
            cs.evalScript(fnCall, function (raw) {
                var parsed = null;
                try { parsed = JSON.parse(raw); } catch (e) { parsed = { ok: false, error: raw || 'No response from AE' }; }
                if (cb) cb(parsed);
            });
        });
    }

    function pingAE(silent) {
        callHost('andromedaPing()', function (res) {
            var sc = getScene();
            if (res && res.ok && res.comp) {
                sc.comp = res.comp; updateCompInputs(); renderSceneTabs(); engine.render();
                if (!silent) showToast('Comp: ' + res.comp.name, 'success');
            }
        });
    }

    // ============================================================
    // TABS & TIMELINE
    // ============================================================
    function renderSceneTabs() {
        var bar = document.getElementById('sceneTabsBar'); bar.innerHTML = '';
        state.scenes.forEach(function (sc) {
            var tab = document.createElement('div');
            tab.className = 'scene-tab' + (sc.id === state.activeSceneId ? ' active' : '');
            var title = document.createElement('span'); title.className = 'scene-tab-title'; title.textContent = sc.name;
            title.setAttribute('data-tip', state.settings.lang === 'es' ? 'Doble clic para renombrar escena' : 'Double-click to rename scene');
            var closeBtn = document.createElement('button'); closeBtn.className = 'scene-tab-close'; closeBtn.innerHTML = '&times;';
            closeBtn.setAttribute('data-tip', state.settings.lang === 'es' ? 'Cerrar escena' : 'Close scene');
            closeBtn.addEventListener('click', function (e) { e.stopPropagation(); closeSceneTab(sc.id); });
            tab.addEventListener('click', function () {
                if (state.activeSceneId !== sc.id) { state.activeSceneId = sc.id; playTime = 0; stopPlayback(); syncAllUI(); saveState(); }
            });
            tab.addEventListener('dblclick', function () {
                var nn = prompt(state.settings.lang === 'es' ? 'Nombre de la escena:' : 'Scene name:', sc.name);
                if (nn && nn.trim()) { sc.name = nn.trim(); renderSceneTabs(); saveState(); }
            });
            tab.appendChild(title);
            if (state.scenes.length > 1) tab.appendChild(closeBtn);
            bar.appendChild(tab);
        });

        var addBtn = document.createElement('button'); addBtn.className = 'tab-action-btn';
        addBtn.setAttribute('data-tip', state.settings.lang === 'es' ? 'Nueva escena' : 'New scene');
        addBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>';
        addBtn.addEventListener('click', function () {
            var ns = createBlankScene((state.settings.lang === 'es' ? 'Escena ' : 'Scene ') + (state.scenes.length + 1), getScene().comp);
            state.scenes.push(ns); state.activeSceneId = ns.id; playTime = 0; stopPlayback(); syncAllUI(); saveState();
        });
        bar.appendChild(addBtn);

        var dupBtn = document.createElement('button'); dupBtn.className = 'tab-action-btn';
        dupBtn.setAttribute('data-tip', state.settings.lang === 'es' ? 'Duplicar escena' : 'Duplicate scene');
        dupBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
        dupBtn.addEventListener('click', function () {
            var cur = getScene(), clone = deepClone(cur);
            clone.id = uid('scene'); clone.name = cur.name + ' (B)';
            state.scenes.push(clone); state.activeSceneId = clone.id; playTime = 0; stopPlayback(); syncAllUI(); saveState();
            showToast(t('msg_scene_dup'), 'success');
        });
        bar.appendChild(dupBtn);

        var curSc = getScene(), pill = document.createElement('div'); pill.className = 'comp-pill';
        pill.setAttribute('data-tip', state.settings.lang === 'es' ? 'Resolución de la composición activa' : 'Active composition resolution');
        pill.innerHTML = '<span class="status-dot' + (cs.isInCEP() ? '' : ' sim') + '"></span><span>' + curSc.comp.width + '×' + curSc.comp.height + '</span>';
        bar.appendChild(pill);
    }

    function closeSceneTab(id) {
        if (state.scenes.length <= 1) return;
        var idx = state.scenes.findIndex(function (s) { return s.id === id; }); if (idx === -1) return;
        state.scenes.splice(idx, 1);
        if (state.activeSceneId === id) state.activeSceneId = state.scenes[Math.max(0, idx - 1)].id;
        playTime = 0; stopPlayback(); syncAllUI(); saveState();
    }

    function getSceneTotalDuration() {
        var ev = evaluateAndromedaCamera(getActiveCam(), getScene().comp, 0);
        return Math.max(0.1, ev.totalDuration || 2.0);
    }

    function renderScrubberTicks() {
        var ticksEl = document.getElementById('scrubberTicks'); if (!ticksEl) return;
        var ev = evaluateAndromedaCamera(getActiveCam(), getScene().comp, 0), total = Math.max(0.1, ev.totalDuration || 2.0);
        ticksEl.innerHTML = '';
        (ev.segEnds || []).forEach(function (tm) {
            var tick = document.createElement('span'); tick.className = 'scrubber-tick';
            tick.style.left = Math.max(0, Math.min(100, (tm / total) * 100)).toFixed(2) + '%';
            ticksEl.appendChild(tick);
        });
    }

    function updateTimelineUI() {
        var total = getSceneTotalDuration(); if (playTime > total) playTime = total;
        var pct = Math.max(0, Math.min(100, (playTime / total) * 100));
        var slider = document.getElementById('timelineSlider');
        slider.max = total.toFixed(2); slider.value = playTime.toFixed(2);
        document.getElementById('scrubberFill').style.width = pct.toFixed(2) + '%';
        document.getElementById('scrubberThumb').style.left = pct.toFixed(2) + '%';
        document.getElementById('timeReadout').textContent = playTime.toFixed(2) + 's / ' + total.toFixed(2) + 's';
        if (engine) engine.setTime(playTime);
    }

    function stopPlayback() {
        isPlaying = false; if (rafId) cancelAnimationFrame(rafId); rafId = null;
        if (engine) engine.setPlaybackState(false);
        document.getElementById('playIcon').innerHTML = '<polygon points="7 4 20 12 7 20 7 4"></polygon>';
    }

    function togglePlayback() {
        if (isPlaying) { stopPlayback(); return; }
        isPlaying = true; lastFrameTs = performance.now();
        if (engine) engine.setPlaybackState(true);
        document.getElementById('playIcon').innerHTML = '<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>';
        var loop = function (now) {
            if (!isPlaying) return;
            var dt = (now - lastFrameTs) / 1000; lastFrameTs = now;
            playTime += dt; if (playTime >= getSceneTotalDuration()) playTime = 0;
            updateTimelineUI(); rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
    }

    // ============================================================
    // RENDERERS (CAMERAS, GROUPS, KEYFRAMES + REORDER, LAYERS + REORDER, AUTOFRAME TARGET, PRESETS, PROFILE)
    // ============================================================
    function renderCameraStrip() {
        var sc = getScene(), activeCam = getActiveCam(), strip = document.getElementById('cameraStrip'); strip.innerHTML = '';
        sc.cameras.forEach(function (cam) {
            var chip = document.createElement('div');
            chip.className = 'cam-chip' + (cam.id === activeCam.id ? ' active' : '') + (cam.enabled === false ? ' disabled' : '');
            chip.style.borderLeft = '2.5px solid ' + cam.color;
            chip.setAttribute('data-tip', cam.name);
            chip.innerHTML = '<span>' + cam.name + '</span>';
            chip.addEventListener('click', function () {
                sc.activeCameraId = cam.id; sc.selectedKfIds = cam.keyframes.length > 0 ? [cam.keyframes[0].id] : [];
                playTime = 0; stopPlayback(); syncAllUI(); saveState();
            });
            strip.appendChild(chip);
        });
        document.getElementById('camEnabledToggle').checked = activeCam.enabled !== false;
        document.getElementById('sequenceMultiCamToggle').checked = Boolean(sc.sequenceMultiCam);
    }

    function renderGroupsUI() {
        var sc = getScene(), strip = document.getElementById('groupStrip'), insp = document.getElementById('groupInspector'); strip.innerHTML = '';
        if (!sc.groups || sc.groups.length === 0) {
            strip.innerHTML = '<span style="font-size:10px; color:var(--text-3);">' + t('empty_groups') + '</span>';
            insp.style.display = 'none'; return;
        }
        var activeGrp = getActiveGroup();
        sc.groups.forEach(function (g) {
            var count = sc.layers.filter(function (l) { return l.groupId === g.id; }).length;
            var chip = document.createElement('div');
            chip.className = 'group-chip' + (activeGrp && g.id === activeGrp.id ? ' active' : '');
            chip.style.borderLeft = '2.5px solid ' + (g.color || '#a855f7');
            chip.setAttribute('data-tip', state.settings.lang === 'es' ? 'Clic para seleccionar • Doble clic para renombrar' : 'Click to select • Double-click to rename');
            chip.innerHTML = '<span>' + g.name + ' (' + count + ')</span>';
            chip.addEventListener('click', function () { sc.activeGroupId = g.id; renderGroupsUI(); });
            chip.addEventListener('dblclick', function () {
                var nn = prompt(state.settings.lang === 'es' ? 'Nombre del grupo:' : 'Group name:', g.name);
                if (nn && nn.trim()) { g.name = nn.trim(); renderGroupsUI(); engine.render(); saveState(); }
            });
            strip.appendChild(chip);
        });
        if (activeGrp) {
            insp.style.display = 'block';
            document.getElementById('grpX').value = Math.round(activeGrp.x || 0);
            document.getElementById('grpY').value = Math.round(activeGrp.y || 0);
            document.getElementById('grpZ').value = Math.round(activeGrp.z || 0);
            document.getElementById('grpRX').value = Math.round(activeGrp.rx || 0);
            document.getElementById('grpRY').value = Math.round(activeGrp.ry || 0);
            document.getElementById('grpRZ').value = Math.round(activeGrp.rz || 0);
            document.getElementById('grpRandPos').value = Math.round(activeGrp.randPos || 0);
            document.getElementById('grpRandRot').value = Math.round(activeGrp.randRot || 0);
            document.getElementById('grpRandSeed').value = Math.round(activeGrp.randSeed || 1);
            document.getElementById('grpScale').value = Math.round(activeGrp.scale !== undefined ? activeGrp.scale : 100);
            document.getElementById('grpOpacity').value = Math.round(activeGrp.opacity !== undefined ? activeGrp.opacity : 100);
            document.getElementById('grpEffectControlsToggle').checked = activeGrp.addEffectControls !== false;
        }
    }

    function syncRigControls() {
        var r = getActiveCam().rig;
        document.querySelectorAll('[data-rigmode]').forEach(function (btn) { btn.classList.toggle('active', btn.dataset.rigmode === r.mode); });
        document.querySelectorAll('[data-animengine]').forEach(function (btn) { btn.classList.toggle('active', btn.dataset.animengine === (r.animEngine || 'keyframes')); });
        document.querySelectorAll('[data-lyrengine]').forEach(function (btn) { btn.classList.toggle('active', btn.dataset.lyrengine === (state.settings.layerAnimEngine || 'keyframes')); });
        document.getElementById('overlapRow').style.display = r.mode === 'overlapping' ? 'block' : 'none';
        document.getElementById('rigOverlap').value = Math.round(r.overlap * 100);
        document.getElementById('rigFocal').value = r.focalLength;
        document.getElementById('rigReplacePrev').checked = r.replacePrevious !== false;
        document.getElementById('rigShyNulls').checked = r.shyNulls !== false;
        document.getElementById('rigStartPlayhead').checked = Boolean(r.startAtPlayhead);
        document.getElementById('rigDofEnabled').checked = Boolean(r.dofEnabled);
        var dofMode = r.dofMode || 'auto';
        document.querySelectorAll('[data-dofmode]').forEach(function (btn) { btn.classList.toggle('active', btn.dataset.dofmode === dofMode); });
        document.getElementById('dofOffsetRow').style.display = dofMode === 'auto' ? 'block' : 'none';
        document.getElementById('dofManualRow').style.display = dofMode === 'manual' ? 'block' : 'none';
        document.getElementById('rigFocusOffset').value = r.focusOffset || 0;
        document.getElementById('rigManualFocus').value = r.manualFocusDist || 2200;
        document.getElementById('rigAperture').value = r.aperture;
        document.getElementById('rigBlur').value = r.blurLevel;
        document.getElementById('rigShakeEnabled').checked = Boolean(r.shakeEnabled);
        document.getElementById('rigShakeAmp').value = r.shakeAmp;
        document.getElementById('rigShakeFreq').value = r.shakeFreq;
    }

    function updateSelectionBadge() {
        var sc = getScene(), badge = document.getElementById('selectionBadge');
        if (sc.selectedLayerIds.length > 0) {
            badge.textContent = sc.selectedLayerIds.length + ' ' + (sc.selectedLayerIds.length === 1 ? t('lbl_layer_singular') : t('lbl_layer_plural'));
            badge.classList.add('visible');
        } else if (sc.selectedKfIds.length > 0) {
            badge.textContent = sc.selectedKfIds.length + ((sc.selectedKfTarget === 'poi') ? ' POI' : ' KF');
            badge.classList.add('visible');
        } else badge.classList.remove('visible');
    }

    var draggedKfIdx = null;
    var draggedLayerIdx = null;

    function reorderKeyframe(fromIdx, toIdx) {
        var sc = getScene(), cam = getActiveCam();
        if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= cam.keyframes.length || toIdx >= cam.keyframes.length) return;
        var item = cam.keyframes.splice(fromIdx, 1)[0];
        cam.keyframes.splice(toIdx, 0, item);
        cam.keyframes.forEach(function (k, i) {
            if (i === 0) k.duration = 0;
            else if (!k.duration || k.duration < 0.1) k.duration = 2.0;
        });
        var ev = evaluateAndromedaCamera(cam, sc.comp, 0);
        if (ev.segEnds && ev.segEnds[toIdx] !== undefined) playTime = ev.segEnds[toIdx];
        renderKeyframeList();
        updateTimelineUI();
        engine.render();
        saveState();
        showToast(t('msg_kf_moved'), '');
    }

    function reorderLayer(fromIdx, toIdx) {
        var sc = getScene();
        if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= sc.layers.length || toIdx >= sc.layers.length) return;
        var item = sc.layers.splice(fromIdx, 1)[0];
        sc.layers.splice(toIdx, 0, item);
        renderLayerList();
        engine.render();
        saveState();
        showToast(t('msg_layer_moved'), '');
    }

    function getLayerTypeSvg(kind) {
        if (kind === 'text') {
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>';
        }
        if (kind === 'model3d') {
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"></path><path d="M2 17l10 5 10-5"></path><path d="M2 12l10 5 10-5"></path></svg>';
        }
        if (kind === 'image') {
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2.5"></rect><circle cx="8.5" cy="8.5" r="1.6"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>';
        }
        if (kind === 'video') {
            return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2.5"></rect><polygon points="10 9 16 12 10 15 10 9" fill="currentColor" stroke="none"></polygon></svg>';
        }
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2.5"></rect><line x1="3" y1="10" x2="21" y2="10"></line></svg>';
    }

    function renderAutoFrameTargetOptions() {
        var sel = document.getElementById('autoFrameTargetKf');
        if (!sel) return;
        var cam = getActiveCam();
        var prev = sel.value;
        sel.innerHTML = '';

        var optSel = document.createElement('option');
        optSel.value = '__SELECTED__';
        optSel.textContent = t('af_selected_kf');
        sel.appendChild(optSel);

        cam.keyframes.forEach(function (kf, idx) {
            var opt = document.createElement('option');
            opt.value = kf.id;
            opt.textContent = 'K' + (idx + 1) + ': ' + (kf.label || 'KF');
            sel.appendChild(opt);
        });

        var optNew = document.createElement('option');
        optNew.value = '__NEW__';
        optNew.textContent = t('af_new_kf');
        sel.appendChild(optNew);

        if (prev && Array.from(sel.options).some(function (o) { return o.value === prev; })) {
            sel.value = prev;
        } else {
            sel.value = '__SELECTED__';
        }
    }

    function renderKeyframeList() {
        var sc = getScene(), cam = getActiveCam(), list = document.getElementById('kfList'); list.innerHTML = '';
        if (cam.keyframes.length === 0) {
            list.innerHTML = '<div class="empty-state">' + t('empty_kfs') + '</div>';
        } else {
            cam.keyframes.forEach(function (kf, idx) {
                var isSel = sc.selectedKfIds.indexOf(kf.id) !== -1;
                var row = document.createElement('div');
                row.className = 'list-row' + (isSel ? ' selected' : '');
                row.setAttribute('draggable', 'true');
                row.setAttribute('data-tip', t('tip_drag_reorder'));
                row.style.setProperty('--row-accent', cam.color);
                row.innerHTML =
                    '<span class="row-glyph kf">K' + (idx + 1) + '</span>' +
                    '<div class="row-main"><div class="row-title">' + (kf.label || 'KF') + '</div><div class="row-meta">' + Math.round(kf.pos.x) + ', ' + Math.round(kf.pos.y) + ', ' + Math.round(kf.pos.z) + ' • ' + Math.round(kf.focalLength) + 'mm</div></div>' +
                    '<span class="row-drag-dots" aria-hidden="true">⋮⋮</span>';

                row.addEventListener('dragstart', function (e) {
                    e.stopPropagation();
                    draggedKfIdx = idx;
                    row.classList.add('dragging-row');
                    e.dataTransfer.effectAllowed = 'move';
                    try { e.dataTransfer.setData('text/plain', 'kf:' + idx); } catch (err) {}
                });
                row.addEventListener('dragend', function (e) {
                    e.stopPropagation();
                    draggedKfIdx = null;
                    row.classList.remove('dragging-row');
                    list.querySelectorAll('.list-row').forEach(function (r) { r.classList.remove('drop-before', 'drop-after'); });
                });
                row.addEventListener('dragover', function (e) {
                    if (draggedKfIdx === null || draggedKfIdx === idx) return;
                    e.preventDefault();
                    e.stopPropagation();
                    var rect = row.getBoundingClientRect();
                    var before = (e.clientY - rect.top) < rect.height / 2;
                    row.classList.toggle('drop-before', before);
                    row.classList.toggle('drop-after', !before);
                });
                row.addEventListener('dragleave', function () {
                    row.classList.remove('drop-before', 'drop-after');
                });
                row.addEventListener('drop', function (e) {
                    if (draggedKfIdx === null || draggedKfIdx === idx) return;
                    e.preventDefault();
                    e.stopPropagation();
                    var from = draggedKfIdx;
                    var rect = row.getBoundingClientRect();
                    var before = (e.clientY - rect.top) < rect.height / 2;
                    var targetIdx = before ? idx : idx + 1;
                    if (from < targetIdx) targetIdx -= 1;
                    draggedKfIdx = null;
                    reorderKeyframe(from, Math.max(0, Math.min(cam.keyframes.length - 1, targetIdx)));
                });

                row.addEventListener('click', function (e) {
                    sc.selectedLayerIds = [];
                    if (e.shiftKey) { var i = sc.selectedKfIds.indexOf(kf.id); if (i === -1) sc.selectedKfIds.push(kf.id); else sc.selectedKfIds.splice(i, 1); }
                    else sc.selectedKfIds = [kf.id];
                    var ev = evaluateAndromedaCamera(cam, sc.comp, 0);
                    if (ev.segEnds && ev.segEnds[idx] !== undefined) { playTime = ev.segEnds[idx]; updateTimelineUI(); }
                    renderKeyframeList(); renderLayerList(); updateSelectionBadge(); engine.render();
                });
                list.appendChild(row);
            });
        }
        var insp = document.getElementById('kfInspector');
        if (sc.selectedKfIds.length > 0) {
            var fk = cam.keyframes.find(function (k) { return k.id === sc.selectedKfIds[0]; });
            if (fk) {
                insp.style.display = 'block';
                document.getElementById('kfInspectorTitle').textContent = sc.selectedKfIds.length > 1 ? (sc.selectedKfIds.length + ' KFs') : (fk.label || 'KF');
                document.querySelectorAll('[data-gizmotarget]').forEach(function (b) { b.classList.toggle('active', b.dataset.gizmotarget === (sc.selectedKfTarget || 'pos')); });
                document.getElementById('kfPosX').value = Math.round(fk.pos.x); document.getElementById('kfPosY').value = Math.round(fk.pos.y); document.getElementById('kfPosZ').value = Math.round(fk.pos.z);
                document.getElementById('kfPoiX').value = Math.round(fk.poi.x); document.getElementById('kfPoiY').value = Math.round(fk.poi.y); document.getElementById('kfPoiZ').value = Math.round(fk.poi.z);
                document.getElementById('kfRotX').value = Number(fk.rotX || 0); document.getElementById('kfRotY').value = Number(fk.rotY || 0); document.getElementById('kfRoll').value = Number(fk.roll || 0);
                document.getElementById('kfDur').value = fk.duration; document.getElementById('kfEase').value = fk.ease; document.getElementById('kfFocal').value = fk.focalLength;
                document.getElementById('customPoiX').value = Math.round(fk.poi.x); document.getElementById('customPoiY').value = Math.round(fk.poi.y); document.getElementById('customPoiZ').value = Math.round(fk.poi.z);
                if (curveEd) curveEd.setCurve(fk.curve || [0.65, 0, 0.35, 1]);
            }
        } else insp.style.display = 'none';
        renderScrubberTicks();
        renderAutoFrameTargetOptions();
    }

    function renderLayerList() {
        var sc = getScene(), list = document.getElementById('layerList'); list.innerHTML = '';
        document.getElementById('spaceStepX').value = sc.space3D.stepX;
        document.getElementById('spaceStepY').value = sc.space3D.stepY;
        document.getElementById('spaceStepZ').value = sc.space3D.stepZ;
        document.getElementById('spaceGridCols').value = sc.space3D.gridCols || 0;
        document.getElementById('spaceCompScale').checked = Boolean(sc.space3D.compensateScale);
        document.getElementById('spaceAutoOrient').checked = Boolean(sc.space3D.autoOrientLayers);

        if (sc.layers.length === 0) {
            list.innerHTML = '<div class="empty-state">' + t('empty_layers') + '</div>';
        } else {
            sc.layers.forEach(function (lyr, idx) {
                var isSel = sc.selectedLayerIds.indexOf(lyr.id) !== -1;
                var grp = sc.groups.find(function (g) { return g.id === lyr.groupId; });
                var grpTag = grp ? (' • ' + grp.name) : '';
                var row = document.createElement('div');
                row.className = 'list-row' + (isSel ? ' selected' : '');
                row.setAttribute('draggable', 'true');
                row.setAttribute('data-tip', t('tip_drag_reorder'));
                row.style.setProperty('--row-accent', lyr.color || '#64748b');
                row.innerHTML =
                    '<span class="row-glyph">' + getLayerTypeSvg(lyr.kind) + '</span>' +
                    '<div class="row-main"><div class="row-title">' + lyr.name + '</div><div class="row-meta">' + Math.round(lyr.x) + ', ' + Math.round(lyr.y) + ', ' + Math.round(lyr.z) + grpTag + '</div></div>' +
                    '<span class="row-drag-dots" aria-hidden="true">⋮⋮</span>';

                row.addEventListener('dragstart', function (e) {
                    e.stopPropagation();
                    draggedLayerIdx = idx;
                    row.classList.add('dragging-row');
                    e.dataTransfer.effectAllowed = 'move';
                    try { e.dataTransfer.setData('text/plain', 'lyr:' + idx); } catch (err) {}
                });
                row.addEventListener('dragend', function (e) {
                    e.stopPropagation();
                    draggedLayerIdx = null;
                    row.classList.remove('dragging-row');
                    list.querySelectorAll('.list-row').forEach(function (r) { r.classList.remove('drop-before', 'drop-after'); });
                });
                row.addEventListener('dragover', function (e) {
                    if (draggedLayerIdx === null || draggedLayerIdx === idx) return;
                    e.preventDefault();
                    e.stopPropagation();
                    var rect = row.getBoundingClientRect();
                    var before = (e.clientY - rect.top) < rect.height / 2;
                    row.classList.toggle('drop-before', before);
                    row.classList.toggle('drop-after', !before);
                });
                row.addEventListener('dragleave', function () {
                    row.classList.remove('drop-before', 'drop-after');
                });
                row.addEventListener('drop', function (e) {
                    if (draggedLayerIdx === null || draggedLayerIdx === idx) return;
                    e.preventDefault();
                    e.stopPropagation();
                    var from = draggedLayerIdx;
                    var rect = row.getBoundingClientRect();
                    var before = (e.clientY - rect.top) < rect.height / 2;
                    var targetIdx = before ? idx : idx + 1;
                    if (from < targetIdx) targetIdx -= 1;
                    draggedLayerIdx = null;
                    reorderLayer(from, Math.max(0, Math.min(sc.layers.length - 1, targetIdx)));
                });

                row.addEventListener('click', function (e) {
                    sc.selectedKfIds = [];
                    if (e.shiftKey) { var i = sc.selectedLayerIds.indexOf(lyr.id); if (i === -1) sc.selectedLayerIds.push(lyr.id); else sc.selectedLayerIds.splice(i, 1); }
                    else sc.selectedLayerIds = [lyr.id];
                    renderLayerList(); renderKeyframeList(); updateSelectionBadge(); engine.render();
                });
                list.appendChild(row);
            });
        }
        var insp = document.getElementById('layerInspector');
        if (sc.selectedLayerIds.length > 0) {
            var first = sc.layers.find(function (l) { return l.id === sc.selectedLayerIds[0]; });
            if (first) {
                insp.style.display = 'block';
                document.getElementById('layerInspectorTitle').textContent = sc.selectedLayerIds.length > 1 ? (sc.selectedLayerIds.length + ' ' + t('lbl_layer_plural')) : first.name;
                document.getElementById('lyrX').value = Math.round(first.x); document.getElementById('lyrY').value = Math.round(first.y); document.getElementById('lyrZ').value = Math.round(first.z);
                document.getElementById('lyrRX').value = Math.round(first.rx || 0); document.getElementById('lyrRY').value = Math.round(first.ry || 0); document.getElementById('lyrRZ').value = Math.round(first.rz || 0);
                document.getElementById('lyrSX').value = Math.round(first.scaleX || 100); document.getElementById('lyrSY').value = Math.round(first.scaleY || 100);
                document.getElementById('lyrOp').value = Math.round(typeof first.opacity === 'number' ? first.opacity : 100);
                document.getElementById('uniformScaleLockBtn').classList.toggle('locked', state.settings.uniformScale !== false);
            }
        } else insp.style.display = 'none';
        renderFocusLayerTools();
    }

    function renderFocusLayerTools() {
        var sc = getScene();
        var strip = document.getElementById('focusLayerStrip');
        var selA = document.getElementById('rackLayerA');
        var selB = document.getElementById('rackLayerB');
        if (strip) {
            strip.innerHTML = '';
            if (sc.layers.length === 0) {
                strip.innerHTML = '<span style="font-size:10px; color:var(--text-3);">' + t('empty_focus_layers') + '</span>';
            } else {
                sc.layers.forEach(function (l) {
                    var pill = document.createElement('button');
                    var isSel = sc.selectedLayerIds.indexOf(l.id) !== -1;
                    pill.className = 'mini-pill' + (isSel ? ' active' : '');
                    pill.textContent = l.name;
                    pill.setAttribute('data-tip', (state.settings.lang === 'es' ? 'Seleccionar y enfocar: ' : 'Select & focus: ') + l.name);
                    pill.addEventListener('click', function () {
                        sc.selectedLayerIds = [l.id];
                        sc.selectedKfIds = [];
                        renderLayerList();
                        applyLiveFocusPreview();
                    });
                    strip.appendChild(pill);
                });
            }
        }
        if (selA && selB) {
            var prevA = selA.value, prevB = selB.value;
            selA.innerHTML = ''; selB.innerHTML = '';
            sc.layers.forEach(function (l) {
                var o1 = document.createElement('option'); o1.value = l.id; o1.textContent = 'A: ' + l.name; selA.appendChild(o1);
                var o2 = document.createElement('option'); o2.value = l.id; o2.textContent = 'B: ' + l.name; selB.appendChild(o2);
            });
            if (prevA && sc.layers.some(function (l) { return l.id === prevA; })) selA.value = prevA;
            if (prevB && sc.layers.some(function (l) { return l.id === prevB; })) selB.value = prevB;
            else if (sc.layers.length > 1) selB.value = sc.layers[1].id;
        }
    }

    function translateCategory(cat) {
        var map = {
            'Personalizado': 'cat_custom',
            'Documental': 'cat_doc',
            'Cinematográfico': 'cat_cine',
            'Mograph': 'cat_mograph',
            'Producto': 'cat_product',
            'Acción': 'cat_action',
            'Transición': 'cat_transition'
        };
        return map[cat] ? t(map[cat]) : (cat || 'Pro');
    }

    function renderPresets() {
        var grid = document.getElementById('presetGrid'), filter = document.getElementById('presetFilterCat').value;
        var all = (window.ANDROMEDA_BUILTIN_PRESETS || []).concat(state.userPresets || []);
        var filtered = all.filter(function (p) {
            if (filter === 'ALL') return true;
            if (filter === 'Personalizado') return !p.builtin;
            return p.category === filter;
        });
        grid.innerHTML = '';
        if (filtered.length === 0) { grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">' + t('empty_presets') + '</div>'; return; }

        filtered.forEach(function (p) {
            var card = document.createElement('div'); card.className = 'preset-card';
            var hasSavedImg = Boolean(p.previewStatic || p.previewMedia);
            var thumbWrap = document.createElement('div'); thumbWrap.className = 'preset-thumb-wrap';

            if (hasSavedImg) {
                var staticSrc = p.previewStatic || p.previewMedia, gifSrc = p.previewGif || (p.previewType === 'gif' ? p.previewMedia : null);
                var img = document.createElement('img'); img.src = staticSrc; img.alt = p.name; thumbWrap.appendChild(img);
                var badge = document.createElement('span'); badge.className = 'preset-media-badge'; badge.textContent = gifSrc ? 'GIF' : 'IMG'; thumbWrap.appendChild(badge);
                if (gifSrc) {
                    var hint = document.createElement('span'); hint.className = 'preset-hover-hint'; hint.textContent = '▶ HOVER'; thumbWrap.appendChild(hint);
                    card.addEventListener('mouseenter', function () { img.src = gifSrc; });
                    card.addEventListener('mouseleave', function () { img.src = staticSrc; });
                }
            } else {
                var miniCanvas = document.createElement('canvas'); miniCanvas.width = 220; miniCanvas.height = 124; thumbWrap.appendChild(miniCanvas);
                var hint2 = document.createElement('span'); hint2.className = 'preset-hover-hint'; hint2.textContent = '▶ HOVER'; thumbWrap.appendChild(hint2);
                AndromedaEngine3D.drawPresetMiniFrame(miniCanvas, p, 0.35, state.settings.accent);
                var hoverRaf = null, hoverStart = 0;
                card.addEventListener('mouseenter', function () {
                    hoverStart = performance.now();
                    var tick = function (now) {
                        AndromedaEngine3D.drawPresetMiniFrame(miniCanvas, p, ((now - hoverStart) % 2400) / 2400, state.settings.accent);
                        hoverRaf = requestAnimationFrame(tick);
                    };
                    hoverRaf = requestAnimationFrame(tick);
                });
                card.addEventListener('mouseleave', function () {
                    if (hoverRaf) cancelAnimationFrame(hoverRaf); hoverRaf = null;
                    AndromedaEngine3D.drawPresetMiniFrame(miniCanvas, p, 0.35, state.settings.accent);
                });
            }
            card.appendChild(thumbWrap);
            var body = document.createElement('div');
            body.innerHTML =
                '<div class="preset-top"><div class="preset-name">' + p.name + '</div><span class="preset-tag">' + translateCategory(p.category) + '</span></div>' +
                '<div class="preset-actions"><button class="btn btn-sm btn-primary btn-pill" style="flex:1;" data-load="' + p.id + '" data-tip="' + (p.description || p.name) + '">' + t('btn_load') + '</button>' +
                (!p.builtin ? '<button class="icon-btn danger" data-del="' + p.id + '" data-tip="' + (state.settings.lang === 'es' ? 'Eliminar preset' : 'Delete preset') + '">&times;</button>' : '') + '</div>';
            card.appendChild(body);
            card.querySelector('[data-load]').addEventListener('click', function () { applyPresetToScene(p); });
            var delBtn = card.querySelector('[data-del]');
            if (delBtn) delBtn.addEventListener('click', function () {
                state.userPresets = state.userPresets.filter(function (up) { return up.id !== p.id; });
                saveState(); renderPresets(); renderProfile(); showToast(t('msg_preset_deleted'), '');
            });
            grid.appendChild(card);
        });
    }

    function applyPresetToScene(preset) {
        var sc = getScene(), cam = getActiveCam();
        if (preset.cameras && Array.isArray(preset.cameras) && preset.cameras.length > 0) {
            sc.cameras = deepClone(preset.cameras); sc.activeCameraId = sc.cameras[0].id;
            sc.selectedKfIds = sc.cameras[0].keyframes.length > 0 ? [sc.cameras[0].keyframes[0].id] : [];
        } else {
            if (preset.rig) cam.rig = Object.assign(cam.rig, deepClone(preset.rig));
            if (preset.keyframes && preset.keyframes.length > 0) {
                cam.keyframes = deepClone(preset.keyframes).map(function (k) {
                    k.id = uid('kf'); k.rotX = k.rotX || 0; k.rotY = k.rotY || 0; k.curve = k.curve || [0.65, 0, 0.35, 1]; return k;
                });
                sc.selectedKfIds = [cam.keyframes[0].id];
            }
        }
        if (preset.space3D) sc.space3D = Object.assign(sc.space3D, deepClone(preset.space3D));
        if (preset.includeLayers && Array.isArray(preset.layers) && preset.layers.length > 0) {
            sc.layers = deepClone(preset.layers).map(function (l) { l.id = uid('lyr'); return l; });
            sc.selectedLayerIds = []; preloadSceneLayerAssets(sc);
        }
        playTime = 0; syncAllUI(); saveState(); showToast(t('msg_preset_loaded') + ': ' + preset.name, 'success');
    }

    function formatSyncClock(isoStr) {
        if (!isoStr) return '';
        try {
            var d = new Date(isoStr);
            var hh = String(d.getHours()).padStart(2, '0');
            var mm = String(d.getMinutes()).padStart(2, '0');
            return hh + ':' + mm;
        } catch (e) { return ''; }
    }

    function renderProfile() {
        var s = state.settings;
        var cloud = s.cloudAuth && s.cloudAuth.userId ? s.cloudAuth : null;
        var avatarEl = document.getElementById('profileAvatar');
        var roleBadge = document.getElementById('discordRoleBadge');

        if (cloud && cloud.avatarUrl) {
            avatarEl.innerHTML = '<img src="' + cloud.avatarUrl + '" alt="Discord Avatar" />';
        } else {
            avatarEl.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>';
        }

        if (cloud) {
            document.getElementById('profileDisplayName').textContent = cloud.displayName || cloud.discordHandle || 'Discord User';
            document.getElementById('profileDisplayHandle').textContent = '@' + (cloud.discordHandle || 'discord');
            if (cloud.discordRole) {
                roleBadge.style.display = 'inline-flex';
                roleBadge.textContent = cloud.discordRole;
            } else {
                roleBadge.style.display = 'inline-flex';
                roleBadge.textContent = 'Andromeda Member';
            }
        } else {
            document.getElementById('profileDisplayName').textContent = t('prof_local_user');
            document.getElementById('profileDisplayHandle').textContent = t('prof_discord_hint');
            roleBadge.style.display = 'none';
        }

        document.getElementById('licenseKeyInput').value = s.licenseKey || '';
        document.getElementById('machineIdLabel').textContent = 'ID: ' + (s.machineId || 'local');

        var modePill = document.getElementById('accountModePill');
        var recBadge = document.getElementById('discordRecBadge');
        var signedOutEl = document.getElementById('discordSignedOutBlock');
        var signedInEl = document.getElementById('discordSignedInBlock');
        var syncPill = document.getElementById('cloudSyncStatusPill');
        var setCloudBadge = document.getElementById('settingsCloudBadge');

        if (cloud) {
            modePill.textContent = t('acc_mode_cloud');
            modePill.className = 'account-mode-pill cloud';
            recBadge.style.display = 'none';
            signedOutEl.style.display = 'none';
            signedInEl.style.display = 'block';
            document.getElementById('discordHandleLabel').textContent = '@' + (cloud.discordHandle || cloud.displayName || 'Discord') + (cloud.discordRole ? (' • ' + cloud.discordRole) : '');
            var clk = formatSyncClock(s.lastCloudSync);
            document.getElementById('discordLastSyncLabel').textContent = clk ? (t('lbl_cloud_active') + ' • ' + clk) : t('lbl_cloud_active');
            syncPill.style.display = 'inline-flex';
            syncPill.textContent = clk ? ('☁ ' + clk) : '☁ Cloud';
            if (setCloudBadge) setCloudBadge.textContent = clk ? ('☁ ' + clk) : t('acc_mode_cloud');
        } else {
            modePill.textContent = t('acc_mode_local');
            modePill.className = 'account-mode-pill local';
            recBadge.style.display = 'inline-flex';
            signedOutEl.style.display = 'block';
            signedInEl.style.display = 'none';
            syncPill.style.display = 'none';
            if (setCloudBadge) setCloudBadge.textContent = t('acc_mode_local');
        }

        var isVer = isLicenseUnlocked();
        var badge = document.getElementById('licenseBadge');
        var licCard = document.getElementById('gumroadLicenseCard');
        var licTag = document.getElementById('licenseStatusTag');
        var licMeta = document.getElementById('licenseVerifiedMeta');

        if (isVer) {
            badge.textContent = t('prof_license_active');
            badge.className = 'license-pill';
            licCard.classList.add('is-verified');
            licTag.textContent = t('lic_tag_verified');
            licTag.className = 'license-status-tag verified';
            licMeta.style.display = 'flex';
            var tierTxt = s.licenseTier || (s.licenseMaxDevices === 5 ? 'Studio (5 Devices)' : 'Personal (2 Devices)');
            var seatTxt = (s.licenseActiveDevices || 1) + '/' + (s.licenseMaxDevices || 2) + ' ' + t('lbl_devices');
            document.getElementById('licenseBuyerEmail').textContent = (s.licenseEmail || 'Gumroad Pro') + ' • ' + seatTxt;
            document.getElementById('licenseActivatedDate').textContent = tierTxt + (s.licenseActivatedAt ? (' • ' + String(s.licenseActivatedAt).slice(0, 10)) : '');
        } else {
            badge.textContent = t('prof_no_license');
            badge.className = 'license-pill unverified';
            licCard.classList.remove('is-verified');
            licTag.textContent = t('lic_tag_unverified');
            licTag.className = 'license-status-tag';
            licMeta.style.display = 'none';
        }

        document.getElementById('statScenes').textContent = state.scenes.length;
        document.getElementById('statCams').textContent = state.scenes.reduce(function (a, sc) { return a + sc.cameras.length; }, 0);
        document.getElementById('statPresets').textContent = state.userPresets.length;
        enforceLicenseGate();
    }

    function startDiscordSignInFlow(fromWelcome) {
        if (!window.ProtonCloud) return;
        var vCheck = window.ProtonCloud.validateSupabaseConfig();
        if (!vCheck.ok) {
            showToast(vCheck.error, 'error');
            return;
        }
        showToast(t('msg_opening_discord'), '');
        window.ProtonCloud.signInWithDiscord(function (authUrl) {
            return cs.openURLInDefaultBrowser(authUrl);
        }, function (res) {
            if (!res || !res.ok) {
                showToast((res && res.error) ? res.error : 'Discord sign-in failed', 'error');
                return;
            }
            state.settings.cloudAuth = {
                userId: res.user.id,
                discordId: res.user.discordId || '',
                email: res.user.email || '',
                displayName: res.user.displayName || '',
                discordHandle: res.user.discordHandle || '',
                avatarUrl: res.user.avatarUrl || '',
                discordRole: res.user.discordRole || '',
                inDiscordServer: Boolean(res.user.inDiscordServer),
                discordRoleIds: res.user.discordRoleIds || [],
                accessToken: res.session.accessToken,
                refreshToken: res.session.refreshToken,
                providerToken: res.session.providerToken || '',
                expiresAt: res.session.expiresAt
            };
            saveState();
            renderProfile();
            showToast(t('msg_discord_connected'), 'success');

            if (res.user.discordId) {
                window.ProtonCloud.linkDiscordToSeats(
                    res.user.discordId,
                    state.settings.licenseKey || null,
                    state.settings.machineId || null
                );
                if (res.session.providerToken) {
                    window.ProtonCloud.enqueueBotAction(state.settings.cloudAuth, 'join_server', {
                        access_token: res.session.providerToken
                    });
                }
                window.ProtonCloud.enqueueBotAction(state.settings.cloudAuth, 'sync_roles', {
                    plugin_id: PLUGIN_ID
                });
            }

            // Pull cloud config & REPLACE local Proton settings/presets cleanly (zero duplicates!)
            window.ProtonCloud.pullCloudConfig(state.settings.cloudAuth, function (pullRes) {
                if (pullRes && pullRes.ok && pullRes.row) {
                    var replaced = applyCloudRowToState(pullRes.row);
                    sanitizeWorkspaceState();
                    saveState();
                    applyThemeSettings();
                    syncAllUI();
                    if (replaced) showToast(t('msg_cloud_restored'), 'success');
                    // Re-verify restored license silently against Gumroad if present
                    if (state.settings.licenseKey && state.settings.licenseVerified && window.ProtonCloud.isGumroadConfigured()) {
                        runGumroadVerification(true, false);
                    }
                }
                if (fromWelcome && isLicenseUnlocked()) {
                    state.settings.welcomeSeenV1 = true;
                    saveState();
                    var wlc = document.getElementById('welcomeOverlay');
                    if (wlc) wlc.classList.remove('visible');
                }
                enforceLicenseGate();
            });
        });
    }

    function saveConfigToCloud() {
        if (!window.ProtonCloud) return;
        if (!state.settings.cloudAuth || !state.settings.cloudAuth.userId) {
            showToast(t('msg_sign_in_first'), 'error');
            return;
        }
        var b1 = document.getElementById('cloudSyncNowBtn');
        var b2 = document.getElementById('settingsSaveCloudBtn');
        if (b1) b1.disabled = true;
        if (b2) b2.disabled = true;

        window.ProtonCloud.pushCloudConfig(
            state.settings.cloudAuth,
            buildSharedAccountObject(),
            buildCloudPluginPayload(),
            function (res) {
                if (b1) b1.disabled = false;
                if (b2) b2.disabled = false;
                if (res && res.ok) {
                    state.settings.lastCloudSync = res.syncedAt || new Date().toISOString();
                    saveState();
                    renderProfile();
                    showToast(t('msg_cloud_synced'), 'success');
                } else {
                    showToast(t('msg_cloud_sync_err') + (res && res.error ? (': ' + res.error) : ''), 'error');
                }
            }
        );
    }

    function loadConfigFromCloud() {
        if (!window.ProtonCloud) return;
        if (!state.settings.cloudAuth || !state.settings.cloudAuth.userId) {
            showToast(t('msg_sign_in_first'), 'error');
            return;
        }
        var b1 = document.getElementById('cloudPullNowBtn');
        var b2 = document.getElementById('settingsLoadCloudBtn');
        if (b1) b1.disabled = true;
        if (b2) b2.disabled = true;

        window.ProtonCloud.pullCloudConfig(state.settings.cloudAuth, function (pullRes) {
            if (b1) b1.disabled = false;
            if (b2) b2.disabled = false;
            if (pullRes && pullRes.ok && pullRes.row) {
                var replaced = applyCloudRowToState(pullRes.row);
                sanitizeWorkspaceState();
                saveState();
                applyThemeSettings();
                syncAllUI();
                showToast(replaced ? t('msg_cloud_restored') : t('msg_cloud_empty'), replaced ? 'success' : '');
            } else {
                showToast(t('msg_cloud_empty'), '');
            }
        });
    }

    function refreshDiscordRoleNow() {
        if (!window.ProtonCloud || !state.settings.cloudAuth) return;
        var pt = state.settings.cloudAuth.providerToken;
        if (!pt) {
            // Re-run OAuth to obtain a fresh Discord provider token with server member role
            startDiscordSignInFlow(false);
            return;
        }
        window.ProtonCloud.fetchDiscordServerRole(pt, function (r) {
            if (r && r.ok) {
                state.settings.cloudAuth.discordRole = r.roleName || 'Andromeda Member';
                state.settings.cloudAuth.inDiscordServer = Boolean(r.inServer);
                state.settings.cloudAuth.discordRoleIds = r.roleIds || [];
                saveState();
                renderProfile();
                showToast(t('msg_role_refreshed') + ': ' + state.settings.cloudAuth.discordRole, 'success');
            } else {
                startDiscordSignInFlow(false);
            }
        });
    }

    function setLicenseFeedback(fromWelcome, msg, type) {
        var el = document.getElementById(fromWelcome ? 'welcomeLicenseMsg' : 'profileLicenseMsg');
        if (!el) return;
        if (!msg) {
            el.textContent = '';
            el.className = 'license-feedback-msg';
            return;
        }
        el.textContent = msg;
        el.className = 'license-feedback-msg show ' + (type || 'error');
    }

    function runGumroadVerification(silent, fromWelcome) {
        if (!window.ProtonCloud) return;
        var input = fromWelcome ? document.getElementById('welcomeLicenseInput') : document.getElementById('licenseKeyInput');
        var btn = fromWelcome ? document.getElementById('welcomeVerifyKeyBtn') : document.getElementById('verifyLicenseBtn');
        var key = silent ? (state.settings.licenseKey || '').trim() : (input ? input.value.trim() : '');
        if (!silent) setLicenseFeedback(fromWelcome, '', '');
        if (!key) {
            if (!silent) {
                setLicenseFeedback(fromWelcome, t('msg_enter_key_unlock'), 'error');
                showToast(t('msg_enter_key_unlock'), 'error');
            }
            return;
        }
        if (!silent && btn) {
            btn.disabled = true;
            btn.textContent = t('btn_verifying');
        }
        var mid = (window.ProtonCloud && window.ProtonCloud.getStableMachineId) ? window.ProtonCloud.getStableMachineId(state.settings.machineId) : state.settings.machineId;
        state.settings.machineId = mid;
        window.ProtonCloud.verifyGumroadLicense(key, !silent, mid, { discordId: (state.settings.cloudAuth && state.settings.cloudAuth.discordId) || '' }, function (res) {
            if (!silent && btn) {
                btn.disabled = false;
                btn.textContent = t('btn_verify_license');
            }
            if (res && res.ok) {
                state.settings.licenseKey = res.licenseKey;
                state.settings.licenseVerified = true;
                state.settings.licenseEmail = res.email || state.settings.licenseEmail || '';
                state.settings.licenseActivatedAt = res.verifiedAt || new Date().toISOString();
                state.settings.licenseTier = res.tierName || '';
                state.settings.licenseMaxDevices = res.maxDevices || 2;
                state.settings.licenseActiveDevices = res.activeDevices || 1;
                saveState();
                renderProfile();
                if (!silent) {
                    var okMsg = t('msg_license_verified') + ' (' + state.settings.licenseActiveDevices + '/' + state.settings.licenseMaxDevices + ' ' + t('lbl_devices') + ')';
                    setLicenseFeedback(fromWelcome, okMsg, 'success');
                    showToast(okMsg, 'success');
                }
                // If user is signed in with Discord, link seat, sync Discord Pro role & save to cloud
                if (state.settings.cloudAuth && state.settings.cloudAuth.discordId) {
                    window.ProtonCloud.linkDiscordToSeats(
                        state.settings.cloudAuth.discordId,
                        res.licenseKey,
                        state.settings.machineId
                    );
                    window.ProtonCloud.enqueueBotAction(state.settings.cloudAuth, 'sync_roles', {
                        plugin_id: PLUGIN_ID,
                        tier_name: res.tierName || ''
                    });
                }
                if (!silent && state.settings.cloudAuth && state.settings.cloudAuth.userId) {
                    saveConfigToCloud();
                }
            } else {
                if (res && (res.code === 'INVALID' || res.code === 'REVOKED' || res.code === 'EXPIRED' || res.code === 'SEAT_LIMIT')) {
                    state.settings.licenseVerified = false;
                    saveState();
                    renderProfile();
                }
                if (!silent) {
                    var wb = document.getElementById('welcomeLicenseBox');
                    if (wb && fromWelcome) {
                        wb.classList.remove('shake-error');
                        void wb.offsetWidth;
                        wb.classList.add('shake-error');
                    }
                    var errTxt = (res && res.error) ? res.error : 'License verification failed';
                    setLicenseFeedback(fromWelcome, errTxt, 'error');
                    showToast(errTxt, 'error');
                }
            }
        });
    }

    function checkForPluginUpdates() {
        if (!window.ProtonCloud || !window.ProtonCloud.checkPluginUpdate) return;
        window.ProtonCloud.checkPluginUpdate(function (res) {
            var btn = document.getElementById('updateAlertBtn');
            if (!btn) return;
            if (res && res.hasUpdate) {
                updateDownloadUrl = res.downloadUrl || CFG.UPDATE_DOWNLOAD_URL || GUMROAD_LIBRARY_URL;
                btn.style.display = 'flex';
                var tipTxt = (state.settings.lang === 'es')
                    ? ('¡Nueva actualización v' + res.latestVersion + ' disponible! Clic para descargar en Gumroad Library')
                    : ('New update v' + res.latestVersion + ' available! Click to download from Gumroad Library');
                btn.setAttribute('data-tip', tipTxt);
            } else {
                btn.style.display = 'none';
            }
        });
    }

    function updateCompInputs() {
        var c = getScene().comp;
        document.getElementById('compWidthInput').value = c.width;
        document.getElementById('compHeightInput').value = c.height;
        document.getElementById('compFpsInput').value = Math.round(c.frameRate || 30);
    }

    // ============================================================
    // FULL SAAS THEME ENGINE (INDEPENDENT COLOR THEMES VS NAV LAYOUT)
    // ============================================================
    var THEME_PRESETS = {
        proton:   { bg0: '#050814', cardRgb: '12, 17, 30', elevRgb: '19, 27, 46', accent: '#38bdf8', accent2: '#a855f7' },
        mufi:     { bg0: '#06040a', cardRgb: '15, 11, 22', elevRgb: '24, 18, 36', accent: '#9333ea', accent2: '#f97316' },
        meetai:   { bg0: '#08050d', cardRgb: '16, 10, 23', elevRgb: '27, 16, 38', accent: '#d946ef', accent2: '#ec4899' },
        sapphire: { bg0: '#0e0d18', cardRgb: '20, 19, 32', elevRgb: '28, 26, 44', accent: '#8b5cf6', accent2: '#38bdf8' },
        aaru:     { bg0: '#060a14', cardRgb: '11, 16, 28', elevRgb: '18, 25, 42', accent: '#38bdf8', accent2: '#f97316' },
        quantix:  { bg0: '#0b0d11', cardRgb: '17, 19, 24', elevRgb: '24, 27, 34', accent: '#38bdf8', accent2: '#818cf8' },
        quantixpro: { bg0: '#08090c', cardRgb: '14, 16, 22', elevRgb: '21, 23, 31', accent: '#818cf8', accent2: '#6366f1' }
    };

    function hexToRgbTuple(hex) {
        var c = (hex || '#38bdf8').replace('#', '');
        if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
        var n = parseInt(c, 16);
        return isNaN(n) ? '56, 189, 248' : (((n >> 16) & 255) + ', ' + ((n >> 8) & 255) + ', ' + (n & 255));
    }

    function applyThemeSettings() {
        var s = state.settings;
        var themeId = s.theme || 'proton';
        var tp = THEME_PRESETS[themeId] || THEME_PRESETS.proton;
        var accent = s.accent || tp.accent;
        var accent2 = s.accent2 || tp.accent2;
        var scale = Math.max(85, Math.min(120, Number(s.guiScale) || 100));
        var glowPct = Math.max(0, Math.min(100, s.glowIntensity !== undefined ? Number(s.glowIntensity) : 55));
        var radius = Math.max(4, Math.min(18, s.uiRadius !== undefined ? Number(s.uiRadius) : 12));
        var cardAlpha = Math.max(45, Math.min(96, s.cardOpacity !== undefined ? Number(s.cardOpacity) : 78));
        var navLayout = s.navLayout || 'left';
        var fontId = s.font || 'coolvetica';
        var surfaceId = s.surface || 'glass';

        var root = document.documentElement;
        document.body.setAttribute('data-theme', themeId);
        document.body.setAttribute('data-font', fontId);
        var FONT_STACKS = {
            coolvetica: "'Coolvetica', 'Coolvetica Rg', 'Arial Narrow', 'Helvetica Neue', sans-serif",
            space: "'Space Grotesk', 'Segoe UI', system-ui, sans-serif",
            jakarta: "'Plus Jakarta Sans', 'Calibri', 'Segoe UI', sans-serif",
            outfit: "'Outfit', 'Century Gothic', 'Trebuchet MS', sans-serif",
            sora: "'Sora', 'Verdana', 'Segoe UI', sans-serif",
            syne: "'Syne', 'Impact', 'Arial Black', sans-serif",
            dm: "'DM Sans', 'Tahoma', 'Segoe UI', sans-serif"
        };
        root.style.setProperty('--font-sans', FONT_STACKS[fontId] || FONT_STACKS.coolvetica);
        document.body.setAttribute('data-surface', surfaceId);
        root.style.setProperty('--bg-0', tp.bg0);
        root.style.setProperty('--bg-card-rgb', tp.cardRgb);
        root.style.setProperty('--bg-elev-rgb', tp.elevRgb);
        root.style.setProperty('--accent', accent);
        root.style.setProperty('--accent-rgb', hexToRgbTuple(accent));
        root.style.setProperty('--accent-2', accent2);
        root.style.setProperty('--accent-2-rgb', hexToRgbTuple(accent2));
        root.style.setProperty('--glow-opacity', (glowPct / 100 * 0.44).toFixed(3));
        root.style.setProperty('--ui-radius', radius + 'px');
        root.style.setProperty('--card-alpha', (cardAlpha / 100).toFixed(2));
        root.style.setProperty('--dot-opacity', s.stardust !== false ? '0.16' : '0');

        document.body.style.zoom = '';
        root.style.setProperty('--ui-scale', (scale / 100).toFixed(3));
        root.style.setProperty('--ui-font-base', ((12 * scale) / 100).toFixed(2) + 'px');

        document.body.classList.toggle('density-compact', Boolean(s.compact));
        document.body.classList.toggle('no-sweep', s.lightSweep === false);
        document.body.classList.toggle('no-anim', s.uiAnim === false);
        document.body.classList.toggle('rail-expanded', navLayout === 'expanded');
        document.body.classList.toggle('rail-right', navLayout === 'right');
        document.body.classList.toggle('nav-top', navLayout === 'top');

        document.getElementById('hudTelemetry').classList.toggle('hidden', s.showHudTele === false);

        document.getElementById('fontFamilySelect').value = fontId;
        document.getElementById('cardSurfaceSelect').value = surfaceId;
        document.getElementById('accentColor1').value = accent;
        document.getElementById('accentColor2').value = accent2;
        document.getElementById('guiScaleSlider').value = scale;
        document.getElementById('guiScaleVal').textContent = scale + '%';
        document.getElementById('glowIntensitySlider').value = glowPct;
        document.getElementById('glowIntensityVal').textContent = glowPct + '%';
        document.getElementById('uiRadiusSlider').value = radius;
        document.getElementById('uiRadiusVal').textContent = radius + 'px';
        document.getElementById('cardOpacitySlider').value = cardAlpha;
        document.getElementById('cardOpacityVal').textContent = cardAlpha + '%';

        document.getElementById('uiAnimToggle').checked = s.uiAnim !== false;
        document.getElementById('stardustToggle').checked = s.stardust !== false;
        
        document.getElementById('hudTeleToggle').checked = s.showHudTele !== false;
        document.getElementById('safeGuidesToggle').checked = s.showSafeGuides !== false;
        document.getElementById('compactDensityToggle').checked = Boolean(s.compact);
        document.getElementById('showGridToggle').checked = s.showGrid !== false;
        document.getElementById('fastModeToggle').checked = Boolean(s.fastMode);

        document.querySelectorAll('#themeGrid .theme-card').forEach(function (tc) { tc.classList.toggle('active', tc.dataset.themeId === themeId); });
        document.querySelectorAll('[data-navlayout]').forEach(function (b) { b.classList.toggle('active', b.dataset.navlayout === navLayout); });
        document.querySelectorAll('[data-lang]').forEach(function (b) { b.classList.toggle('active', b.dataset.lang === (s.lang || 'en')); });
        var mediaMode = s.showLayerMedia !== false ? 'media' : 'boxes';
        document.querySelectorAll('[data-previewmedia]').forEach(function (b) { b.classList.toggle('active', b.dataset.previewmedia === mediaMode); });

        if (window.AndromedaI18n) AndromedaI18n.apply(s.lang || 'en');
        updatePinButtons();
        renderAutoFrameTargetOptions();
        syncAllRangeSliders();

        if (engine) {
            engine.setAccent(accent, accent2);
            engine.setShowGrid(s.showGrid !== false);
            engine.setShowLayerMedia(s.showLayerMedia !== false);
            engine.setFastMode(Boolean(s.fastMode));
            engine.setShowSafeGuides(s.showSafeGuides !== false);
            if (!document.body.classList.contains('hide-viewport')) setTimeout(function () { engine.resize(); }, 20);
        }
        if (curveEd) { curveEd.setAccent(accent); setTimeout(function () { curveEd.resize(); }, 25); }
    }

    function syncAllUI() {
        var sc = getScene();
        preloadSceneLayerAssets(sc);
        renderSceneTabs(); renderCameraStrip(); renderGroupsUI(); syncRigControls();
        renderKeyframeList(); renderLayerList(); renderPresets(); renderProfile();
        updateCompInputs(); updateSelectionBadge();
        if (engine) engine.setScene(sc);
        updateTimelineUI();
    }

    // ============================================================
    // FOCUS, AUTO-FRAME, TOUR & RESTORE
    // ============================================================
    function computeSphericalCameraPos(targetPos, dist, yawDeg, pitchDeg) {
        var ry = (yawDeg * Math.PI) / 180, rp = (pitchDeg * Math.PI) / 180;
        return {
            x: Math.round(targetPos.x + dist * Math.sin(ry) * Math.cos(rp)),
            y: Math.round(targetPos.y - dist * Math.sin(rp)),
            z: Math.round(targetPos.z - dist * Math.cos(ry) * Math.cos(rp))
        };
    }

    function resolveAutoFrameTargetKf(sc, cam) {
        var sel = document.getElementById('autoFrameTargetKf');
        var val = sel ? sel.value : '__SELECTED__';
        if (val === '__NEW__') {
            var nk = {
                id: uid('kf'), label: 'Auto-Frame ' + (cam.keyframes.length + 1),
                pos: { x: 0, y: 0, z: -2000 }, poi: { x: 0, y: 0, z: 0 },
                rotX: 0, rotY: 0, roll: 0,
                focalLength: cam.rig.focalLength || 50,
                duration: cam.keyframes.length === 0 ? 0 : (Number(document.getElementById('focusDur').value) || 2.0),
                ease: Number(document.getElementById('focusEase').value) || 84,
                curve: [0.65, 0, 0.35, 1]
            };
            cam.keyframes.push(nk);
            return nk;
        }
        if (val && val !== '__SELECTED__') {
            var exact = cam.keyframes.find(function (k) { return k.id === val; });
            if (exact) return exact;
        }
        var selected = cam.keyframes.find(function (k) { return sc.selectedKfIds.indexOf(k.id) !== -1; });
        return selected || cam.keyframes[cam.keyframes.length - 1] || null;
    }

    function applyLiveFocusPreview() {
        if (!document.getElementById('focusLivePreview').checked) return;
        var sc = getScene(), cam = getActiveCam(); if (cam.keyframes.length === 0) return;
        var target = sc.layers.find(function (l) { return sc.selectedLayerIds.indexOf(l.id) !== -1; }) || sc.layers[0] || { x: 0, y: 0, z: 0 };
        var kf = cam.keyframes.find(function (k) { return sc.selectedKfIds.indexOf(k.id) !== -1; }) || cam.keyframes[cam.keyframes.length - 1];
        kf.pos = computeSphericalCameraPos(target, Number(document.getElementById('focusDist').value) || 1500, Number(document.getElementById('focusYaw').value) || 0, Number(document.getElementById('focusPitch').value) || 0);
        kf.poi = { x: target.x, y: target.y, z: target.z };
        kf.roll = Number(document.getElementById('focusRoll').value) || 0;
        renderKeyframeList(); engine.render(); saveState();
    }

    function focusSelectedLayer() {
        var sc = getScene(), cam = getActiveCam();
        var target = sc.layers.find(function (l) { return sc.selectedLayerIds.indexOf(l.id) !== -1; }) || sc.layers[0] || { name: 'Center', x: 0, y: 0, z: 0 };
        var nk = {
            id: uid('kf'), label: 'Focus: ' + target.name,
            pos: computeSphericalCameraPos(target, Number(document.getElementById('focusDist').value) || 1500, Number(document.getElementById('focusYaw').value) || 0, Number(document.getElementById('focusPitch').value) || 0),
            poi: { x: target.x, y: target.y, z: target.z }, rotX: 0, rotY: 0,
            roll: Number(document.getElementById('focusRoll').value) || 0,
            focalLength: cam.rig.focalLength || 50,
            duration: cam.keyframes.length === 0 ? 0 : (Number(document.getElementById('focusDur').value) || 2.2),
            ease: Number(document.getElementById('focusEase').value) || 84, curve: [0.65, 0, 0.35, 1]
        };
        cam.keyframes.push(nk); sc.selectedKfIds = [nk.id]; sc.selectedLayerIds = [];
        syncAllUI(); saveState(); showToast('Focus +1: ' + target.name, 'success');
    }

    function generateAutoTour() {
        var sc = getScene(), cam = getActiveCam();
        if (sc.layers.length === 0) return showToast(t('msg_import_first'), 'error');
        var dist = Number(document.getElementById('focusDist').value) || 1500, baseYaw = Number(document.getElementById('focusYaw').value) || 0;
        var basePitch = Number(document.getElementById('focusPitch').value) || 0, baseRoll = Number(document.getElementById('focusRoll').value) || 0;
        var dur = Number(document.getElementById('focusDur').value) || 2.2, ease = Number(document.getElementById('focusEase').value) || 84;
        var alt = document.getElementById('focusAltAngles').checked;
        var sorted = sc.layers.slice();
        cam.keyframes = sorted.map(function (lyr, idx) {
            var sign = (idx % 2 === 0) ? 1 : -1;
            return {
                id: uid('kf'), label: 'Tour: ' + lyr.name,
                pos: computeSphericalCameraPos(lyr, dist, alt ? (baseYaw + sign * (baseYaw === 0 ? 12 : 0)) : baseYaw, alt ? (basePitch + (idx % 2 === 0 ? 4 : -4)) : basePitch),
                poi: { x: lyr.x, y: lyr.y, z: lyr.z }, rotX: 0, rotY: 0,
                roll: alt ? baseRoll * sign : baseRoll, focalLength: cam.rig.focalLength || 50,
                duration: idx === 0 ? 0 : dur, ease: ease, curve: [0.65, 0, 0.35, 1]
            };
        });
        cam.rig.mode = 'overlapping'; sc.selectedKfIds = [cam.keyframes[0].id];
        playTime = 0; syncAllUI(); saveState(); showToast('Tour (' + sorted.length + ')', 'success');
    }

    function restoreOriginalLayersInAE() {
        var sc = getScene(); if (sc.layers.length === 0) return showToast(t('msg_no_layers_restore'), 'error');
        sc.layers.forEach(function (l) {
            l.x = typeof l.origX === 'number' ? l.origX : 0; l.y = typeof l.origY === 'number' ? l.origY : 0; l.z = typeof l.origZ === 'number' ? l.origZ : 0;
            l.rx = typeof l.origRx === 'number' ? l.origRx : 0; l.ry = typeof l.origRy === 'number' ? l.origRy : 0; l.rz = typeof l.origRz === 'number' ? l.origRz : 0;
            l.scaleX = typeof l.origScaleX === 'number' ? l.origScaleX : 100; l.scaleY = typeof l.origScaleY === 'number' ? l.origScaleY : 100;
            l.opacity = typeof l.origOpacity === 'number' ? l.origOpacity : 100; l.groupId = null;
        });
        renderGroupsUI(); renderLayerList(); engine.render(); saveState();
        var clean = sc.layers.map(function (l) { var c = deepClone(l); delete c.aeMotionTrack; return c; });
        var escaped = JSON.stringify({ layers: clean }).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        callHost("restoreOriginalLayersInAE('" + escaped + "')", function (r) {
            showToast(r.ok ? (t('msg_layers_restored') + ' (' + (r.count || 0) + ')') : r.error, r.ok ? 'success' : 'error');
        });
    }

    // ============================================================
    // EVENT BINDINGS
    // ============================================================
    function bindAllEvents() {
        var lyrAnimSel = document.getElementById('layerAnimPresetSelect');
        (window.ANDROMEDA_LAYER_PRESETS || []).forEach(function (lp) {
            var opt = document.createElement('option'); opt.value = lp.id; opt.textContent = lp.name;
            lyrAnimSel.appendChild(opt);
        });

        document.querySelectorAll('input[type="range"]').forEach(function (rng) {
            rng.addEventListener('input', function () { updateSliderVisual(rng); });
        });

        document.querySelectorAll('.rail-btn').forEach(function (btn) { btn.addEventListener('click', function () { switchPanel(btn.dataset.panel); }); });

        // Workspace Controls & Profiles
        document.getElementById('wsTogglePickerBtn').addEventListener('click', function () {
            var p = document.getElementById('wsWidgetPicker'); p.style.display = p.style.display === 'none' ? 'flex' : 'none';
        });
        document.getElementById('wsLayoutColsBtn').addEventListener('click', function () {
            var cur = state.settings.workspaceCols || 2;
            state.settings.workspaceCols = cur === 1 ? 2 : (cur === 2 ? 3 : 1);
            syncActiveWsProfile(); saveState(); mountWorkspace();
            showToast('Workspace: ' + state.settings.workspaceCols + ' col(s)', '');
        });
        document.getElementById('wsAddProfileBtn').addEventListener('click', function () {
            var name = prompt(state.settings.lang === 'es' ? 'Nombre del nuevo perfil de Workspace:' : 'New Workspace profile name:', 'Layout ' + ((state.settings.wsProfiles || []).length + 1));
            if (!name || !name.trim()) return;
            var np = {
                id: uid('ws'), name: name.trim(),
                cols: state.settings.workspaceCols || 2,
                widgets: (state.settings.workspaceWidgets || []).slice(),
                wide: (state.settings.wideWidgets || []).slice()
            };
            state.settings.wsProfiles.push(np);
            state.settings.activeWsProfileId = np.id;
            saveState(); renderWorkspaceProfiles(); showToast(t('msg_ws_profile_saved'), 'success');
        });

        // Viewport HUD
        document.querySelectorAll('.hud-btn[data-view]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                document.querySelectorAll('.hud-btn[data-view]').forEach(function (b) { b.classList.toggle('active', b === btn); });
                engine.setViewMode(btn.dataset.view);
            });
        });
        document.getElementById('toolOrbitBtn').addEventListener('click', function () { this.classList.add('active'); document.getElementById('toolSelectBtn').classList.remove('active'); engine.setToolMode('orbit'); });
        document.getElementById('toolSelectBtn').addEventListener('click', function () { this.classList.add('active'); document.getElementById('toolOrbitBtn').classList.remove('active'); engine.setToolMode('select'); });
        document.getElementById('fitSceneBtn').addEventListener('click', function () { engine.fitToScene(); });
        document.getElementById('resetViewBtn').addEventListener('click', function () { engine.resetView(); });
        document.getElementById('teleDofPill').addEventListener('click', function () {
            var r = getActiveCam().rig; r.dofEnabled = !r.dofEnabled;
            syncRigControls(); engine.render(); saveState();
        });

        // Timeline & Splitter
        document.getElementById('playBtn').addEventListener('click', togglePlayback);
        document.getElementById('stopBtn').addEventListener('click', function () { stopPlayback(); playTime = 0; updateTimelineUI(); });
        document.getElementById('timelineSlider').addEventListener('input', function () { stopPlayback(); playTime = Number(this.value); updateTimelineUI(); });

        var splitter = document.getElementById('splitter'), vpSec = document.getElementById('viewportSection'), draggingSplit = false;
        splitter.addEventListener('mousedown', function () { draggingSplit = true; splitter.classList.add('dragging'); });
        window.addEventListener('mousemove', function (e) {
            if (!draggingSplit) return;
            var rect = vpSec.parentElement.getBoundingClientRect();
            vpSec.style.height = Math.max(185, Math.min(rect.height - 210, e.clientY - rect.top - 34)) + 'px';
            engine.resize();
        });
        window.addEventListener('mouseup', function () { if (draggingSplit) { draggingSplit = false; splitter.classList.remove('dragging'); } });
        window.addEventListener('resize', function () { if (engine) engine.resize(); });

        // Multi-Camera
        document.getElementById('addCameraBtn').addEventListener('click', function () {
            var sc = getScene(), nc = createCamera('Cam ' + (sc.cameras.length + 1), sc.comp, sc.cameras.length);
            sc.cameras.push(nc); sc.activeCameraId = nc.id; sc.selectedKfIds = [nc.keyframes[0].id];
            playTime = 0; syncAllUI(); saveState(); showToast(nc.name + ' +', 'success');
        });
        document.getElementById('dupCamBtn').addEventListener('click', function () {
            var sc = getScene(), cur = getActiveCam(), copy = deepClone(cur);
            copy.id = uid('cam'); copy.name = cur.name + ' (B)'; copy.color = CAM_COLORS[sc.cameras.length % CAM_COLORS.length];
            copy.keyframes.forEach(function (k) { k.id = uid('kf'); k.pos.x += 220; });
            sc.cameras.push(copy); sc.activeCameraId = copy.id; sc.selectedKfIds = copy.keyframes.length > 0 ? [copy.keyframes[0].id] : [];
            syncAllUI(); saveState();
        });
        document.getElementById('renameCamBtn').addEventListener('click', function () {
            var cam = getActiveCam(), nn = prompt(state.settings.lang === 'es' ? 'Nombre de cámara:' : 'Camera name:', cam.name);
            if (nn && nn.trim()) { cam.name = nn.trim(); renderCameraStrip(); engine.render(); saveState(); }
        });
        document.getElementById('delCamBtn').addEventListener('click', function () {
            var sc = getScene(); if (sc.cameras.length <= 1) return showToast(t('msg_min_one_cam'), 'error');
            sc.cameras = sc.cameras.filter(function (c) { return c.id !== sc.activeCameraId; });
            sc.activeCameraId = sc.cameras[0].id; sc.selectedKfIds = []; playTime = 0; syncAllUI(); saveState();
        });
        document.getElementById('camEnabledToggle').addEventListener('change', function () { getActiveCam().enabled = this.checked; renderCameraStrip(); engine.render(); saveState(); });
        document.getElementById('sequenceMultiCamToggle').addEventListener('change', function () { getScene().sequenceMultiCam = this.checked; saveState(); });

        // Rig & Optics
        document.querySelectorAll('[data-rigmode]').forEach(function (btn) { btn.addEventListener('click', function () { getActiveCam().rig.mode = btn.dataset.rigmode; syncRigControls(); renderScrubberTicks(); updateTimelineUI(); engine.render(); saveState(); }); });
        document.querySelectorAll('[data-animengine]').forEach(function (btn) { btn.addEventListener('click', function () { getActiveCam().rig.animEngine = btn.dataset.animengine; syncRigControls(); saveState(); }); });
        document.querySelectorAll('[data-lyrengine]').forEach(function (btn) { btn.addEventListener('click', function () { state.settings.layerAnimEngine = btn.dataset.lyrengine; syncRigControls(); saveState(); }); });
        document.querySelectorAll('[data-dofmode]').forEach(function (btn) { btn.addEventListener('click', function () { getActiveCam().rig.dofMode = btn.dataset.dofmode; syncRigControls(); engine.render(); saveState(); }); });
        document.querySelectorAll('[data-gizmotarget]').forEach(function (btn) { btn.addEventListener('click', function () { getScene().selectedKfTarget = btn.dataset.gizmotarget; renderKeyframeList(); updateSelectionBadge(); engine.render(); }); });
        document.querySelectorAll('[data-curvepreset]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var c = (window.ANDROMEDA_CURVE_PRESETS || {})[btn.dataset.curvepreset]; if (!c) return;
                var sc = getScene(), cam = getActiveCam();
                cam.keyframes.forEach(function (k) { if (sc.selectedKfIds.indexOf(k.id) !== -1) k.curve = c.slice(); });
                if (curveEd) curveEd.setCurve(c); engine.render(); saveState();
            });
        });

        document.getElementById('rigOverlap').addEventListener('change', function () { getActiveCam().rig.overlap = Math.max(0, Math.min(0.85, (Number(this.value) || 0) / 100)); renderScrubberTicks(); updateTimelineUI(); engine.render(); saveState(); });
        document.getElementById('rigFocal').addEventListener('change', function () { var val = Math.max(10, Number(this.value) || 50), cam = getActiveCam(); cam.rig.focalLength = val; cam.keyframes.forEach(function (k) { k.focalLength = val; }); renderKeyframeList(); engine.render(); saveState(); });
        document.getElementById('rigFocusOffset').addEventListener('change', function () { getActiveCam().rig.focusOffset = Number(this.value) || 0; engine.render(); saveState(); });
        document.getElementById('rigManualFocus').addEventListener('change', function () { getActiveCam().rig.manualFocusDist = Math.max(10, Number(this.value) || 2000); engine.render(); saveState(); });
        document.getElementById('rigAperture').addEventListener('change', function () { getActiveCam().rig.aperture = Math.max(0, Number(this.value) || 0); engine.render(); saveState(); });
        document.getElementById('rigBlur').addEventListener('change', function () { getActiveCam().rig.blurLevel = Math.max(0, Number(this.value) || 0); engine.render(); saveState(); });
        document.getElementById('rigShakeAmp').addEventListener('change', function () { getActiveCam().rig.shakeAmp = Math.max(0, Number(this.value) || 0); engine.render(); saveState(); });
        document.getElementById('rigShakeFreq').addEventListener('change', function () { getActiveCam().rig.shakeFreq = Math.max(0.05, Number(this.value) || 0.35); engine.render(); saveState(); });
        ['rigReplacePrev:replacePrevious', 'rigShyNulls:shyNulls', 'rigStartPlayhead:startAtPlayhead', 'rigDofEnabled:dofEnabled', 'rigShakeEnabled:shakeEnabled'].forEach(function (pair) {
            var p = pair.split(':'); document.getElementById(p[0]).addEventListener('change', function () { getActiveCam().rig[p[1]] = this.checked; engine.render(); saveState(); });
        });

        // Keyframes CRUD
        document.getElementById('addKfBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam(), last = cam.keyframes[cam.keyframes.length - 1];
            var baseZ = -Math.round(sc.comp.width * ((cam.rig.focalLength || 50) / 36.0));
            var nk = {
                id: uid('kf'), label: (state.settings.lang === 'es' ? 'Punto ' : 'Point ') + (cam.keyframes.length + 1),
                pos: last ? { x: last.pos.x + 280, y: last.pos.y, z: last.pos.z + 200 } : { x: 0, y: 0, z: baseZ },
                poi: last ? deepClone(last.poi) : { x: 0, y: 0, z: 0 },
                rotX: last ? (last.rotX || 0) : 0, rotY: last ? (last.rotY || 0) : 0, roll: last ? last.roll : 0,
                focalLength: cam.rig.focalLength || 50, duration: cam.keyframes.length === 0 ? 0 : 2.2, ease: 82, curve: [0.65, 0, 0.35, 1]
            };
            cam.keyframes.push(nk); sc.selectedKfIds = [nk.id]; syncAllUI(); saveState();
        });
        document.getElementById('dupKfBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam(); if (sc.selectedKfIds.length === 0) return;
            var src = cam.keyframes.find(function (k) { return k.id === sc.selectedKfIds[0]; }); if (!src) return;
            var copy = deepClone(src); copy.id = uid('kf'); copy.label = src.label + ' (B)'; copy.duration = Math.max(0.5, copy.duration || 2.0);
            cam.keyframes.push(copy); sc.selectedKfIds = [copy.id]; syncAllUI(); saveState();
        });
        document.getElementById('delKfBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam(); if (sc.selectedKfIds.length === 0) return;
            cam.keyframes = cam.keyframes.filter(function (k) { return sc.selectedKfIds.indexOf(k.id) === -1; });
            if (cam.keyframes.length > 0) cam.keyframes[0].duration = 0;
            sc.selectedKfIds = []; syncAllUI(); saveState();
        });
        ['kfPosX', 'kfPosY', 'kfPosZ', 'kfPoiX', 'kfPoiY', 'kfPoiZ', 'kfRotX', 'kfRotY', 'kfRoll', 'kfDur', 'kfEase', 'kfFocal'].forEach(function (id) {
            document.getElementById(id).addEventListener('change', function () {
                var sc = getScene(), cam = getActiveCam(), val = Number(this.value); if (isNaN(val)) return;
                cam.keyframes.forEach(function (kf, idx) {
                    if (sc.selectedKfIds.indexOf(kf.id) === -1) return;
                    if (id === 'kfPosX') kf.pos.x = val; if (id === 'kfPosY') kf.pos.y = val; if (id === 'kfPosZ') kf.pos.z = val;
                    if (id === 'kfPoiX') kf.poi.x = val; if (id === 'kfPoiY') kf.poi.y = val; if (id === 'kfPoiZ') kf.poi.z = val;
                    if (id === 'kfRotX') kf.rotX = val; if (id === 'kfRotY') kf.rotY = val; if (id === 'kfRoll') kf.roll = val;
                    if (id === 'kfDur') kf.duration = idx === 0 ? 0 : Math.max(0.1, val);
                    if (id === 'kfEase') { kf.ease = Math.max(1, Math.min(100, val)); var inf = kf.ease / 100; kf.curve = [Number(inf.toFixed(2)), 0, Number((1 - inf).toFixed(2)), 1]; if (curveEd) curveEd.setCurve(kf.curve); }
                    if (id === 'kfFocal') kf.focalLength = Math.max(10, val);
                });
                renderKeyframeList(); updateTimelineUI(); engine.render(); saveState();
            });
        });

        // Live Focus & Procedural Routes (6 Routes)
        ['focusDist', 'focusYaw', 'focusPitch', 'focusRoll'].forEach(function (id) { document.getElementById(id).addEventListener('change', applyLiveFocusPreview); });
        document.getElementById('applyPoiSelectedKfBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam(), pt = { x: Number(document.getElementById('customPoiX').value) || 0, y: Number(document.getElementById('customPoiY').value) || 0, z: Number(document.getElementById('customPoiZ').value) || 0 };
            var targets = sc.selectedKfIds.length > 0 ? sc.selectedKfIds : (cam.keyframes[0] ? [cam.keyframes[0].id] : []);
            cam.keyframes.forEach(function (k) { if (targets.indexOf(k.id) !== -1) k.poi = deepClone(pt); });
            renderKeyframeList(); engine.render(); saveState();
        });
        document.getElementById('applyPoiAllKfsBtn').addEventListener('click', function () {
            var cam = getActiveCam(), pt = { x: Number(document.getElementById('customPoiX').value) || 0, y: Number(document.getElementById('customPoiY').value) || 0, z: Number(document.getElementById('customPoiZ').value) || 0 };
            cam.keyframes.forEach(function (k) { k.poi = deepClone(pt); }); renderKeyframeList(); engine.render(); saveState();
        });
        document.getElementById('aimPoiAtLayerBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam(), lyr = sc.layers.find(function (l) { return sc.selectedLayerIds.indexOf(l.id) !== -1; }) || sc.layers[0];
            if (!lyr) return showToast(t('msg_import_first'), 'error');
            var targets = sc.selectedKfIds.length > 0 ? sc.selectedKfIds : cam.keyframes.map(function (k) { return k.id; });
            cam.keyframes.forEach(function (k) { if (targets.indexOf(k.id) !== -1) k.poi = { x: lyr.x, y: lyr.y, z: lyr.z }; });
            renderKeyframeList(); engine.render(); saveState();
        });
        document.getElementById('selectPoiGizmoBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam(); if (cam.keyframes.length === 0) return;
            sc.selectedLayerIds = []; if (sc.selectedKfIds.length === 0) sc.selectedKfIds = [cam.keyframes[0].id];
            sc.selectedKfTarget = 'poi'; renderKeyframeList(); updateSelectionBadge(); engine.render();
        });
        document.getElementById('focusSelectedBtn').addEventListener('click', focusSelectedLayer);
        document.getElementById('tourAllBtn').addEventListener('click', generateAutoTour);

        document.getElementById('genOrbit360Btn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam(), r = Number(document.getElementById('focusDist').value) || 2200, pitch = Number(document.getElementById('focusPitch').value) || 10;
            cam.keyframes = [0, 90, 180, 270, 360].map(function (deg, i) {
                return { id: uid('kf'), label: 'Orbit ' + deg + '°', pos: computeSphericalCameraPos({ x: 0, y: 0, z: 0 }, r, deg, pitch), poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: cam.rig.focalLength || 50, duration: i === 0 ? 0 : 1.8, ease: 76, curve: [0.65, 0, 0.35, 1] };
            });
            cam.rig.mode = 'overlapping'; cam.rig.overlap = 0.55; sc.selectedKfIds = [cam.keyframes[0].id]; playTime = 0; syncAllUI(); saveState(); showToast('360°', 'success');
        });
        document.getElementById('genFigure8Btn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam(), z = -Math.round(sc.comp.width * ((cam.rig.focalLength || 50) / 36.0));
            cam.keyframes = [
                { id: uid('kf'), label: 'Center', pos: { x: 0, y: 0, z: z }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: 50, duration: 0, ease: 80, curve: [0.65, 0, 0.35, 1] },
                { id: uid('kf'), label: 'Left', pos: { x: -750, y: -320, z: z + 260 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: -2, focalLength: 50, duration: 1.9, ease: 80, curve: [0.65, 0, 0.35, 1] },
                { id: uid('kf'), label: 'Right', pos: { x: 750, y: 320, z: z + 180 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 2, focalLength: 50, duration: 2.1, ease: 80, curve: [0.65, 0, 0.35, 1] },
                { id: uid('kf'), label: 'End', pos: { x: 0, y: 0, z: z }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: 50, duration: 1.9, ease: 82, curve: [0.65, 0, 0.35, 1] }
            ];
            cam.rig.mode = 'overlapping'; cam.rig.overlap = 0.6; sc.selectedKfIds = [cam.keyframes[0].id]; playTime = 0; syncAllUI(); saveState(); showToast('∞', 'success');
        });
        document.getElementById('genTunnelFlyBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam(), maxZ = sc.layers.length > 0 ? Math.max.apply(null, sc.layers.map(function (l) { return l.z; })) : 2500;
            cam.keyframes = [
                { id: uid('kf'), label: 'Entry', pos: { x: 0, y: -80, z: -2600 }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: 35, duration: 0, ease: 84, curve: [0.65, 0, 0.35, 1] },
                { id: uid('kf'), label: 'Mid', pos: { x: 160, y: 60, z: Math.round(maxZ * 0.35) - 900 }, poi: { x: 0, y: 0, z: Math.round(maxZ * 0.6) }, rotX: 0, rotY: 0, roll: 2.5, focalLength: 35, duration: 2.4, ease: 82, curve: [0.65, 0, 0.35, 1] },
                { id: uid('kf'), label: 'Deep', pos: { x: 0, y: 0, z: maxZ - 650 }, poi: { x: 0, y: 0, z: maxZ + 600 }, rotX: 0, rotY: 0, roll: 0, focalLength: 35, duration: 2.5, ease: 86, curve: [0.65, 0, 0.35, 1] }
            ];
            cam.rig.mode = 'overlapping'; cam.rig.overlap = 0.5; sc.selectedKfIds = [cam.keyframes[0].id]; playTime = 0; syncAllUI(); saveState(); showToast(t('btn_tunnel'), 'success');
        });
        document.getElementById('genSpiralUpBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam(), r = Number(document.getElementById('focusDist').value) || 2200;
            cam.keyframes = [0, 1, 2, 3].map(function (i) {
                return { id: uid('kf'), label: 'Spiral ' + (i + 1), pos: computeSphericalCameraPos({ x: 0, y: 400 - i * 320, z: 0 }, r, -60 + i * 55, -15 + i * 16), poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: -2 + i * 1.5, focalLength: 45, duration: i === 0 ? 0 : 2.0, ease: 82, curve: [0.65, 0, 0.35, 1] };
            });
            cam.rig.mode = 'overlapping'; cam.rig.overlap = 0.55; sc.selectedKfIds = [cam.keyframes[0].id]; playTime = 0; syncAllUI(); saveState(); showToast(t('btn_spiral'), 'success');
        });
        document.getElementById('genSwayBtn').addEventListener('click', function () {
            var p = (window.ANDROMEDA_BUILTIN_PRESETS || []).find(function (x) { return x.id === 'cine-pendulum-sway'; });
            if (p) applyPresetToScene(p);
        });
        document.getElementById('genDollyZoomBtn').addEventListener('click', function () {
            var p = (window.ANDROMEDA_BUILTIN_PRESETS || []).find(function (x) { return x.id === 'cine-vertigo-dolly'; });
            if (p) applyPresetToScene(p);
        });

        // Groups CRUD
        document.getElementById('addGroupBtn').addEventListener('click', function () {
            var sc = getScene();
            var ng = { id: uid('grp'), name: (state.settings.lang === 'es' ? 'Grupo ' : 'Group ') + (sc.groups.length + 1), color: GRP_COLORS[sc.groups.length % GRP_COLORS.length], x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, randPos: 0, randRot: 0, randSeed: 1, scale: 100, opacity: 100, addEffectControls: true };
            sc.groups.push(ng); sc.activeGroupId = ng.id;
            if (sc.selectedLayerIds.length > 0) sc.layers.forEach(function (l) { if (sc.selectedLayerIds.indexOf(l.id) !== -1) l.groupId = ng.id; });
            renderGroupsUI(); renderLayerList(); engine.render(); saveState(); showToast(ng.name + ' +', 'success');
        });
        document.getElementById('delGroupBtn').addEventListener('click', function () {
            var sc = getScene(), g = getActiveGroup(); if (!g) return;
            sc.layers.forEach(function (l) { if (l.groupId === g.id) l.groupId = null; });
            sc.groups = sc.groups.filter(function (x) { return x.id !== g.id; });
            sc.activeGroupId = sc.groups[0] ? sc.groups[0].id : null;
            renderGroupsUI(); renderLayerList(); engine.render(); saveState();
        });
        var grpMap = { grpX: 'x', grpY: 'y', grpZ: 'z', grpRX: 'rx', grpRY: 'ry', grpRZ: 'rz', grpRandPos: 'randPos', grpRandRot: 'randRot', grpRandSeed: 'randSeed', grpScale: 'scale', grpOpacity: 'opacity' };
        Object.keys(grpMap).forEach(function (id) {
            document.getElementById(id).addEventListener('change', function () { var g = getActiveGroup(); if (!g) return; g[grpMap[id]] = Number(this.value) || 0; engine.render(); saveState(); });
        });
        document.getElementById('grpEffectControlsToggle').addEventListener('change', function () { var g = getActiveGroup(); if (!g) return; g.addEffectControls = this.checked; saveState(); });
        document.getElementById('assignSelToGroupBtn').addEventListener('click', function () {
            var sc = getScene(), g = getActiveGroup(); if (!g) return showToast(t('msg_create_group_first'), 'error');
            if (sc.selectedLayerIds.length === 0) return showToast(t('msg_select_layers'), 'error');
            sc.layers.forEach(function (l) { if (sc.selectedLayerIds.indexOf(l.id) !== -1) l.groupId = g.id; });
            renderGroupsUI(); renderLayerList(); engine.render(); saveState();
        });
        document.getElementById('removeSelFromGroupBtn').addEventListener('click', function () {
            var sc = getScene(); sc.layers.forEach(function (l) { if (sc.selectedLayerIds.indexOf(l.id) !== -1) l.groupId = null; });
            renderGroupsUI(); renderLayerList(); engine.render(); saveState();
        });

        // Space 3D Layouts
        ['spaceStepX:stepX', 'spaceStepY:stepY', 'spaceStepZ:stepZ', 'spaceGridCols:gridCols'].forEach(function (pair) {
            var p = pair.split(':'); document.getElementById(p[0]).addEventListener('change', function () { getScene().space3D[p[1]] = Number(this.value) || 0; saveState(); });
        });
        document.getElementById('spaceCompScale').addEventListener('change', function () { getScene().space3D.compensateScale = this.checked; engine.render(); saveState(); });
        document.getElementById('spaceAutoOrient').addEventListener('change', function () { getScene().space3D.autoOrientLayers = this.checked; saveState(); });
        document.getElementById('uniformScaleLockBtn').addEventListener('click', function () {
            state.settings.uniformScale = !(state.settings.uniformScale !== false);
            this.classList.toggle('locked', state.settings.uniformScale); saveState();
        });

        function getTargetLayers() {
            var sc = getScene();
            return sc.selectedLayerIds.length > 1 ? sc.layers.filter(function (l) { return sc.selectedLayerIds.indexOf(l.id) !== -1; }) : sc.layers;
        }
        document.getElementById('distributeXYZBtn').addEventListener('click', function () {
            var sc = getScene(), targets = getTargetLayers(); if (targets.length === 0) return showToast(t('msg_import_first'), 'error');
            var sx = sc.space3D.stepX || 0, sy = sc.space3D.stepY || 0, sz = sc.space3D.stepZ || 0, mid = (targets.length - 1) / 2.0;
            targets.forEach(function (l, i) { l.x = Math.round((i - mid) * sx); l.y = Math.round((i - mid) * sy); l.z = Math.round(i * sz); });
            renderLayerList(); engine.render(); saveState();
        });
        document.getElementById('layoutGridBtn').addEventListener('click', function () {
            var sc = getScene(), targets = getTargetLayers(); if (targets.length === 0) return showToast(t('msg_import_first'), 'error');
            var cols = Math.max(0, Math.round(sc.space3D.gridCols || 0)) || Math.ceil(Math.sqrt(targets.length));
            var gapX = sc.space3D.stepX || 800, gapY = sc.space3D.stepY || 500, gapZ = sc.space3D.stepZ || 0, rows = Math.ceil(targets.length / cols);
            targets.forEach(function (l, i) {
                var c = i % cols, r = Math.floor(i / cols);
                l.x = Math.round((c - (cols - 1) / 2) * gapX); l.y = Math.round((r - (rows - 1) / 2) * gapY); l.z = Math.round(r * gapZ);
            });
            renderLayerList(); engine.render(); saveState();
        });
        document.getElementById('layoutArcBtn').addEventListener('click', function () {
            var sc = getScene(), targets = getTargetLayers(); if (targets.length === 0) return showToast(t('msg_import_first'), 'error');
            var radius = Math.max(500, Math.abs(sc.space3D.stepZ || 450) * 3), span = Math.min(Math.PI * 1.5, (targets.length - 1) * 0.42);
            targets.forEach(function (l, i) {
                var tt = targets.length > 1 ? (i / (targets.length - 1) - 0.5) : 0, ang = tt * span;
                l.x = Math.round(Math.sin(ang) * radius); l.y = Math.round(tt * (sc.space3D.stepY || 0)); l.z = Math.round((1 - Math.cos(ang)) * radius);
            });
            renderLayerList(); engine.render(); saveState();
        });
        document.getElementById('layoutSphereBtn').addEventListener('click', function () {
            var sc = getScene(), targets = getTargetLayers(); if (targets.length === 0) return showToast(t('msg_import_first'), 'error');
            var R = Math.max(800, Math.abs(sc.space3D.stepZ || 450) * 3);
            var golden = Math.PI * (3 - Math.sqrt(5));
            targets.forEach(function (l, i) {
                var y = 1 - (i / Math.max(1, targets.length - 1)) * 2;
                var rad = Math.sqrt(Math.max(0, 1 - y * y)), theta = golden * i;
                l.x = Math.round(Math.cos(theta) * rad * R); l.y = Math.round(y * R * 0.75); l.z = Math.round(Math.sin(theta) * rad * R);
            });
            renderLayerList(); engine.render(); saveState();
        });
        document.getElementById('layoutSpiralBtn').addEventListener('click', function () {
            var sc = getScene(), targets = getTargetLayers(); if (targets.length === 0) return showToast(t('msg_import_first'), 'error');
            var r = Math.max(600, Math.abs(sc.space3D.stepX || 800));
            targets.forEach(function (l, i) {
                var ang = i * 0.72;
                l.x = Math.round(Math.cos(ang) * r); l.y = Math.round((i - targets.length / 2) * (sc.space3D.stepY || 220) * 0.5); l.z = Math.round(i * (sc.space3D.stepZ || 450));
            });
            renderLayerList(); engine.render(); saveState();
        });
        ['alignXBtn:x', 'alignYBtn:y', 'alignZBtn:z'].forEach(function (pair) {
            var p = pair.split(':');
            document.getElementById(p[0]).addEventListener('click', function () {
                var sc = getScene(), targets = sc.layers.filter(function (l) { return sc.selectedLayerIds.indexOf(l.id) !== -1; });
                if (targets.length < 2) return showToast(t('msg_select_2_layers'), '');
                var avg = Math.round(targets.reduce(function (a, l) { return a + l[p[1]]; }, 0) / targets.length);
                targets.forEach(function (l) { l[p[1]] = avg; }); renderLayerList(); engine.render(); saveState();
            });
        });

        document.getElementById('randomizeLayersBtn').addEventListener('click', function () {
            var targets = getTargetLayers(); if (targets.length === 0) return showToast(t('msg_import_first'), 'error');
            var rx = Math.max(0, Number(document.getElementById('randRangeX').value) || 0), ry = Math.max(0, Number(document.getElementById('randRangeY').value) || 0), rz = Math.max(0, Number(document.getElementById('randRangeZ').value) || 0);
            var incRot = document.getElementById('randIncludeRot').checked;
            targets.forEach(function (l) {
                l.x = Math.round((Math.random() * 2 - 1) * rx); l.y = Math.round((Math.random() * 2 - 1) * ry); l.z = Math.round((Math.random() * 2 - 1) * rz);
                if (incRot) { l.rx = Math.round((Math.random() * 2 - 1) * 12); l.ry = Math.round((Math.random() * 2 - 1) * 15); l.rz = Math.round((Math.random() * 2 - 1) * 10); }
            });
            renderLayerList(); engine.render(); saveState();
        });
        document.getElementById('restoreLayersBtn').addEventListener('click', function () {
            getTargetLayers().forEach(function (l) {
                l.x = typeof l.origX === 'number' ? l.origX : 0; l.y = typeof l.origY === 'number' ? l.origY : 0; l.z = typeof l.origZ === 'number' ? l.origZ : 0;
                l.rx = typeof l.origRx === 'number' ? l.origRx : 0; l.ry = typeof l.origRy === 'number' ? l.origRy : 0; l.rz = typeof l.origRz === 'number' ? l.origRz : 0;
                l.opacity = typeof l.origOpacity === 'number' ? l.origOpacity : 100;
            });
            renderLayerList(); engine.render(); saveState();
        });

        document.getElementById('assignLayerAnimBtn').addEventListener('click', function () {
            var targets = getTargetLayers(); if (targets.length === 0) return showToast(t('msg_import_first'), 'error');
            var presetId = document.getElementById('layerAnimPresetSelect').value, stagger = Math.max(0, Number(document.getElementById('layerAnimStagger').value) || 0);
            var dur = Math.max(0.15, Number(document.getElementById('layerAnimDur').value) || 0.9), ease = Math.max(1, Math.min(100, Number(document.getElementById('layerAnimEase').value) || 84));
            var eng = state.settings.layerAnimEngine || 'keyframes';
            targets.forEach(function (l, i) { l.anim = { preset: presetId, duration: dur, delay: Number((i * stagger).toFixed(2)), ease: ease, engine: eng }; });
            playTime = 0; renderLayerList(); updateTimelineUI(); saveState(); showToast(t('msg_anim_assigned'), 'success');
        });
        document.getElementById('applyLayerAnimAeBtn').addEventListener('click', function () {
            var presetId = document.getElementById('layerAnimPresetSelect').value, stagger = Math.max(0, Number(document.getElementById('layerAnimStagger').value) || 0);
            var dur = Math.max(0.15, Number(document.getElementById('layerAnimDur').value) || 0.9), ease = Math.max(1, Math.min(100, Number(document.getElementById('layerAnimEase').value) || 84));
            callHost('applyLayerAnimToSelectedInAE("' + presetId + '", ' + dur + ', ' + stagger + ', ' + ease + ', "' + (state.settings.layerAnimEngine || 'keyframes') + '")', function (r) {
                showToast(r.ok ? (t('msg_applied_ae') + ' (' + (r.count || 0) + ')') : r.error, r.ok ? 'success' : 'error');
            });
        });

        document.getElementById('showAdvLayerParams').addEventListener('change', function () { document.getElementById('advLayerParamsBlock').style.display = this.checked ? 'block' : 'none'; });
        document.getElementById('delLayerBtn').addEventListener('click', function () {
            var sc = getScene(); if (sc.selectedLayerIds.length === 0) return;
            sc.layers = sc.layers.filter(function (l) { return sc.selectedLayerIds.indexOf(l.id) === -1; });
            sc.selectedLayerIds = []; syncAllUI(); saveState();
        });
        var lyrPropMap = { lyrX: 'x', lyrY: 'y', lyrZ: 'z', lyrRX: 'rx', lyrRY: 'ry', lyrRZ: 'rz', lyrSX: 'scaleX', lyrSY: 'scaleY', lyrOp: 'opacity' };
        Object.keys(lyrPropMap).forEach(function (id) {
            document.getElementById(id).addEventListener('change', function () {
                var sc = getScene(), val = Number(this.value), prop = lyrPropMap[id]; if (isNaN(val)) return;
                var lock = state.settings.uniformScale !== false;
                sc.layers.forEach(function (l) {
                    if (sc.selectedLayerIds.indexOf(l.id) === -1) return;
                    if (lock && (prop === 'scaleX' || prop === 'scaleY')) { l.scaleX = val; l.scaleY = val; } else l[prop] = val;
                });
                renderLayerList(); engine.render(); saveState();
            });
        });

        // VFX & COMPOSITING STUDIO
        document.querySelectorAll('[data-lightrig]').forEach(function (btn) { btn.addEventListener('click', function () { callHost('buildLightingRigInAE("' + btn.dataset.lightrig + '")', function (r) { showToast(r.ok ? ('Lights: ' + btn.dataset.lightrig) : r.error, r.ok ? 'success' : 'error'); }); }); });
        document.querySelectorAll('[data-extralight]').forEach(function (btn) { btn.addEventListener('click', function () { callHost('buildExtraLightingRigInAE("' + btn.dataset.extralight + '")', function (r) { showToast(r.ok ? ('Lights: ' + btn.dataset.extralight) : r.error, r.ok ? 'success' : 'error'); }); }); });
        document.querySelectorAll('[data-atmos]').forEach(function (btn) { btn.addEventListener('click', function () { callHost('buildAtmosphereFXInAE("' + btn.dataset.atmos + '")', function (r) { showToast(r.ok ? ('FX: ' + btn.dataset.atmos) : r.error, r.ok ? 'success' : 'error'); }); }); });
        document.querySelectorAll('[data-vfx]').forEach(function (btn) { btn.addEventListener('click', function () { callHost('buildAdvancedVFXInAE("' + btn.dataset.vfx + '")', function (r) { showToast(r.ok ? ('VFX: ' + btn.dataset.vfx) : r.error, r.ok ? 'success' : 'error'); }); }); });
        document.querySelectorAll('[data-compvfx]').forEach(function (btn) { btn.addEventListener('click', function () { callHost('buildCompositingVFXInAE("' + btn.dataset.compvfx + '")', function (r) { showToast(r.ok ? ('FX: ' + btn.dataset.compvfx) : r.error, r.ok ? 'success' : 'error'); }); }); });
        document.querySelectorAll('[data-ultravfx]').forEach(function (btn) { btn.addEventListener('click', function () { callHost('buildUltraVFXInAE("' + btn.dataset.ultravfx + '")', function (r) { showToast(r.ok ? ('VFX: ' + btn.dataset.ultravfx) : r.error, r.ok ? 'success' : 'error'); }); }); });
        document.querySelectorAll('[data-ptnfx]').forEach(function (btn) { btn.addEventListener('click', function () { callHost('buildProtonCompFXInAE("' + btn.dataset.ptnfx + '")', function (r) { showToast(r.ok ? ('Comp FX: ' + btn.dataset.ptnfx) : r.error, r.ok ? 'success' : 'error'); }); }); });
        document.getElementById('cleanEnvBtn').addEventListener('click', function () { callHost('removeTaggedLayers("ANDROMEDA_STAGE_ENV")', function (r) { showToast(r.ok ? (t('msg_vfx_cleaned') + ' (' + (r.removed || 0) + ')') : r.error, r.ok ? 'success' : 'error'); }); });

        // PRESETS
        document.getElementById('presetFilterCat').addEventListener('change', renderPresets);
        document.getElementById('saveOptMedia').addEventListener('change', function () { document.getElementById('saveMediaType').style.display = this.checked ? 'block' : 'none'; });
        document.getElementById('savePresetBtn').addEventListener('click', function () {
            var name = document.getElementById('presetNameInput').value.trim(); if (!name) return showToast(t('msg_write_name'), 'error');
            var sc = getScene(), incCam = document.getElementById('saveOptCam').checked, incSpace = document.getElementById('saveOptSpace').checked;
            var incLayers = document.getElementById('saveOptLayers').checked, incMedia = document.getElementById('saveOptMedia').checked, mediaType = document.getElementById('saveMediaType').value;
            var previewStatic = null, previewGif = null;
            if (incMedia && engine) {
                try { previewStatic = engine.captureSnapshot(240, 135); if (mediaType === 'gif') previewGif = engine.captureAnimatedGIF(192, 108, 12); } catch (e) {}
            }
            state.userPresets.unshift({
                id: uid('preset'), name: name, category: document.getElementById('presetCatInput').value,
                builtin: false, createdAt: new Date().toISOString(), includeLayers: incLayers,
                previewStatic: previewStatic, previewGif: previewGif, previewType: incMedia ? mediaType : null,
                cameras: incCam ? deepClone(sc.cameras) : null, space3D: incSpace ? deepClone(sc.space3D) : null, layers: incLayers ? deepClone(sc.layers) : null
            });
            document.getElementById('presetNameInput').value = ''; saveState(); renderPresets(); renderProfile(); showToast(t('msg_preset_saved'), 'success');
        });

        document.getElementById('exportPresetsBtn').addEventListener('click', function () { downloadJson({ andromedaPresets: state.userPresets }, 'proton-presets.json'); });
        document.getElementById('importPresetsBtn').addEventListener('click', function () { document.getElementById('importFileInput').click(); });
        document.getElementById('settingsExportAllBtn').addEventListener('click', function () { downloadJson(state, 'proton-config-v1_0.json'); showToast(t('msg_cfg_exported'), 'success'); });
        document.getElementById('settingsImportAllBtn').addEventListener('click', function () { document.getElementById('importFileInput').click(); });

        document.getElementById('importFileInput').addEventListener('change', function (e) {
            var file = e.target.files[0]; if (!file) return;
            var reader = new FileReader();
            reader.onload = function (ev) {
                try {
                    var data = JSON.parse(ev.target.result);
                    if (Array.isArray(data.andromedaPresets)) {
                        state.userPresets = data.andromedaPresets.concat(state.userPresets);
                        saveState(); renderPresets(); renderProfile(); showToast(t('msg_presets_imported'), 'success');
                    } else if (Array.isArray(data.scenes)) {
                        state = data; state.scenes = state.scenes.map(migrateScene); state.userPresets = state.userPresets || [];
                        sanitizeWorkspaceState();
                        saveState(); applyThemeSettings(); updatePinButtons(); syncAllUI();
                        if (activePanel === 'workspace') mountWorkspace();
                        showToast(t('msg_cfg_restored'), 'success');
                    } else showToast(t('msg_invalid_json'), 'error');
                } catch (err) { showToast(t('msg_invalid_json'), 'error'); }
            };
            reader.readAsText(file); this.value = '';
        });

        // PROFILE (READ-ONLY DISCORD ACCOUNT + SERVER ROLE + GUMROAD LICENSE) & UPDATE ALERT
        document.getElementById('updateAlertBtn').addEventListener('click', function () {
            cs.openURLInDefaultBrowser(updateDownloadUrl || GUMROAD_LIBRARY_URL);
        });
        document.getElementById('profileDiscordLoginBtn').addEventListener('click', function () { startDiscordSignInFlow(false); });
        document.getElementById('profileJoinServerBtn').addEventListener('click', function () { cs.openURLInDefaultBrowser(DISCORD_URL); });
        document.getElementById('profileJoinServerBtn2').addEventListener('click', function () { cs.openURLInDefaultBrowser(DISCORD_URL); });
        document.getElementById('refreshDiscordRoleBtn').addEventListener('click', refreshDiscordRoleNow);
        document.getElementById('cloudSyncNowBtn').addEventListener('click', saveConfigToCloud);
        document.getElementById('cloudPullNowBtn').addEventListener('click', loadConfigFromCloud);
        document.getElementById('settingsSaveCloudBtn').addEventListener('click', saveConfigToCloud);
        document.getElementById('settingsLoadCloudBtn').addEventListener('click', loadConfigFromCloud);
        document.getElementById('discordSignOutBtn').addEventListener('click', function () {
            state.settings.cloudAuth = null;
            state.settings.lastCloudSync = '';
            saveState();
            renderProfile();
            showToast(t('msg_signed_out'), '');
        });
        document.getElementById('verifyLicenseBtn').addEventListener('click', function () { runGumroadVerification(false, false); });
        document.getElementById('licenseKeyInput').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') runGumroadVerification(false, false);
        });
        document.getElementById('clearLicenseBtn').addEventListener('click', function () {
            var oldKey = state.settings.licenseKey;
            var mid = state.settings.machineId;
            if (window.ProtonCloud && window.ProtonCloud.releaseLicenseSeat && oldKey) {
                window.ProtonCloud.releaseLicenseSeat(oldKey, mid);
            }
            state.settings.licenseKey = '';
            state.settings.licenseVerified = false;
            state.settings.licenseEmail = '';
            state.settings.licenseActivatedAt = '';
            state.settings.licenseTier = '';
            state.settings.licenseActiveDevices = 0;
            saveState();
            renderProfile();
            showToast(t('msg_license_deactivated'), '');
        });
        document.getElementById('buyLicenseBtn').addEventListener('click', function () { cs.openURLInDefaultBrowser(GUMROAD_LIBRARY_URL); });

        // SETTINGS — COLOR THEMES ARE 100% INDEPENDENT FROM NAV LAYOUT & SURFACE!
        ['compWidthInput', 'compHeightInput', 'compFpsInput'].forEach(function (id) {
            document.getElementById(id).addEventListener('change', function () {
                var c = getScene().comp;
                c.width = Math.max(320, Number(document.getElementById('compWidthInput').value) || 1920);
                c.height = Math.max(320, Number(document.getElementById('compHeightInput').value) || 1080);
                c.frameRate = Math.max(12, Number(document.getElementById('compFpsInput').value) || 30);
                renderSceneTabs(); engine.render(); saveState();
            });
        });
        document.querySelectorAll('#themeGrid .theme-card').forEach(function (tc) {
            tc.addEventListener('click', function () {
                var tid = tc.dataset.themeId, tp = THEME_PRESETS[tid] || THEME_PRESETS.proton;
                state.settings.theme = tid;
                state.settings.accent = tp.accent;
                state.settings.accent2 = tp.accent2;
                applyThemeSettings(); renderPresets(); saveState();
            });
        });
        document.getElementById('fontFamilySelect').addEventListener('change', function () { state.settings.font = this.value; applyThemeSettings(); saveState(); });
        document.getElementById('cardSurfaceSelect').addEventListener('change', function () { state.settings.surface = this.value; applyThemeSettings(); saveState(); });
        document.querySelectorAll('[data-navlayout]').forEach(function (btn) {
            btn.addEventListener('click', function () { state.settings.navLayout = btn.dataset.navlayout; applyThemeSettings(); saveState(); });
        });
        document.querySelectorAll('[data-previewmedia]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                state.settings.showLayerMedia = (btn.dataset.previewmedia === 'media');
                applyThemeSettings(); saveState();
                showToast(state.settings.showLayerMedia ? t('msg_preview_media') : t('msg_preview_boxes'), '');
            });
        });
        document.querySelectorAll('[data-lang]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                state.settings.lang = btn.dataset.lang;
                applyThemeSettings();
                syncAllUI();
                saveState();
            });
        });
        document.getElementById('accentColor1').addEventListener('input', function () { state.settings.accent = this.value; applyThemeSettings(); renderPresets(); saveState(); });
        document.getElementById('accentColor2').addEventListener('input', function () { state.settings.accent2 = this.value; applyThemeSettings(); saveState(); });
        document.getElementById('guiScaleSlider').addEventListener('input', function () { state.settings.guiScale = Number(this.value) || 100; applyThemeSettings(); saveState(); });
        document.getElementById('glowIntensitySlider').addEventListener('input', function () { state.settings.glowIntensity = Number(this.value); applyThemeSettings(); saveState(); });
        document.getElementById('uiRadiusSlider').addEventListener('input', function () { state.settings.uiRadius = Number(this.value) || 12; applyThemeSettings(); saveState(); });
        document.getElementById('cardOpacitySlider').addEventListener('input', function () { state.settings.cardOpacity = Number(this.value) || 78; applyThemeSettings(); saveState(); });

        ['uiAnimToggle:uiAnim', 'stardustToggle:stardust', 'hudTeleToggle:showHudTele', 'safeGuidesToggle:showSafeGuides', 'compactDensityToggle:compact', 'showGridToggle:showGrid', 'fastModeToggle:fastMode'].forEach(function (pair) {
            var p = pair.split(':');
            document.getElementById(p[0]).addEventListener('change', function () { state.settings[p[1]] = this.checked; applyThemeSettings(); saveState(); });
        });

        // CAMERA LENSES & UTILITIES
        document.querySelectorAll('[data-lens]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var mm = Number(btn.dataset.lens) || 50, cam = getActiveCam();
                cam.rig.focalLength = mm;
                cam.keyframes.forEach(function (k) { k.focalLength = mm; });
                document.querySelectorAll('[data-lens]').forEach(function (b) { b.classList.toggle('active', b === btn); });
                syncRigControls(); renderKeyframeList(); engine.render(); saveState();
            });
        });
        document.getElementById('camReversePathBtn').addEventListener('click', function () {
            var cam = getActiveCam(); if (cam.keyframes.length < 2) return;
            var durs = cam.keyframes.map(function (k) { return k.duration; });
            cam.keyframes.reverse();
            cam.keyframes.forEach(function (k, i) { k.duration = i === 0 ? 0 : (durs[i] || 2.0); });
            syncAllUI(); saveState(); showToast(t('msg_cam_reversed'), 'success');
        });
        document.getElementById('camMirrorXBtn').addEventListener('click', function () {
            var cam = getActiveCam();
            cam.keyframes.forEach(function (k) { k.pos.x = -k.pos.x; k.poi.x = -k.poi.x; k.roll = -k.roll; });
            syncAllUI(); saveState(); showToast(t('msg_cam_mirrored'), 'success');
        });
        document.getElementById('camResetFlatBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam();
            var baseZ = -Math.round(sc.comp.width * ((cam.rig.focalLength || 50) / 36.0));
            cam.keyframes = [{ id: uid('kf'), label: 'Base', pos: { x: 0, y: 0, z: baseZ }, poi: { x: 0, y: 0, z: 0 }, rotX: 0, rotY: 0, roll: 0, focalLength: cam.rig.focalLength || 50, duration: 0, ease: 82, curve: [0.65,0,0.35,1] }];
            sc.selectedKfIds = [cam.keyframes[0].id]; playTime = 0; syncAllUI(); saveState();
        });
        document.getElementById('aeBakeCamBtn').addEventListener('click', function () {
            callHost('bakeCameraRigInAE()', function (r) { showToast(r.ok ? ('Baked ' + (r.frames || 0) + ' frames') : r.error, r.ok ? 'success' : 'error'); });
        });
        document.getElementById('aeShakeCtrlBtn').addEventListener('click', function () {
            callHost('createCameraShakeControllerInAE()', function (r) { showToast(r.ok ? 'Ptn Shake Controller OK' : r.error, r.ok ? 'success' : 'error'); });
        });

        // FOCUS (AUTO-FRAME ON CHOSEN KEYFRAME, RACK FOCUS A->B, LOCK AE POI)
        document.getElementById('aeLockCamToLayerBtn').addEventListener('click', function () {
            callHost('lockCameraToSelectedLayerInAE()', function (r) { showToast(r.ok ? ('Locked: ' + r.target) : r.error, r.ok ? 'success' : 'error'); });
        });
        document.getElementById('autoFrameSelLayerBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam();
            var target = sc.layers.find(function (l) { return sc.selectedLayerIds.indexOf(l.id) !== -1; }) || sc.layers[0];
            if (!target) return showToast(t('msg_import_first'), 'error');
            var kf = resolveAutoFrameTargetKf(sc, cam);
            if (!kf) return;

            var fill = Math.max(20, Math.min(120, Number(document.getElementById('focusAutoFillPct').value) || 75)) / 100;
            var effW = (target.width || 640) * ((target.scaleX || 100) / 100);
            var zoomPx = sc.comp.width * ((kf.focalLength || cam.rig.focalLength || 50) / 36.0);
            var exactDist = Math.max(220, Math.round((effW * zoomPx) / (sc.comp.width * fill)));
            document.getElementById('focusDist').value = exactDist;

            var yaw = Number(document.getElementById('focusYaw').value) || 0;
            var pitch = Number(document.getElementById('focusPitch').value) || 0;
            var roll = Number(document.getElementById('focusRoll').value) || 0;
            kf.pos = computeSphericalCameraPos(target, exactDist, yaw, pitch);
            kf.poi = { x: target.x, y: target.y, z: target.z };
            kf.roll = roll;

            var kfIdx = cam.keyframes.indexOf(kf);
            sc.selectedKfIds = [kf.id];
            var ev = evaluateAndromedaCamera(cam, sc.comp, 0);
            if (kfIdx !== -1 && ev.segEnds && ev.segEnds[kfIdx] !== undefined) {
                playTime = ev.segEnds[kfIdx];
            }
            renderKeyframeList();
            updateTimelineUI();
            engine.render();
            saveState();
            showToast(t('msg_autoframed') + ' (K' + (kfIdx + 1) + ' • ' + exactDist + 'px)', 'success');
        });
        document.getElementById('buildRackFocusBtn').addEventListener('click', function () {
            var sc = getScene(), cam = getActiveCam();
            var lA = sc.layers.find(function (l) { return l.id === document.getElementById('rackLayerA').value; });
            var lB = sc.layers.find(function (l) { return l.id === document.getElementById('rackLayerB').value; });
            if (!lA || !lB) return showToast(t('msg_rack_need_2'), 'error');
            var dist = Number(document.getElementById('focusDist').value) || 1800;
            var dur = Number(document.getElementById('focusDur').value) || 2.0;
            var camPos = { x: Math.round((lA.x + lB.x) / 2), y: Math.round((lA.y + lB.y) / 2), z: Math.min(lA.z, lB.z) - dist };
            cam.rig.dofEnabled = true; cam.rig.dofMode = 'auto'; cam.rig.aperture = 135; cam.rig.blurLevel = 115;
            cam.keyframes = [
                { id: uid('kf'), label: 'Rack A: ' + lA.name, pos: deepClone(camPos), poi: { x: lA.x, y: lA.y, z: lA.z }, rotX: 0, rotY: 0, roll: 0, focalLength: 85, duration: 0, ease: 84, curve: [0.65,0,0.35,1] },
                { id: uid('kf'), label: 'Rack B: ' + lB.name, pos: { x: camPos.x + 80, y: camPos.y, z: camPos.z + 120 }, poi: { x: lB.x, y: lB.y, z: lB.z }, rotX: 0, rotY: 0, roll: 0, focalLength: 85, duration: dur, ease: 86, curve: [0.65,0,0.35,1] }
            ];
            sc.selectedKfIds = [cam.keyframes[0].id]; playTime = 0; syncAllUI(); saveState();
            showToast(t('msg_rack_built'), 'success');
        });

        // SPACE 3D EXTRA TOOLS
        document.getElementById('layoutWaveBtn').addEventListener('click', function () {
            var sc = getScene(), targets = sc.selectedLayerIds.length > 1 ? sc.layers.filter(function (l) { return sc.selectedLayerIds.indexOf(l.id) !== -1; }) : sc.layers;
            if (targets.length === 0) return showToast(t('msg_import_first'), 'error');
            var gapX = sc.space3D.stepX || 520, ampY = sc.space3D.stepY || 320, gapZ = sc.space3D.stepZ || 220;
            targets.forEach(function (l, i) {
                l.x = Math.round((i - (targets.length - 1) / 2) * gapX);
                l.y = Math.round(Math.sin(i * 0.85) * ampY);
                l.z = Math.round(i * gapZ);
            });
            renderLayerList(); engine.render(); saveState(); showToast(t('msg_wave_applied'), 'success');
        });
        document.getElementById('layoutFloorSnapBtn').addEventListener('click', function () {
            var sc = getScene(), floorY = sc.comp.height * 0.5;
            var targets = sc.selectedLayerIds.length > 0 ? sc.layers.filter(function (l) { return sc.selectedLayerIds.indexOf(l.id) !== -1; }) : sc.layers;
            targets.forEach(function (l) { l.y = Math.round(floorY - ((l.height || 360) * ((l.scaleY || 100) / 100)) / 2); });
            renderLayerList(); engine.render(); saveState(); showToast(t('msg_floor_snapped'), 'success');
        });
        document.getElementById('mirrorLayersXBtn').addEventListener('click', function () {
            var sc = getScene();
            var targets = sc.selectedLayerIds.length > 0 ? sc.layers.filter(function (l) { return sc.selectedLayerIds.indexOf(l.id) !== -1; }) : sc.layers;
            targets.forEach(function (l) { l.x = -l.x; l.ry = -(l.ry || 0); });
            renderLayerList(); engine.render(); saveState();
        });
        document.getElementById('resetLayerRotsBtn').addEventListener('click', function () {
            var sc = getScene();
            var targets = sc.selectedLayerIds.length > 0 ? sc.layers.filter(function (l) { return sc.selectedLayerIds.indexOf(l.id) !== -1; }) : sc.layers;
            targets.forEach(function (l) { l.rx = 0; l.ry = 0; l.rz = 0; });
            renderLayerList(); engine.render(); saveState();
        });

        // ABOUT LINKS & WELCOME / LICENSE GATE OVERLAY
        document.getElementById('openGumroadBtn').addEventListener('click', function () { cs.openURLInDefaultBrowser(GUMROAD_URL); });
        document.getElementById('openDiscordBtn').addEventListener('click', function () { cs.openURLInDefaultBrowser(DISCORD_URL); });
        var quickBugBtn = document.getElementById('reportBugQuickBtn');
        if (quickBugBtn) {
            quickBugBtn.addEventListener('click', function () {
                if (!window.ProtonCloud || !window.ProtonCloud.submitBugReport) return;
                var isEs = state.settings.lang === 'es';
                var title = prompt(isEs ? 'Título breve del bug o sugerencia:' : 'Short bug or suggestion title:');
                if (!title || !title.trim()) return;
                var desc = prompt(isEs ? 'Describe qué ocurrió y los pasos:' : 'Describe what happened and steps:');
                if (!desc || !desc.trim()) return;
                var aeVer = (cs && cs.hostEnvironment && cs.hostEnvironment.appVersion) ? ('AE ' + cs.hostEnvironment.appVersion) : 'After Effects';
                window.ProtonCloud.submitBugReport(state.settings.cloudAuth, {
                    type: 'bug',
                    title: title.trim(),
                    description: desc.trim(),
                    aeVersion: aeVer
                }, function (r) {
                    showToast(
                        r && r.ok
                            ? (isEs ? 'Reporte enviado al foro de soporte en Discord' : 'Bug report sent to Discord support forum')
                            : (isEs ? 'Error al enviar reporte' : 'Failed to send bug report'),
                        r && r.ok ? 'success' : 'error'
                    );
                });
            });
        }
        document.getElementById('welcomeVerifyKeyBtn').addEventListener('click', function () { runGumroadVerification(false, true); });
        document.getElementById('welcomeLicenseInput').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') runGumroadVerification(false, true);
        });
        document.getElementById('welcomeGetKeyBtn').addEventListener('click', function () { cs.openURLInDefaultBrowser(GUMROAD_LIBRARY_URL); });
        document.getElementById('welcomeLoginDiscordBtn').addEventListener('click', function () { startDiscordSignInFlow(true); });
        document.getElementById('welcomeDiscordBtn').addEventListener('click', function () { cs.openURLInDefaultBrowser(DISCORD_URL); });
        document.getElementById('welcomeEnterBtn').addEventListener('click', function () {
            if (!isLicenseUnlocked()) {
                var wb = document.getElementById('welcomeLicenseBox');
                if (wb) { wb.classList.remove('shake-error'); void wb.offsetWidth; wb.classList.add('shake-error'); }
                var wi = document.getElementById('welcomeLicenseInput');
                if (wi) wi.focus();
                showToast(t('msg_enter_key_unlock'), 'error');
                return;
            }
            document.getElementById('welcomeOverlay').classList.remove('visible');
            state.settings.welcomeSeenV1 = true;
            saveState();
        });
        document.getElementById('openWelcomeBtn').addEventListener('click', function () {
            document.getElementById('welcomeOverlay').classList.add('visible');
        });

        // GLOBAL FOOTER ACTIONS + 3 ESSENTIAL GLOBAL AE TOOLS
        document.getElementById('aeOrganizeProjBtn').addEventListener('click', function () {
            callHost('autoOrganizeProjectInAE()', function (r) { showToast(r.ok ? (t('msg_proj_organized') + ' (' + (r.moved || 0) + ')') : r.error, r.ok ? 'success' : 'error'); });
        });
        document.getElementById('aePrecompEachBtn').addEventListener('click', function () {
            callHost('precompSelectedIndividuallyInAE()', function (r) { showToast(r.ok ? (t('msg_precomped') + ' (' + (r.count || 0) + ')') : r.error, r.ok ? 'success' : 'error'); });
        });
        document.getElementById('aeNullPerLayerBtn').addEventListener('click', function () {
            callHost('nullPerLayerInAE()', function (r) { showToast(r.ok ? (t('msg_nulls_created') + ' (' + (r.count || 0) + ')') : r.error, r.ok ? 'success' : 'error'); });
        });

        document.getElementById('footerImportBtn').addEventListener('click', function () {
            if (!cs.isInCEP()) return showToast(t('msg_open_ae'), '');
            callHost('andromedaImportLayers("{}")', function (res) {
                if (!res || !res.ok) return showToast(res && res.error ? res.error : 'Import error', 'error');
                var sc = getScene(); if (res.comp) sc.comp = res.comp;
                sc.layers = res.layers || []; sc.selectedLayerIds = [];
                preloadSceneLayerAssets(sc); syncAllUI(); saveState();
                showToast(sc.layers.length + ' ' + t('msg_layers_imported'), 'success');
            });
        });
        document.getElementById('footerRestoreBtn').addEventListener('click', restoreOriginalLayersInAE);
        document.getElementById('footerCleanBtn').addEventListener('click', function () {
            callHost('removeTaggedLayers("ANDROMEDA_STAGE_CAM")', function (r) {
                showToast(r.ok ? (t('msg_rig_cleaned') + ' (' + (r.removed || 0) + ')') : r.error, r.ok ? 'success' : 'error');
            });
        });

        document.getElementById('applyAeBtn').addEventListener('click', function () {
            if (!isLicenseUnlocked()) {
                switchPanel('profile');
                return showToast(t('msg_license_required'), 'error');
            }
            var sc = getScene(), activeCam = getActiveCam();
            var enabledCams = sc.cameras.filter(function (c) { return c.enabled !== false && c.keyframes.length > 0; });
            var cleanLayers = sc.layers.map(function (l) { var cl = deepClone(l); delete cl.aeMotionTrack; return cl; });
            var payload = {
                applyLayers: cleanLayers.length > 0, applyCamera: enabledCams.length > 0,
                replacePrevious: activeCam.rig.replacePrevious !== false,
                startAtPlayhead: Boolean(activeCam.rig.startAtPlayhead),
                sequenceMultiCam: Boolean(sc.sequenceMultiCam),
                refFocalLength: activeCam.rig.focalLength || 50,
                layers: cleanLayers, groups: sc.groups || [], cameras: enabledCams, space3D: sc.space3D
            };
            var escaped = JSON.stringify(payload).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            callHost("applyAndromedaStage('" + escaped + "')", function (res) {
                if (res && res.ok) {
                    if (res.comp) { sc.comp = res.comp; updateCompInputs(); renderSceneTabs(); engine.render(); }
                    if (res.mode === 'browser-sim') showToast(t('msg_sim_ok'), 'success');
                    else showToast(t('msg_applied_ae') + ' (' + res.camCount + ' cam, ' + (res.groupsCreated || 0) + ' grp, ' + res.layersUpdated + ' ' + t('lbl_layer_plural') + ')', 'success');
                } else showToast(res && res.error ? res.error : 'AE Error', 'error');
            });
        });
    }

    function downloadJson(obj, filename) {
        var blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a'); a.href = url; a.download = filename; a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    function init() {
        loadState();
        initTooltips();
        engine = new AndromedaEngine3D(document.getElementById('viewport3d'), {
            onSelectionChange: function () { renderKeyframeList(); renderLayerList(); updateSelectionBadge(); },
            onTransformChange: function () { renderKeyframeList(); renderLayerList(); saveState(); },
            onTelemetry: function (info) {
                document.getElementById('telePos').textContent = Math.round(info.pos.x) + ', ' + Math.round(info.pos.y) + ', ' + Math.round(info.pos.z);
                document.getElementById('teleLens').textContent = Math.round(info.focal) + 'mm';
                document.getElementById('teleFocus').textContent = Math.round(info.focusDist) + 'px';
                document.getElementById('teleLayers').textContent = info.layers;
                var pill = document.getElementById('teleDofPill');
                pill.textContent = info.dofOn ? 'DOF ON' : 'DOF OFF';
                pill.style.opacity = info.dofOn ? '1' : '0.45';
            }
        });
        curveEd = new AndromedaCurveEditor(document.getElementById('curveCanvas'), function (newCurve) {
            var sc = getScene(), cam = getActiveCam();
            cam.keyframes.forEach(function (k) { if (sc.selectedKfIds.indexOf(k.id) !== -1) k.curve = newCurve.slice(); });
            engine.render(); saveState();
        });

        initModularWidgets();
        initScrubInputs();
        applyThemeSettings();
        bindAllEvents();
        syncAllUI();
        enforceLicenseGate();
        if (state.settings.cloudAuth && state.settings.cloudAuth.userId && window.ProtonCloud && window.ProtonCloud.isSupabaseConfigured()) {
            window.ProtonCloud.pullCloudConfig(state.settings.cloudAuth, function (pullRes) {
                if (pullRes && pullRes.ok && pullRes.row) {
                    if (applyCloudRowToState(pullRes.row)) {
                        sanitizeWorkspaceState();
                        saveState();
                        applyThemeSettings();
                        syncAllUI();
                    }
                }
            });
        }
        if (state.settings.licenseKey && state.settings.licenseVerified && window.ProtonCloud && window.ProtonCloud.isGumroadConfigured()) {
            runGumroadVerification(true, false);
        }
        checkForPluginUpdates();
        setTimeout(function () { if (engine) engine.resize(); if (curveEd) curveEd.resize(); }, 120);
        pingAE(true);
    }

    window.addEventListener('error', function (ev) {
        try { showToast('JS Error: ' + (ev.message || 'Unknown') + ' (L' + (ev.lineno || '?') + ')', 'error'); } catch (e) {}
    });

    document.addEventListener('DOMContentLoaded', init);
})();
