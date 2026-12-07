/**
 * Proton v1.0 — CSInterface Bridge (CEP + Browser Simulator)
 */
(function (global) {
    'use strict';

    var SystemPath = {
        USER_DATA: 'userData',
        COMMON_FILES: 'commonFiles',
        MY_DOCUMENTS: 'myDocuments',
        APPLICATION: 'application',
        EXTENSION: 'extension',
        HOST_APPLICATION: 'hostApplication'
    };

    function getNodeRequire() {
        try {
            if (typeof window !== 'undefined' && window.cep_node && typeof window.cep_node.require === 'function') {
                return window.cep_node.require;
            }
        } catch (e) {}
        try {
            if (typeof require === 'function') return require;
        } catch (e2) {}
        return null;
    }

    function CSInterface() {
        this.isCEP = typeof window !== 'undefined' && typeof window.__adobe_cep__ !== 'undefined';
    }

    CSInterface.prototype.isInCEP = function () { return this.isCEP; };

    CSInterface.prototype.getSystemPath = function (pathType) {
        if (this.isCEP && window.__adobe_cep__.getSystemPath) {
            var p = window.__adobe_cep__.getSystemPath(pathType);
            if (p && p.indexOf('file://') === 0) {
                p = decodeURI(p.slice(7));
                if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1);
            }
            return p;
        }
        return '';
    };

    CSInterface.prototype.openURLInDefaultBrowser = function (url) {
        if (!url || !/^https?:\/\//i.test(String(url).trim())) return false;
        var cleanUrl = String(url).trim();
        try {
            if (typeof window.cep !== 'undefined' && window.cep.util && typeof window.cep.util.openURLInDefaultBrowser === 'function') {
                window.cep.util.openURLInDefaultBrowser(cleanUrl);
                return true;
            }
        } catch (e) {}
        // Node.js OS fallback inside CEP
        try {
            var req = getNodeRequire();
            if (req) {
                var cp = req('child_process');
                var plat = (typeof process !== 'undefined' && process.platform) ? process.platform : '';
                if (plat === 'win32') {
                    cp.execFile('rundll32.exe', ['url.dll,FileProtocolHandler', cleanUrl]);
                    return true;
                } else if (plat === 'darwin') {
                    cp.execFile('open', [cleanUrl]);
                    return true;
                } else if (plat) {
                    cp.execFile('xdg-open', [cleanUrl]);
                    return true;
                }
            }
        } catch (e2) {}
        try {
            window.open(cleanUrl, '_blank', 'noopener,noreferrer');
            return true;
        } catch (e3) {}
        return false;
    };

    CSInterface.prototype.evalScript = function (script, callback) {
        if (this.isCEP && window.__adobe_cep__.evalScript) {
            window.__adobe_cep__.evalScript(script, callback || function () {});
        } else {
            if (typeof callback === 'function') {
                setTimeout(function () {
                    if (script.indexOf('andromedaPing') !== -1) {
                        callback(JSON.stringify({ ok: true, mode: 'browser-sim', aeVersion: 'Preview Web' }));
                    } else {
                        callback(JSON.stringify({ ok: true, mode: 'browser-sim', message: 'Simulación web ejecutada.' }));
                    }
                }, 35);
            }
        }
    };

    global.SystemPath = SystemPath;
    global.CSInterface = CSInterface;
    global.AndromedaNodeRequire = getNodeRequire;
})(window);
