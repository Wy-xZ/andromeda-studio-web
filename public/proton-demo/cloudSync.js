/**
 * Proton v1.0 — Andromeda Studio Cloud Sync, Discord OAuth2, Role Sync, Update Checker & Gumroad License Engine
 * - Uses Node.js http/https in CEP (zero CORS issues) with fetch fallback
 * - Strictly isolates each plugin under plugin_configs[PLUGIN_ID] via atomic PostgreSQL JSONB merge
 * - Detects Discord Server role via guilds.members.read + maps via Supabase or config.js
 */
(function (global) {
    'use strict';

    var nodeReq = (typeof global.AndromedaNodeRequire === 'function') ? global.AndromedaNodeRequire() : null;
    if (!nodeReq) {
        try { if (typeof require === 'function') nodeReq = require; } catch (e) {}
    }

    var nodeHttp = null, nodeHttps = null, nodeUrl = null, nodeOs = null, nodeCrypto = null;
    try {
        if (nodeReq) {
            nodeHttp = nodeReq('http');
            nodeHttps = nodeReq('https');
            nodeUrl = nodeReq('url');
            nodeOs = nodeReq('os');
            nodeCrypto = nodeReq('crypto');
        }
    } catch (e) {}

    // Deterministic per-PC Machine ID (reinstalling AE/Proton on the same PC NEVER wastes an extra seat!)
    function getStableMachineId(fallbackId) {
        try {
            if (nodeOs && nodeCrypto) {
                var host = nodeOs.hostname() || 'pc';
                var plat = nodeOs.platform() || 'os';
                var arch = nodeOs.arch() || 'x64';
                var user = '';
                try { user = (nodeOs.userInfo() && nodeOs.userInfo().username) || ''; } catch (e) {}
                var raw = host + '|' + user + '|' + plat + '|' + arch;
                var hash = nodeCrypto.createHash('sha256').update(raw).digest('hex').slice(0, 12).toUpperCase();
                return 'PTN-' + hash;
            }
        } catch (e) {}
        return fallbackId || ('PTN-' + Math.random().toString(36).slice(2, 10).toUpperCase());
    }

    function getDeviceLabel() {
        try {
            if (nodeOs) return (nodeOs.hostname() || 'Desktop') + ' (' + (nodeOs.platform() || 'PC') + ')';
        } catch (e) {}
        return 'Desktop PC';
    }

    function getCfg() {
        return global.PROTON_CONFIG || {};
    }

    function normalizeSupabaseBaseUrl(rawUrl) {
        var u = String(rawUrl || '').trim().replace(/\/+$/, '');
        u = u.replace(/\/(?:rest|auth)\/v1(?:\/.*)?$/i, '');
        return u.replace(/\/+$/, '');
    }

    function validateSupabaseConfig() {
        var c = getCfg();
        var url = normalizeSupabaseBaseUrl(c.SUPABASE_URL || '');
        var key = String(c.SUPABASE_ANON_KEY || '').trim();
        if (!url) {
            return { ok: false, error: 'Missing SUPABASE_URL in client/config.js (copy Project URL from Supabase -> Settings -> Data API).' };
        }
        if (url.indexOf('sb_secret_') === 0 || url.indexOf('sb_publishable_') === 0) {
            return { ok: false, error: 'SUPABASE_URL contains an API key instead of your Project URL (https://xxxx.supabase.co). Fix client/config.js.' };
        }
        if (!/^https?:\/\/[a-z0-9.-]+/i.test(url)) {
            return { ok: false, error: 'SUPABASE_URL must be a valid https://xxxx.supabase.co URL in client/config.js.' };
        }
        if (!key || key.length < 12) {
            return { ok: false, error: 'Missing SUPABASE_ANON_KEY (Publishable key) in client/config.js.' };
        }
        return { ok: true, url: url, key: key };
    }

    function isSupabaseConfigured() {
        return validateSupabaseConfig().ok;
    }

    function isGumroadConfigured() {
        var c = getCfg();
        return Boolean((c.GUMROAD_PRODUCT_ID && c.GUMROAD_PRODUCT_ID.trim()) || (c.GUMROAD_PRODUCT_PERMALINK && c.GUMROAD_PRODUCT_PERMALINK.trim()));
    }

    function compareVersions(a, b) {
        var pa = String(a || '0').replace(/^v/i, '').split('.').map(function (n) { return parseInt(n, 10) || 0; });
        var pb = String(b || '0').replace(/^v/i, '').split('.').map(function (n) { return parseInt(n, 10) || 0; });
        var len = Math.max(pa.length, pb.length);
        for (var i = 0; i < len; i++) {
            var na = pa[i] || 0, nb = pb[i] || 0;
            if (na > nb) return 1;
            if (na < nb) return -1;
        }
        return 0;
    }

    // Universal HTTPS/HTTP request (Node.js in CEP -> zero CORS, User-Agent + Redirects; fetch fallback in browser)
    function httpRequest(opts, cb, _redirects) {
        var method = opts.method || 'GET';
        var headers = Object.assign({
            'User-Agent': 'Proton-AE-Plugin/1.0 (Andromeda Studio)',
            'Accept': 'application/json'
        }, opts.headers || {});
        var body = opts.body || null;
        var redirCount = _redirects || 0;

        if (nodeHttps && nodeUrl) {
            try {
                var parsed = nodeUrl.parse(opts.url);
                var mod = parsed.protocol === 'http:' ? nodeHttp : nodeHttps;
                var reqOpts = {
                    hostname: parsed.hostname,
                    port: parsed.port || (parsed.protocol === 'http:' ? 80 : 443),
                    path: parsed.path,
                    method: method,
                    headers: headers,
                    timeout: 15000
                };
                if (body && !headers['Content-Length']) {
                    reqOpts.headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
                }
                var req = mod.request(reqOpts, function (res) {
                    var st = res.statusCode || 0;
                    if ((st === 301 || st === 302 || st === 307 || st === 308) && res.headers && res.headers.location && redirCount < 3) {
                        var nextUrl = res.headers.location;
                        if (nextUrl.indexOf('http') !== 0) {
                            nextUrl = parsed.protocol + '//' + parsed.host + nextUrl;
                        }
                        res.resume();
                        return httpRequest(Object.assign({}, opts, { url: nextUrl }), cb, redirCount + 1);
                    }
                    var chunks = [];
                    res.on('data', function (d) { chunks.push(d); });
                    res.on('end', function () {
                        var raw = Buffer.concat(chunks).toString('utf8');
                        var json = null;
                        try { json = JSON.parse(raw); } catch (e) {}
                        cb(null, { status: st, ok: st >= 200 && st < 300, raw: raw, json: json });
                    });
                });
                req.on('timeout', function () { req.destroy(); cb(new Error('Request timed out')); });
                req.on('error', function (err) { cb(err); });
                if (body) req.write(body);
                req.end();
                return;
            } catch (err) {
                cb(err);
                return;
            }
        }

        if (typeof fetch === 'function') {
            fetch(opts.url, { method: method, headers: headers, body: body })
                .then(function (r) {
                    return r.text().then(function (raw) {
                        var json = null;
                        try { json = JSON.parse(raw); } catch (e) {}
                        cb(null, { status: r.status, ok: r.ok, raw: raw, json: json });
                    });
                })
                .catch(function (err) { cb(err); });
        } else {
            cb(new Error('Network unavailable'));
        }
    }

    // ============================================================
    // 1. GUMROAD LICENSE API v2 + MULTI-DEVICE SEAT CONTROL (2 vs 5 PCs)
    // ============================================================
    function resolveTierFromPurchase(purchase, matchedFiveProduct) {
        var cfg = getCfg();
        if (matchedFiveProduct) {
            return { maxDevices: 5, tierName: 'Studio (5 Devices)' };
        }
        var rawVar = purchase ? (purchase.variants || purchase.variant_name || purchase.product_name || '') : '';
        var variantStr = (typeof rawVar === 'string' ? rawVar : JSON.stringify(rawVar)).toLowerCase();
        var rules = Array.isArray(cfg.GUMROAD_TIER_LIMITS) ? cfg.GUMROAD_TIER_LIMITS : [];
        for (var i = 0; i < rules.length; i++) {
            var r = rules[i];
            if (r && r.match && variantStr.indexOf(String(r.match).toLowerCase()) !== -1) {
                return {
                    maxDevices: Math.max(1, Number(r.maxDevices) || 2),
                    tierName: r.label || ('Plan (' + (r.maxDevices || 2) + ' Devices)')
                };
            }
        }
        var defMax = Math.max(1, Number(cfg.DEFAULT_MAX_DEVICES) || 2);
        return {
            maxDevices: defMax,
            tierName: defMax === 5 ? 'Studio (5 Devices)' : ('Personal (' + defMax + ' Devices)')
        };
    }

    function claimLicenseSeat(licenseKey, machineId, maxDevices, tierName, extra, cb) {
        if (typeof extra === 'function') { cb = extra; extra = {}; }
        extra = extra || {};
        var supa = validateSupabaseConfig();
        var cfg = getCfg();
        if (!supa.ok) return cb({ ok: true, fallback: true });

        httpRequest({
            url: supa.url + '/rest/v1/rpc/claim_andromeda_license_seat',
            method: 'POST',
            headers: {
                'apikey': supa.key,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                p_plugin_id: cfg.PLUGIN_ID || 'proton',
                p_license_key: String(licenseKey || '').trim().toUpperCase(),
                p_machine_id: String(machineId || getStableMachineId()),
                p_device_name: getDeviceLabel(),
                p_tier_name: String(tierName || ''),
                p_max_devices: Math.max(1, Number(maxDevices) || 2),
                p_discord_id: String(extra.discordId || ''),
                p_buyer_email: String(extra.buyerEmail || '')
            })
        }, function (err, res) {
            if (err || !res || !res.ok || !res.json) {
                // If RPC isn't installed yet on Supabase, allow fallback without breaking existing installs
                return cb({ ok: true, fallback: true });
            }
            var data = Array.isArray(res.json) ? res.json[0] : res.json;
            if (!data || data.allowed === false) {
                var act = (data && data.active_devices) || maxDevices;
                var mx = (data && data.max_devices) || maxDevices;
                return cb({
                    ok: false,
                    code: 'SEAT_LIMIT',
                    activeDevices: act,
                    maxDevices: mx,
                    error: 'Device limit reached (' + act + '/' + mx + ' devices active). Deactivate Proton on another device first.'
                });
            }
            cb({
                ok: true,
                activeDevices: data.active_devices || 1,
                maxDevices: data.max_devices || maxDevices
            });
        });
    }

    function releaseLicenseSeat(licenseKey, machineId, cb) {
        var supa = validateSupabaseConfig();
        var cfg = getCfg();
        if (!supa.ok || !licenseKey) {
            if (cb) cb({ ok: true });
            return;
        }
        httpRequest({
            url: supa.url + '/rest/v1/rpc/release_andromeda_license_seat',
            method: 'POST',
            headers: {
                'apikey': supa.key,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                p_plugin_id: cfg.PLUGIN_ID || 'proton',
                p_license_key: String(licenseKey || '').trim().toUpperCase(),
                p_machine_id: String(machineId || getStableMachineId())
            })
        }, function (err, res) {
            if (cb) cb({ ok: Boolean(!err && res && res.ok) });
        });
    }

    function callGumroadVerifyEndpoint(prodId, prodPermalink, key, incrementUses, cb) {
        var params = [];
        if (prodId) params.push('product_id=' + encodeURIComponent(prodId));
        else if (prodPermalink) params.push('product_permalink=' + encodeURIComponent(prodPermalink));
        params.push('license_key=' + encodeURIComponent(key));
        params.push('increment_uses_count=' + (incrementUses ? 'true' : 'false'));

        httpRequest({
            url: 'https://api.gumroad.com/v2/licenses/verify',
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params.join('&')
        }, cb);
    }

    function verifyGumroadLicense(licenseKey, incrementUses, machineId, extraOpts, cb) {
        if (typeof machineId === 'function') { cb = machineId; machineId = getStableMachineId(); extraOpts = {}; }
        else if (typeof extraOpts === 'function') { cb = extraOpts; extraOpts = {}; }
        extraOpts = extraOpts || {};
        var key = String(licenseKey || '').trim();
        if (!key || key.length < 8) {
            return cb({ ok: false, code: 'EMPTY', error: 'Enter a valid Gumroad license key.' });
        }

        var cfg = getCfg();
        var primaryId = String(cfg.GUMROAD_PRODUCT_ID || '').trim();
        var primaryPerm = String(cfg.GUMROAD_PRODUCT_PERMALINK || '').trim();
        var fiveId = String(cfg.GUMROAD_PRODUCT_ID_5_DEVICES || '').trim();

        if (!primaryId && !primaryPerm && !fiveId) {
            return cb({
                ok: false,
                code: 'NOT_CONFIGURED',
                error: 'Set GUMROAD_PRODUCT_ID (or GUMROAD_PRODUCT_PERMALINK) in client/config.js to verify licenses.'
            });
        }

        function handleGumroadResponse(err, res, matchedFiveProduct) {
            if (err) {
                return cb({ ok: false, code: 'NETWORK', error: 'Connection failed: ' + err.message });
            }
            var data = res && res.json ? res.json : null;
            if (!data) {
                return cb({ ok: false, code: 'BAD_RESPONSE', error: 'Invalid response from Gumroad (HTTP ' + (res && res.status ? res.status : 0) + ').' });
            }
            if (!data.success) {
                // If user configured a separate 5-device product ID, try verifying against it automatically
                if (!matchedFiveProduct && fiveId && (primaryId || primaryPerm)) {
                    return callGumroadVerifyEndpoint(fiveId, '', key, incrementUses, function (err2, res2) {
                        handleGumroadResponse(err2, res2, true);
                    });
                }
                var gMsg = data.message || 'License key not found for this product.';
                if (!primaryId && primaryPerm && gMsg.toLowerCase().indexOf('exist') !== -1) {
                    gMsg += ' (Tip: set GUMROAD_PRODUCT_ID in client/config.js if your product permalink differs from "' + primaryPerm + '").';
                }
                return cb({ ok: false, code: 'INVALID', error: gMsg });
            }
            var p = data.purchase || {};
            if (p.refunded || p.chargebacked || p.disputed) {
                return cb({ ok: false, code: 'REVOKED', error: 'This license has been refunded or revoked.' });
            }
            if (p.subscription_ended_at || p.subscription_failed_at) {
                return cb({ ok: false, code: 'EXPIRED', error: 'This subscription license is no longer active.' });
            }

            var tier = resolveTierFromPurchase(p, matchedFiveProduct);
            var mid = machineId || getStableMachineId();

            // Claim or verify seat in Supabase (true per-device tracking with deactivation support)
            claimLicenseSeat(key, mid, tier.maxDevices, tier.tierName, { discordId: extraOpts.discordId || '', buyerEmail: p.email || '' }, function (seatRes) {
                if (!seatRes.ok) {
                    return cb(seatRes);
                }
                // Fallback limit check if Supabase RPC is not set up yet
                if (seatRes.fallback && incrementUses && typeof data.uses === 'number' && data.uses > tier.maxDevices) {
                    return cb({
                        ok: false,
                        code: 'SEAT_LIMIT',
                        activeDevices: data.uses,
                        maxDevices: tier.maxDevices,
                        error: 'Device limit reached (' + tier.maxDevices + ' devices max for ' + tier.tierName + ').'
                    });
                }
                cb({
                    ok: true,
                    licenseKey: key,
                    uses: data.uses || 1,
                    tierName: tier.tierName,
                    maxDevices: seatRes.maxDevices || tier.maxDevices,
                    activeDevices: seatRes.activeDevices || Math.min(data.uses || 1, tier.maxDevices),
                    email: p.email || '',
                    purchaserName: p.full_name || '',
                    saleDate: p.sale_timestamp || p.created_at || new Date().toISOString(),
                    productName: p.product_name || 'Proton',
                    verifiedAt: new Date().toISOString()
                });
            });
        }

        if (primaryId || primaryPerm) {
            callGumroadVerifyEndpoint(primaryId, primaryPerm, key, incrementUses, function (err, res) {
                handleGumroadResponse(err, res, false);
            });
        } else {
            callGumroadVerifyEndpoint(fiveId, '', key, incrementUses, function (err, res) {
                handleGumroadResponse(err, res, true);
            });
        }
    }

    // ============================================================
    // 2. DISCORD SERVER ROLE DETECTION (VIA DISCORD API + ROLE MAP)
    // ============================================================
    function fetchRemoteRoleMap(cb) {
        var supa = validateSupabaseConfig();
        var cfg = getCfg();
        var localMap = (cfg.DISCORD_ROLE_MAP && typeof cfg.DISCORD_ROLE_MAP === 'object') ? cfg.DISCORD_ROLE_MAP : {};
        if (!supa.ok) return cb(localMap, []);
        var tbl = cfg.ROLES_TABLE || 'andromeda_discord_roles';
        httpRequest({
            url: supa.url + '/rest/v1/' + tbl + '?select=role_id,role_name,priority&order=priority.desc',
            method: 'GET',
            headers: { 'apikey': supa.key }
        }, function (err, res) {
            if (err || !res || !res.ok || !Array.isArray(res.json)) {
                return cb(localMap, []);
            }
            var merged = Object.assign({}, localMap);
            var orderedIds = [];
            res.json.forEach(function (r) {
                if (r && r.role_id && r.role_name) {
                    merged[String(r.role_id)] = String(r.role_name);
                    orderedIds.push(String(r.role_id));
                }
            });
            cb(merged, orderedIds);
        });
    }

    function fetchDiscordServerRole(providerToken, cb) {
        var cfg = getCfg();
        var guildId = String(cfg.DISCORD_GUILD_ID || '').trim();
        if (!providerToken || !guildId) {
            return cb({ ok: false, inServer: false, roleName: '', roleIds: [] });
        }
        httpRequest({
            url: 'https://discord.com/api/v10/users/@me/guilds/' + encodeURIComponent(guildId) + '/member',
            method: 'GET',
            headers: {
                'Authorization': 'Bearer ' + providerToken,
                'Accept': 'application/json'
            }
        }, function (err, res) {
            if (err || !res) {
                return cb({ ok: false, inServer: false, roleName: '', roleIds: [] });
            }
            if (res.status === 404) {
                return cb({ ok: true, inServer: false, roleName: 'Not in Server', roleIds: [] });
            }
            if (!res.ok || !res.json) {
                return cb({ ok: false, inServer: false, roleName: '', roleIds: [] });
            }
            var memberRoles = Array.isArray(res.json.roles) ? res.json.roles.map(String) : [];
            fetchRemoteRoleMap(function (roleMap, priorityIds) {
                var matchedRole = '';
                var checkOrder = priorityIds.concat(Object.keys(roleMap));
                for (var i = 0; i < checkOrder.length; i++) {
                    var rid = String(checkOrder[i]);
                    if (memberRoles.indexOf(rid) !== -1 && roleMap[rid]) {
                        matchedRole = roleMap[rid];
                        break;
                    }
                }
                cb({
                    ok: true,
                    inServer: true,
                    roleName: matchedRole || 'Andromeda Member',
                    roleIds: memberRoles
                });
            });
        });
    }

    // ============================================================
    // 3. DISCORD OAUTH2 VIA SUPABASE + LOCAL CEP CALLBACK SERVER
    // ============================================================
    var activeAuthServer = null;

    function buildCallbackHtml(discordInviteUrl) {
        var inv = discordInviteUrl || 'https://discord.gg/j6PA3VUUQj';
        return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Andromeda Studio — Proton</title>' +
            '<style>' +
            '*{box-sizing:border-box;margin:0;padding:0}' +
            'body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:#07080d;color:#f3f4f8;font-family:system-ui,-apple-system,Segoe UI,sans-serif;padding:20px}' +
            '.box{max-width:410px;width:100%;background:linear-gradient(165deg,#161826,#0b0c13);border:1px solid rgba(255,255,255,.13);border-radius:18px;padding:28px 24px;text-align:center;box-shadow:0 24px 64px rgba(0,0,0,.7)}' +
            '.badge{display:inline-block;padding:4px 10px;border-radius:99px;background:rgba(16,185,129,.15);border:1px solid rgba(16,185,129,.35);color:#6ee7b7;font-size:11px;font-weight:700;margin-bottom:14px}' +
            'h1{font-size:20px;margin-bottom:8px;letter-spacing:-.01em}' +
            'p{font-size:13px;color:#9ba3b4;line-height:1.5;margin-bottom:18px}' +
            '.btn{display:inline-block;width:100%;padding:11px 16px;border-radius:99px;text-decoration:none;font-weight:600;font-size:13px;color:#fff;background:linear-gradient(135deg,#5865F2,#4338ca);border:1px solid rgba(255,255,255,.22);margin-bottom:10px}' +
            '.sub{font-size:11px;color:#646b7a}' +
            '</style></head><body><div class="box">' +
            '<div class="badge" id="st">CONNECTING...</div>' +
            '<h1 id="hd">Syncing with Proton</h1>' +
            '<p id="msg">Transferring your Discord session securely to After Effects...</p>' +
            '<a class="btn" href="' + inv + '" target="_blank" rel="noopener">Join Andromeda Studio Discord Server</a>' +
            '<div class="sub">You can close this browser tab once connected.</div>' +
            '</div><script>' +
            '(function(){' +
            'var h = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));' +
            'var q = new URLSearchParams(window.location.search || "");' +
            'var payload = {' +
            '  access_token: h.get("access_token") || q.get("access_token") || "",' +
            '  refresh_token: h.get("refresh_token") || q.get("refresh_token") || "",' +
            '  provider_token: h.get("provider_token") || q.get("provider_token") || "",' +
            '  auth_code: q.get("code") || h.get("code") || "",' +
            '  expires_in: Number(h.get("expires_in") || 3600),' +
            '  error: q.get("error_description") || h.get("error_description") || q.get("error") || ""' +
            '};' +
            'fetch("/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })' +
            '.then(function(r){ return r.json().catch(function(){ return {}; }); })' +
            '.then(function(resp){' +
            '  if((payload.access_token || payload.auth_code) && (!resp || resp.ok !== false)){ document.getElementById("st").textContent="CONNECTED ✓"; document.getElementById("hd").textContent="Discord Connected!"; document.getElementById("msg").textContent="Your Andromeda Studio account and Discord role are now synced in After Effects. Join our Discord server below for updates & bug reports."; }' +
            '  else { document.getElementById("st").textContent="AUTH ERROR"; document.getElementById("hd").textContent="Could not sign in"; document.getElementById("msg").textContent=(resp && resp.error) || payload.error || "No access token returned."; }' +
            '}).catch(function(){ document.getElementById("st").textContent="ERROR"; });' +
            '})();</script></body></html>';
    }

    function fetchSupabaseUser(accessToken, cb) {
        var supa = validateSupabaseConfig();
        if (!supa.ok) return cb({ ok: false, error: supa.error });
        httpRequest({
            url: supa.url + '/auth/v1/user',
            method: 'GET',
            headers: {
                'apikey': supa.key,
                'Authorization': 'Bearer ' + accessToken
            }
        }, function (err, res) {
            if (err || !res || !res.ok || !res.json) {
                return cb({ ok: false, error: (res && res.json && res.json.msg) || (err && err.message) || 'Failed to read Discord profile.' });
            }
            var u = res.json;
            var meta = u.user_metadata || {};
            var claims = meta.custom_claims || {};
            var displayName = claims.global_name || meta.full_name || meta.name || meta.preferred_username || (u.email ? u.email.split('@')[0] : 'Creator');
            var handle = meta.name || meta.preferred_username || meta.full_name || displayName;
            var avatar = meta.avatar_url || meta.picture || '';
            var discordId = String(
                meta.provider_id ||
                meta.sub ||
                (Array.isArray(u.identities) && u.identities[0] && u.identities[0].id) ||
                ''
            );
            cb({
                ok: true,
                user: {
                    id: u.id,
                    discordId: discordId,
                    email: u.email || '',
                    displayName: displayName,
                    discordHandle: handle,
                    avatarUrl: avatar
                }
            });
        });
    }

    function refreshSession(refreshToken, cb) {
        var supa = validateSupabaseConfig();
        if (!supa.ok || !refreshToken) return cb({ ok: false });
        httpRequest({
            url: supa.url + '/auth/v1/token?grant_type=refresh_token',
            method: 'POST',
            headers: {
                'apikey': supa.key,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ refresh_token: refreshToken })
        }, function (err, res) {
            if (err || !res || !res.ok || !res.json || !res.json.access_token) {
                return cb({ ok: false });
            }
            cb({
                ok: true,
                accessToken: res.json.access_token,
                refreshToken: res.json.refresh_token || refreshToken,
                expiresAt: Date.now() + ((res.json.expires_in || 3600) * 1000)
            });
        });
    }

    function signInWithDiscord(openBrowserFn, cb) {
        var cfg = getCfg();
        var supa = validateSupabaseConfig();
        if (!supa.ok) {
            return cb({ ok: false, code: 'NOT_CONFIGURED', error: supa.error });
        }
        if (!nodeHttp) {
            return cb({ ok: false, code: 'NO_CEP', error: 'Discord sign-in requires After Effects (CEP Node.js).' });
        }

        if (activeAuthServer) {
            try { activeAuthServer.close(); } catch (e) {}
            activeAuthServer = null;
        }

        var basePort = Number(cfg.OAUTH_CALLBACK_PORT) || 48921;
        var finished = false;
        var timeoutId = null;

        function finish(result) {
            if (finished) return;
            finished = true;
            if (timeoutId) clearTimeout(timeoutId);
            if (activeAuthServer) {
                try { activeAuthServer.close(); } catch (e) {}
                activeAuthServer = null;
            }
            cb(result);
        }

        function tryListen(port) {
            var srv = nodeHttp.createServer(function (req, res) {
                if (req.method === 'GET' && req.url.indexOf('/callback') === 0) {
                    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                    res.end(buildCallbackHtml(cfg.DISCORD_INVITE_URL));
                    return;
                }
                if (req.method === 'POST' && req.url === '/session') {
                    var body = '';
                    req.on('data', function (chunk) { body += chunk; });
                    req.on('end', function () {
                        var parsed = null;
                        try { parsed = JSON.parse(body); } catch (e) {}

                        function completeSession(session) {
                            res.writeHead(200, { 'Content-Type': 'application/json' });
                            res.end('{"ok":true}');
                            fetchSupabaseUser(session.accessToken, function (uRes) {
                                if (!uRes.ok) return finish({ ok: false, error: uRes.error });
                                fetchDiscordServerRole(session.providerToken, function (roleRes) {
                                    uRes.user.discordRole = (roleRes && roleRes.roleName) ? roleRes.roleName : '';
                                    uRes.user.inDiscordServer = Boolean(roleRes && roleRes.inServer);
                                    uRes.user.discordRoleIds = (roleRes && roleRes.roleIds) ? roleRes.roleIds : [];
                                    finish({ ok: true, session: session, user: uRes.user });
                                });
                            });
                        }

                        if (parsed && parsed.access_token) {
                            return completeSession({
                                accessToken: parsed.access_token,
                                refreshToken: parsed.refresh_token || '',
                                providerToken: parsed.provider_token || '',
                                expiresAt: Date.now() + ((parsed.expires_in || 3600) * 1000)
                            });
                        }

                        var cancelErr = (parsed && parsed.error) || 'Discord login was cancelled or did not return a session.';
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ ok: false, error: cancelErr }));
                        finish({ ok: false, error: cancelErr });
                    });
                    return;
                }
                res.writeHead(404);
                res.end('Not Found');
            });

            srv.on('error', function (err) {
                if (err.code === 'EADDRINUSE' && port < basePort + 10) {
                    tryListen(port + 1);
                } else {
                    finish({ ok: false, error: 'Local auth callback error: ' + err.message });
                }
            });

            srv.listen(port, '127.0.0.1', function () {
                activeAuthServer = srv;
                var redirectUrl = 'http://localhost:' + port + '/callback';
                var scopes = 'identify email guilds.members.read guilds.join';
                var authUrl = supa.url + '/auth/v1/authorize?provider=discord&scopes=' + encodeURIComponent(scopes) + '&redirect_to=' + encodeURIComponent(redirectUrl);
                var opened = (typeof openBrowserFn === 'function') ? openBrowserFn(authUrl) : false;
                if (opened === false) {
                    return finish({ ok: false, error: 'Could not open system browser. Check your SUPABASE_URL in client/config.js.' });
                }
                timeoutId = setTimeout(function () {
                    finish({ ok: false, code: 'TIMEOUT', error: 'Discord sign-in timed out. Please try again.' });
                }, 180000);
            });
        }

        tryListen(basePort);
    }

    // ============================================================
    // 4. ATOMIC MULTI-PLUGIN CLOUD SYNC (ZERO COLLISIONS ACROSS PLUGINS)
    // ============================================================
    function ensureValidToken(cloudAuth, cb) {
        if (!cloudAuth || !cloudAuth.accessToken) return cb(null);
        if (cloudAuth.expiresAt && Date.now() < cloudAuth.expiresAt - 60000) {
            return cb(cloudAuth.accessToken, cloudAuth);
        }
        if (!cloudAuth.refreshToken) return cb(cloudAuth.accessToken, cloudAuth);
        refreshSession(cloudAuth.refreshToken, function (r) {
            if (r.ok) {
                cloudAuth.accessToken = r.accessToken;
                cloudAuth.refreshToken = r.refreshToken;
                cloudAuth.expiresAt = r.expiresAt;
            }
            cb(cloudAuth.accessToken, cloudAuth);
        });
    }

    function pullCloudConfig(cloudAuth, cb) {
        var supa = validateSupabaseConfig();
        var cfg = getCfg();
        if (!supa.ok || !cloudAuth || !cloudAuth.userId) {
            return cb({ ok: false, error: supa.ok ? 'Not signed in' : supa.error });
        }
        ensureValidToken(cloudAuth, function (token) {
            if (!token) return cb({ ok: false, error: 'Missing token' });
            var tbl = cfg.CLOUD_TABLE || 'andromeda_user_configs';
            httpRequest({
                url: supa.url + '/rest/v1/' + tbl + '?user_id=eq.' + encodeURIComponent(cloudAuth.userId) + '&select=*',
                method: 'GET',
                headers: {
                    'apikey': supa.key,
                    'Authorization': 'Bearer ' + token
                }
            }, function (err, res) {
                if (err || !res || !res.ok || !Array.isArray(res.json)) {
                    return cb({ ok: false, error: (err && err.message) || ('HTTP ' + (res && res.status)) });
                }
                cb({ ok: true, row: res.json[0] || null });
            });
        });
    }

    function pushCloudConfig(cloudAuth, sharedProfile, pluginPayload, cb) {
        var supa = validateSupabaseConfig();
        var cfg = getCfg();
        if (!supa.ok || !cloudAuth || !cloudAuth.userId) {
            if (cb) cb({ ok: false, error: supa.ok ? 'Not signed in' : supa.error });
            return;
        }
        ensureValidToken(cloudAuth, function (token) {
            if (!token) { if (cb) cb({ ok: false, error: 'Missing token' }); return; }
            var pluginId = cfg.PLUGIN_ID || 'proton';
            var nowIso = new Date().toISOString();

            // Primary path: Atomic PostgreSQL RPC jsonb merge (guarantees ZERO collisions between multiple Andromeda plugins!)
            httpRequest({
                url: supa.url + '/rest/v1/rpc/upsert_andromeda_plugin_config',
                method: 'POST',
                headers: {
                    'apikey': supa.key,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    p_plugin_id: pluginId,
                    p_discord_username: cloudAuth.discordHandle || '',
                    p_discord_avatar: cloudAuth.avatarUrl || '',
                    p_shared_profile: sharedProfile,
                    p_plugin_config: pluginPayload,
                    p_discord_id: cloudAuth.discordId || ''
                })
            }, function (rpcErr, rpcRes) {
                if (!rpcErr && rpcRes && rpcRes.ok) {
                    if (cb) cb({ ok: true, syncedAt: nowIso });
                    return;
                }
                // Fallback if RPC isn't installed yet: pull existing row & merge ONLY this pluginId namespace
                var tbl = cfg.CLOUD_TABLE || 'andromeda_user_configs';
                pullCloudConfig(cloudAuth, function (prev) {
                    var existingPlugins = (prev && prev.ok && prev.row && prev.row.plugin_configs && typeof prev.row.plugin_configs === 'object')
                        ? prev.row.plugin_configs : {};
                    var existingShared = (prev && prev.ok && prev.row && prev.row.shared_profile && typeof prev.row.shared_profile === 'object')
                        ? prev.row.shared_profile : {};
                    var mergedLicenses = Object.assign({}, existingShared.licenses || {}, sharedProfile.licenses || {});
                    var mergedShared = Object.assign({}, existingShared, sharedProfile, { licenses: mergedLicenses });
                    existingPlugins[pluginId] = pluginPayload;

                    var bodyObj = {
                        user_id: cloudAuth.userId,
                        discord_id: cloudAuth.discordId || '',
                        discord_username: cloudAuth.discordHandle || '',
                        discord_avatar: cloudAuth.avatarUrl || '',
                        shared_profile: mergedShared,
                        plugin_configs: existingPlugins,
                        updated_at: nowIso
                    };

                    httpRequest({
                        url: supa.url + '/rest/v1/' + tbl + '?on_conflict=user_id',
                        method: 'POST',
                        headers: {
                            'apikey': supa.key,
                            'Authorization': 'Bearer ' + token,
                            'Content-Type': 'application/json',
                            'Prefer': 'resolution=merge-duplicates,return=minimal'
                        },
                        body: JSON.stringify(bodyObj)
                    }, function (err, res) {
                        if (cb) cb({ ok: Boolean(!err && res && res.ok), syncedAt: nowIso, error: err ? err.message : (!res || !res.ok ? ('HTTP ' + (res && res.status)) : null) });
                    });
                });
            });
        });
    }

    // ============================================================
    // 5. PLUGIN UPDATE CHECKER (SUPABASE RELEASES TABLE OR JSON URL)
    // ============================================================
    function checkPluginUpdate(cb) {
        var cfg = getCfg();
        var curVer = cfg.PLUGIN_VERSION || '1.0';
        var fallbackUrl = cfg.UPDATE_DOWNLOAD_URL || cfg.GUMROAD_LIBRARY_URL || 'https://gumroad.com/library';

        if (cfg.FORCE_SHOW_UPDATE_BTN) {
            return cb({ ok: true, hasUpdate: true, latestVersion: curVer, downloadUrl: fallbackUrl, releaseNotes: '' });
        }

        if (cfg.UPDATE_CHECK_URL && /^https?:\/\//i.test(cfg.UPDATE_CHECK_URL.trim())) {
            return httpRequest({ url: cfg.UPDATE_CHECK_URL.trim(), method: 'GET' }, function (err, res) {
                if (err || !res || !res.ok || !res.json) return cb({ ok: false, hasUpdate: false });
                var latest = String(res.json.latestVersion || res.json.latest_version || curVer);
                cb({
                    ok: true,
                    hasUpdate: compareVersions(latest, curVer) > 0,
                    latestVersion: latest,
                    downloadUrl: res.json.downloadUrl || res.json.download_url || fallbackUrl,
                    releaseNotes: res.json.releaseNotes || res.json.release_notes || ''
                });
            });
        }

        var supa = validateSupabaseConfig();
        if (!supa.ok) return cb({ ok: false, hasUpdate: false });
        var relTbl = cfg.RELEASES_TABLE || 'andromeda_plugin_releases';
        var pluginId = cfg.PLUGIN_ID || 'proton';
        httpRequest({
            url: supa.url + '/rest/v1/' + relTbl + '?plugin_id=eq.' + encodeURIComponent(pluginId) + '&select=*',
            method: 'GET',
            headers: { 'apikey': supa.key }
        }, function (err, res) {
            if (err || !res || !res.ok || !Array.isArray(res.json) || !res.json[0]) {
                return cb({ ok: false, hasUpdate: false });
            }
            var row = res.json[0];
            var latest = String(row.latest_version || curVer);
            cb({
                ok: true,
                hasUpdate: compareVersions(latest, curVer) > 0,
                latestVersion: latest,
                downloadUrl: row.download_url || fallbackUrl,
                releaseNotes: row.release_notes || ''
            });
        });
    }

    // ============================================================
    // 6. ANDROMEDA BOT BRIDGE (SEAT LINK, BOT ACTIONS & BUG REPORTS)
    // ============================================================
    function linkDiscordToSeats(discordId, licenseKey, machineId, cb) {
        var supa = validateSupabaseConfig();
        if (!supa.ok || !discordId) { if (cb) cb({ ok: false }); return; }
        httpRequest({
            url: supa.url + '/rest/v1/rpc/link_discord_to_seats',
            method: 'POST',
            headers: {
                'apikey': supa.key,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                p_discord_id: String(discordId),
                p_license_key: licenseKey ? String(licenseKey).trim().toUpperCase() : null,
                p_machine_id: machineId ? String(machineId) : null
            })
        }, function (err, res) {
            if (cb) cb({ ok: Boolean(!err && res && res.ok) });
        });
    }

    function enqueueBotAction(cloudAuth, actionType, payload, cb) {
        var supa = validateSupabaseConfig();
        if (!supa.ok || !cloudAuth || !cloudAuth.userId || !cloudAuth.discordId) {
            if (cb) cb({ ok: false });
            return;
        }
        ensureValidToken(cloudAuth, function (token) {
            if (!token) { if (cb) cb({ ok: false }); return; }
            httpRequest({
                url: supa.url + '/rest/v1/andromeda_bot_actions',
                method: 'POST',
                headers: {
                    'apikey': supa.key,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=minimal'
                },
                body: JSON.stringify({
                    user_id: cloudAuth.userId,
                    discord_id: String(cloudAuth.discordId),
                    discord_username: cloudAuth.discordHandle || '',
                    action_type: actionType,
                    payload: payload || {},
                    status: 'pending'
                })
            }, function (err, res) {
                if (cb) cb({ ok: Boolean(!err && res && res.ok) });
            });
        });
    }

    function submitBugReport(cloudAuth, report, cb) {
        var supa = validateSupabaseConfig();
        var cfg = getCfg();
        if (!supa.ok) { if (cb) cb({ ok: false, error: supa.error }); return; }

        var headers = {
            'apikey': supa.key,
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal'
        };
        if (cloudAuth && cloudAuth.accessToken) {
            headers['Authorization'] = 'Bearer ' + cloudAuth.accessToken;
        }

        var osLabel = nodeOs ? (nodeOs.platform() + ' ' + nodeOs.release()) : 'Desktop';
        httpRequest({
            url: supa.url + '/rest/v1/andromeda_bug_reports',
            method: 'POST',
            headers: headers,
            body: JSON.stringify({
                user_id: (cloudAuth && cloudAuth.userId) ? cloudAuth.userId : null,
                discord_id: (cloudAuth && cloudAuth.discordId) ? String(cloudAuth.discordId) : '',
                author_name: (cloudAuth && (cloudAuth.discordHandle || cloudAuth.displayName)) || 'Proton User',
                report_type: (report && report.type) || 'bug',
                plugin_id: cfg.PLUGIN_ID || 'proton',
                ae_version: (report && report.aeVersion) || 'After Effects',
                os_platform: osLabel,
                title: String((report && report.title) || 'Bug Report').slice(0, 100),
                description: String((report && report.description) || '').slice(0, 1500),
                status: 'open'
            })
        }, function (err, res) {
            if (cb) cb({ ok: Boolean(!err && res && res.ok), error: err ? err.message : null });
        });
    }

    global.ProtonCloud = {
        validateSupabaseConfig: validateSupabaseConfig,
        isSupabaseConfigured: isSupabaseConfigured,
        isGumroadConfigured: isGumroadConfigured,
        getStableMachineId: getStableMachineId,
        verifyGumroadLicense: verifyGumroadLicense,
        claimLicenseSeat: claimLicenseSeat,
        releaseLicenseSeat: releaseLicenseSeat,
        fetchDiscordServerRole: fetchDiscordServerRole,
        signInWithDiscord: signInWithDiscord,
        pullCloudConfig: pullCloudConfig,
        pushCloudConfig: pushCloudConfig,
        checkPluginUpdate: checkPluginUpdate,
        linkDiscordToSeats: linkDiscordToSeats,
        enqueueBotAction: enqueueBotAction,
        submitBugReport: submitBugReport
    };
})(window);
