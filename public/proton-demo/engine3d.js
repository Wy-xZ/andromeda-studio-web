/**
 * Andromeda Stage v6.0 — Expanded 1:1 AE 3D Viewport Engine
 * Features:
 *  - Expanded 3D World Grid (±16,000 px, orbit zoom up to 120,000 px)
 *  - Cubic-Bezier Graph Editor curve evaluation + Camera Rotation (rotX, rotY, roll)
 *  - Real Visual Preview: Optimized PNG/JPG thumbnails (<=256px), Real Text rendering,
 *    Lightweight 3D Model wire-box volumes, and live AE Timeline Motion Track playback
 *  - Live Layer Group transforms (offset, rotation, scale, opacity)
 */
(function (global) {
    'use strict';

    function evalCurve(t, curve, fallbackEase) {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        if (global.evaluateAndromedaBezier && Array.isArray(curve) && curve.length === 4) {
            return global.evaluateAndromedaBezier(t, curve);
        }
        var inf = Math.max(0.01, Math.min(1.0, (fallbackEase || 80) / 100));
        var x1 = inf, x2 = 1.0 - inf, u = t;
        for (var i = 0; i < 6; i++) {
            var inv = 1 - u;
            var bx = 3 * inv * inv * u * x1 + 3 * inv * u * u * x2 + u * u * u;
            var dx = 3 * inv * inv * x1 + 6 * inv * u * (x2 - x1) + 3 * u * u * (1 - x2);
            if (Math.abs(dx) < 1e-6) break;
            u -= (bx - t) / dx;
            if (u < 0) u = 0; if (u > 1) u = 1;
        }
        return 3 * (1 - u) * u * u + u * u * u;
    }

    function vSub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
    function vAdd(a, b) { return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }; }
    function vScale(a, s) { return { x: a.x * s, y: a.y * s, z: a.z * s }; }
    function vDot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
    function vCross(a, b) {
        return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
    }
    function vLen(a) { return Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z); }
    function vNorm(a) {
        var l = vLen(a);
        return l > 1e-6 ? { x: a.x / l, y: a.y / l, z: a.z / l } : { x: 0, y: 0, z: 1 };
    }

    function rotateEuler(pt, rxDeg, ryDeg, rzDeg) {
        var rx = (rxDeg * Math.PI) / 180, ry = (ryDeg * Math.PI) / 180, rz = (rzDeg * Math.PI) / 180;
        var cx = Math.cos(rx), sx = Math.sin(rx);
        var cy = Math.cos(ry), sy = Math.sin(ry);
        var cz = Math.cos(rz), sz = Math.sin(rz);
        var x1 = pt.x * cz - pt.y * sz, y1 = pt.x * sz + pt.y * cz, z1 = pt.z;
        var x2 = x1 * cy + z1 * sy, y2 = y1, z2 = -x1 * sy + z1 * cy;
        return { x: x2, y: y2 * cx - z2 * sx, z: y2 * sx + z2 * cx };
    }

    function evaluateCameraAtTime(cam, comp, t) {
        var kfs = (cam && cam.keyframes) ? cam.keyframes : [];
        var rig = (cam && cam.rig) ? cam.rig : {};
        var c = comp || { width: 1920, height: 1080 };
        var defaultFocal = Number(rig.focalLength || 50);
        var defaultZ = -c.width * (defaultFocal / 36.0);

        if (kfs.length === 0) {
            return {
                pos: { x: 0, y: 0, z: defaultZ }, poi: { x: 0, y: 0, z: 0 },
                rotX: 0, rotY: 0, roll: 0, focalLength: defaultFocal,
                totalDuration: 0, segStarts: [0], segEnds: [0]
            };
        }

        var mode = rig.mode || 'overlapping';
        var overlap = Math.max(0, Math.min(0.85, Number(rig.overlap !== undefined ? rig.overlap : 0.45)));

        var segStarts = [0], segEnds = [0];
        for (var k = 1; k < kfs.length; k++) {
            var dur = Math.max(0.1, Number(kfs[k].duration || 2.0));
            var tStart;
            if (k === 1) tStart = 0;
            else if (mode === 'overlapping') {
                var prevDur = Math.max(0.1, Number(kfs[k - 1].duration || 2.0));
                tStart = segStarts[k - 1] + prevDur * (1.0 - overlap);
            } else tStart = segEnds[k - 1];
            segStarts.push(tStart);
            segEnds.push(tStart + dur);
        }

        var totalDuration = segEnds[segEnds.length - 1];
        var pos = { x: Number(kfs[0].pos.x || 0), y: Number(kfs[0].pos.y || 0), z: Number(kfs[0].pos.z || defaultZ) };
        var poi = { x: Number(kfs[0].poi.x || 0), y: Number(kfs[0].poi.y || 0), z: Number(kfs[0].poi.z || 0) };
        var rotX = Number(kfs[0].rotX || 0);
        var rotY = Number(kfs[0].rotY || 0);
        var roll = Number(kfs[0].roll || 0);
        var focal = Number(kfs[0].focalLength || defaultFocal);

        for (var m = 1; m < kfs.length; m++) {
            var durM = Math.max(0.1, segEnds[m] - segStarts[m]);
            var localT = (t - segStarts[m]) / durM;
            var w = evalCurve(localT, kfs[m].curve, kfs[m].ease !== undefined ? kfs[m].ease : 82);
            if (w === 0) continue;

            var prev = kfs[m - 1], cur = kfs[m];
            pos.x += (Number(cur.pos.x || 0) - Number(prev.pos.x || 0)) * w;
            pos.y += (Number(cur.pos.y || 0) - Number(prev.pos.y || 0)) * w;
            pos.z += (Number(cur.pos.z || 0) - Number(prev.pos.z || 0)) * w;

            poi.x += (Number(cur.poi.x || 0) - Number(prev.poi.x || 0)) * w;
            poi.y += (Number(cur.poi.y || 0) - Number(prev.poi.y || 0)) * w;
            poi.z += (Number(cur.poi.z || 0) - Number(prev.poi.z || 0)) * w;

            rotX += (Number(cur.rotX || 0) - Number(prev.rotX || 0)) * w;
            rotY += (Number(cur.rotY || 0) - Number(prev.rotY || 0)) * w;
            roll += (Number(cur.roll || 0) - Number(prev.roll || 0)) * w;
            focal += (Number(cur.focalLength || defaultFocal) - Number(prev.focalLength || defaultFocal)) * w;
        }

        if (rig.shakeEnabled && Number(rig.shakeAmp || 0) > 0) {
            var amp = Number(rig.shakeAmp);
            var freq = Number(rig.shakeFreq || 0.35) * Math.PI * 2;
            pos.x += Math.sin(t * freq * 1.13 + 0.4) * amp * 0.65;
            pos.y += Math.cos(t * freq * 0.89 + 1.7) * amp * 0.65;
            pos.z += Math.sin(t * freq * 0.67 + 2.9) * amp * 0.3;
        }

        return {
            pos: pos, poi: poi, rotX: rotX, rotY: rotY, roll: roll,
            focalLength: Math.max(10, focal),
            totalDuration: totalDuration, segStarts: segStarts, segEnds: segEnds
        };
    }

    function buildCameraBasis(pos, poi, rollDeg, rotXDeg, rotYDeg) {
        var forward = vNorm(vSub(poi, pos));
        var worldDown = { x: 0, y: 1, z: 0 };
        var right = vCross(worldDown, forward);
        if (vLen(right) < 1e-4) right = { x: 1, y: 0, z: 0 };
        else right = vNorm(right);
        var down = vNorm(vCross(forward, right));

        // Apply optional local camera Yaw (rotY), Pitch (rotX) and Roll (rotZ)
        if (rotYDeg && Math.abs(rotYDeg) > 1e-4) {
            var ry = (rotYDeg * Math.PI) / 180, cy = Math.cos(ry), sy = Math.sin(ry);
            var f2 = vAdd(vScale(forward, cy), vScale(right, sy));
            var r2 = vAdd(vScale(right, cy), vScale(forward, -sy));
            forward = vNorm(f2); right = vNorm(r2);
        }
        if (rotXDeg && Math.abs(rotXDeg) > 1e-4) {
            var rx = (rotXDeg * Math.PI) / 180, cx = Math.cos(rx), sx = Math.sin(rx);
            var f3 = vAdd(vScale(forward, cx), vScale(down, -sx));
            var d3 = vAdd(vScale(down, cx), vScale(forward, sx));
            forward = vNorm(f3); down = vNorm(d3);
        }
        if (rollDeg && Math.abs(rollDeg) > 1e-4) {
            var rad = (rollDeg * Math.PI) / 180, c = Math.cos(rad), s = Math.sin(rad);
            var r4 = vAdd(vScale(right, c), vScale(down, s));
            var d4 = vAdd(vScale(right, -s), vScale(down, c));
            right = r4; down = d4;
        }
        return { right: right, down: down, forward: forward };
    }

    function sampleMotionTrackAt(track, t) {
        if (!track || track.length < 2) return null;
        if (t <= track[0].t) return track[0];
        var last = track[track.length - 1];
        if (t >= last.t) return last;
        for (var i = 0; i < track.length - 1; i++) {
            var a = track[i], b = track[i + 1];
            if (t >= a.t && t <= b.t) {
                var u = (b.t - a.t) > 1e-4 ? (t - a.t) / (b.t - a.t) : 0;
                return {
                    x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u,
                    sx: a.sx + (b.sx - a.sx) * u, sy: a.sy + (b.sy - a.sy) * u,
                    rx: a.rx + (b.rx - a.rx) * u, ry: a.ry + (b.ry - a.ry) * u, rz: a.rz + (b.rz - a.rz) * u,
                    op: a.op + (b.op - a.op) * u
                };
            }
        }
        return last;
    }

    function Engine3D(canvas, callbacks) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.cb = callbacks || {};
        this.width = 480;
        this.height = 300;

        this.scene = null;
        this.viewMode = '3D';
        this.toolMode = 'orbit';
        this.accentColor = '#9333ea';
        this.secondaryColor = '#f97316';
        this.showGrid = true;
        this.showLayerMedia = true;
        this.fastMode = false;
        this.showSafeGuides = true;
        this.currentTime = 0;

        // Expanded 3D Orbit defaults
        this.orbit = { yaw: -0.52, pitch: 0.30, dist: 5600, target: { x: 0, y: 0, z: 0 } };
        this.orthoScale = 0.08;
        this.orthoPan = { x: 0, y: 0 };

        this.pointer = {
            down: false, mode: null, axis: null,
            startX: 0, startY: 0, lastX: 0, lastY: 0,
            marquee: null, gizmoStartSnapshots: null
        };
        this._hitItems = [];
        this._gizmoHandles = [];
        this._thumbCache = {}; // id/src -> optimized offscreen canvas (<=256px)
        this._textCache = {};  // key -> cached crisp text texture canvas
        this._modelCache = {}; // path -> decimated lightweight { verts, edges }
        this._videoCache = {}; // key -> { video: HTMLVideoElement, ready: boolean, src: string }
        this.isPlaybackActive = false;

        this._bindEvents();
        this.resize();
    }

    Engine3D.prototype._getActiveCamera = function () {
        if (!this.scene || !this.scene.cameras || this.scene.cameras.length === 0) return null;
        for (var i = 0; i < this.scene.cameras.length; i++) {
            if (this.scene.cameras[i].id === this.scene.activeCameraId) return this.scene.cameras[i];
        }
        return this.scene.cameras[0];
    };

    Engine3D.prototype.setScene = function (scene) { this.scene = scene; this.render(); };
    Engine3D.prototype.setViewMode = function (mode) { this.viewMode = mode; this.render(); };
    Engine3D.prototype.setToolMode = function (mode) {
        this.toolMode = mode;
        this.canvas.style.cursor = mode === 'select' ? 'crosshair' : 'grab';
        this.render();
    };
    Engine3D.prototype.setTime = function (t) { this.currentTime = t; this.syncVideosToTime(t); this.render(); };
    Engine3D.prototype.setAccent = function (color, color2) {
        this.accentColor = color || '#9333ea';
        if (color2) this.secondaryColor = color2;
        this.render();
    };
    Engine3D.prototype.setFastMode = function (flag) { this.fastMode = Boolean(flag); this.render(); };
    Engine3D.prototype.setShowSafeGuides = function (flag) { this.showSafeGuides = Boolean(flag); this.render(); };

    Engine3D.prototype.fitToScene = function () {
        if (!this.scene) return;
        var pts = [{ x: 0, y: 0, z: 0 }];
        (this.scene.layers || []).forEach(function (l) { pts.push({ x: l.x || 0, y: l.y || 0, z: l.z || 0 }); });
        var activeCam = this._getActiveCamera();
        if (activeCam && activeCam.keyframes) {
            activeCam.keyframes.forEach(function (k) { pts.push(k.pos); pts.push(k.poi); });
        }
        var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
        pts.forEach(function (p) {
            if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
            if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
        });
        var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
        var span = Math.max(1600, maxX - minX, maxY - minY, maxZ - minZ);
        this.orbit.target = { x: cx, y: cy, z: cz };
        this.orbit.dist = Math.min(90000, Math.max(2200, span * 1.45));
        this.orthoPan = { x: -cx, y: this.viewMode === 'TOP' ? -cz : -cy };
        this.orthoScale = Math.max(0.012, Math.min(0.45, Math.min(this.width, this.height) / (span * 1.6)));
        this.render();
    };
    Engine3D.prototype.setShowGrid = function (flag) { this.showGrid = flag; this.render(); };
    Engine3D.prototype.setShowLayerMedia = function (flag) { this.showLayerMedia = flag; this.render(); };

    // Optimized Thumbnail Loader (downscales to max 256px preserving PNG alpha)
    Engine3D.prototype.registerLayerImage = function (key, dataUrl) {
        var self = this;
        if (!key || !dataUrl) return;
        if (this._thumbCache[key] && this._thumbCache[key].src === dataUrl) return;
        var img = new Image();
        img.onload = function () {
            var maxDim = 256;
            var ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
            var tw = Math.max(16, Math.round(img.width * ratio));
            var th = Math.max(16, Math.round(img.height * ratio));
            var off = document.createElement('canvas');
            off.width = tw; off.height = th;
            var octx = off.getContext('2d');
            octx.clearRect(0, 0, tw, th);
            octx.drawImage(img, 0, 0, tw, th);
            self._thumbCache[key] = { canvas: off, src: dataUrl, w: tw, h: th };
            self.render();
        };
        img.src = dataUrl;
    };

    // Capture valid video frame into persistent offscreen canvas so video NEVER flashes as a solid color during seek/play
    Engine3D.prototype._captureVideoFrame = function (ent) {
        if (!ent || !ent.video) return false;
        var v = ent.video;
        if (v.readyState < 2 || v.seeking || !v.videoWidth || !v.videoHeight) return ent.hasFrame;
        var maxDim = 384;
        var ratio = Math.min(1, maxDim / Math.max(v.videoWidth, v.videoHeight));
        var cw = Math.max(32, Math.round(v.videoWidth * ratio));
        var ch = Math.max(32, Math.round(v.videoHeight * ratio));
        if (!ent.frameCanvas) {
            ent.frameCanvas = document.createElement('canvas');
            ent.frameCtx = ent.frameCanvas.getContext('2d');
        }
        if (ent.frameCanvas.width !== cw || ent.frameCanvas.height !== ch) {
            ent.frameCanvas.width = cw;
            ent.frameCanvas.height = ch;
        }
        try {
            ent.frameCtx.drawImage(v, 0, 0, cw, ch);
            ent.hasFrame = true;
            ent.lastCapturedTime = v.currentTime;
            return true;
        } catch (e) {
            return ent.hasFrame;
        }
    };

    // Live Video Layer Loader (renders real video frames synced to preview playback with zero solid-color flicker!)
    Engine3D.prototype.registerLayerVideo = function (key, fileUrl) {
        var self = this;
        if (!key || !fileUrl) return;
        if (this._videoCache[key] && this._videoCache[key].src === fileUrl) return;
        var vid = document.createElement('video');
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'auto';
        vid.loop = true;
        vid.crossOrigin = 'anonymous';
        var entry = { video: vid, ready: false, hasFrame: false, frameCanvas: null, frameCtx: null, lastCapturedTime: -1, src: fileUrl, w: 0, h: 0 };
        vid.addEventListener('loadeddata', function () {
            entry.ready = true;
            entry.w = vid.videoWidth || 640;
            entry.h = vid.videoHeight || 360;
            self._captureVideoFrame(entry);
            try {
                if (self.currentTime > 0.05 && vid.duration) vid.currentTime = self.currentTime % vid.duration;
            } catch (e) {}
            self.render();
        });
        vid.addEventListener('seeked', function () {
            self._captureVideoFrame(entry);
            self.render();
        });
        vid.addEventListener('timeupdate', function () {
            if (self._captureVideoFrame(entry) && !self.isPlaybackActive) self.render();
        });
        vid.addEventListener('canplay', function () {
            entry.ready = true;
            self._captureVideoFrame(entry);
            self.render();
        });
        vid.src = fileUrl;
        this._videoCache[key] = entry;
    };

    Engine3D.prototype.setPlaybackState = function (playing) {
        this.isPlaybackActive = Boolean(playing);
        var keys = Object.keys(this._videoCache);
        for (var i = 0; i < keys.length; i++) {
            var ent = this._videoCache[keys[i]];
            if (!ent || !ent.ready) continue;
            this._captureVideoFrame(ent);
            try {
                if (this.isPlaybackActive) {
                    if (ent.video.paused) ent.video.play().catch(function () {});
                } else {
                    if (!ent.video.paused) ent.video.pause();
                }
            } catch (e) {}
        }
    };

    Engine3D.prototype.syncVideosToTime = function (t) {
        var layers = (this.scene && this.scene.layers) ? this.scene.layers : [];
        for (var i = 0; i < layers.length; i++) {
            var l = layers[i];
            if (l.kind !== 'video') continue;
            var ent = this._videoCache[l.id] || (l.sourcePath && this._videoCache[l.sourcePath]);
            if (!ent || !ent.ready || !ent.video.duration) continue;
            var localT = Math.max(0, t - Number(l.startTime || 0));
            var targetT = localT % ent.video.duration;
            try {
                if (!this.isPlaybackActive) {
                    var delta = Math.abs(ent.video.currentTime - targetT);
                    if (delta > 0.05 && (!ent.video.seeking || delta > 0.25)) {
                        this._captureVideoFrame(ent);
                        ent.video.currentTime = targetT;
                    }
                } else {
                    if (ent.video.paused) ent.video.play().catch(function () {});
                    if (!ent.video.seeking && Math.abs(ent.video.currentTime - targetT) > 0.45) {
                        this._captureVideoFrame(ent);
                        ent.video.currentTime = targetT;
                    }
                }
            } catch (e) {}
        }
    };

    // Normalize and decimate parsed 3D mesh (supports OBJ, GLB, GLTF with real shaded faces!)
    Engine3D.prototype._storeNormalizedMesh = function (key, verts, faces) {
        if (!verts || verts.length < 3) return;
        var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (var v = 0; v < verts.length; v++) {
            var pt = verts[v];
            if (!isFinite(pt.x) || !isFinite(pt.y) || !isFinite(pt.z)) continue;
            if (pt.x < minX) minX = pt.x; if (pt.x > maxX) maxX = pt.x;
            if (pt.y < minY) minY = pt.y; if (pt.y > maxY) maxY = pt.y;
            if (pt.z < minZ) minZ = pt.z; if (pt.z > maxZ) maxZ = pt.z;
        }
        var dx = Math.max(1e-4, maxX - minX);
        var dy = Math.max(1e-4, maxY - minY);
        var dz = Math.max(1e-4, maxZ - minZ);
        var span = Math.max(dx, dy, dz);
        var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;

        var normVerts = verts.map(function (pt) {
            return { x: (pt.x - cx) / span, y: (pt.y - cy) / span, z: (pt.z - cz) / span };
        });

        // Extract clean lightweight hologram edges (max 650 edges) — ultra fast & preserves exact 3D shape
        var allEdges = [], edgeSet = {};
        var faceStep = Math.max(1, Math.floor(faces.length / 1800));
        for (var f = 0; f < faces.length; f += faceStep) {
            var tri = faces[f];
            if (tri[0] >= 0 && tri[1] >= 0 && tri[2] >= 0 && tri[0] < normVerts.length && tri[1] < normVerts.length && tri[2] < normVerts.length) {
                for (var k = 0; k < 3; k++) {
                    var a = tri[k], b = tri[(k + 1) % 3];
                    var ek = a < b ? (a + '_' + b) : (b + '_' + a);
                    if (!edgeSet[ek]) { edgeSet[ek] = true; allEdges.push([a, b]); }
                }
            }
        }
        var maxEdges = 650;
        var eStep = Math.max(1, Math.ceil(allEdges.length / maxEdges));
        var edges = [];
        for (var ei = 0; ei < allEdges.length; ei += eStep) edges.push(allEdges[ei]);

        // Also keep a tiny sparse vertex cloud (<= 160 pts) for subtle holographic node highlights
        var vStep = Math.max(1, Math.ceil(normVerts.length / 140));
        var holoPts = [];
        for (var vi = 0; vi < normVerts.length; vi += vStep) holoPts.push(vi);

        this._modelCache[key] = {
            verts: normVerts,
            edges: edges,
            holoPts: holoPts,
            bounds: { x: dx / span, y: dy / span, z: dz / span }
        };
        this.render();
    };

    // OBJ parser with triangulated faces for real shaded 3D preview
    Engine3D.prototype.registerObjModel = function (key, objText) {
        if (!key || !objText || this._modelCache[key]) return;
        var verts = [], faces = [];
        var lines = objText.split(/\r?\n/);
        for (var i = 0; i < lines.length; i++) {
            var ln = lines[i].trim();
            if (ln.indexOf('v ') === 0) {
                var p = ln.split(/\s+/);
                if (p.length >= 4) verts.push({ x: parseFloat(p[1]) || 0, y: -(parseFloat(p[2]) || 0), z: parseFloat(p[3]) || 0 });
            } else if (ln.indexOf('f ') === 0) {
                var fp = ln.split(/\s+/).slice(1);
                var idx = fp.map(function (tok) {
                    var n = parseInt(tok.split('/')[0], 10);
                    return n < 0 ? (verts.length + n) : (n - 1);
                }).filter(function (n) { return n >= 0 && n < verts.length; });
                for (var k = 1; k + 1 < idx.length; k++) {
                    faces.push([idx[0], idx[k], idx[k + 1]]);
                }
            }
        }
        this._storeNormalizedMesh(key, verts, faces);
    };

    // Pure-JS Binary glTF 2.0 (.glb) parser for AE 2024/2025 native 3D models!
    Engine3D.prototype.registerGlbModel = function (key, arrayBuffer) {
        if (!key || !arrayBuffer || this._modelCache[key]) return;
        try {
            var dv = new DataView(arrayBuffer);
            if (dv.byteLength < 20 || dv.getUint32(0, true) !== 0x46546C67) return; // 'glTF'
            var offset = 12, jsonChunk = null, binChunk = null;
            while (offset + 8 <= dv.byteLength) {
                var chunkLen = dv.getUint32(offset, true);
                var chunkType = dv.getUint32(offset + 4, true);
                offset += 8;
                if (chunkType === 0x4E4F534A) { // JSON
                    var bytes = new Uint8Array(arrayBuffer, offset, chunkLen);
                    var str = '';
                    for (var s = 0; s < bytes.length; s += 8192) {
                        str += String.fromCharCode.apply(null, bytes.subarray(s, Math.min(bytes.length, s + 8192)));
                    }
                    jsonChunk = JSON.parse(str);
                } else if (chunkType === 0x004E4942) { // BIN
                    binChunk = new Uint8Array(arrayBuffer, offset, chunkLen);
                }
                offset += chunkLen;
            }
            if (!jsonChunk || !binChunk) return;
            this._parseGltfGeometry(key, jsonChunk, binChunk);
        } catch (e) {}
    };

    // JSON glTF 2.0 (.gltf with embedded data URI buffer) parser
    Engine3D.prototype.registerGltfModel = function (key, gltfText) {
        if (!key || !gltfText || this._modelCache[key]) return;
        try {
            var gltf = JSON.parse(gltfText);
            if (!gltf || !gltf.buffers || !gltf.buffers[0] || !gltf.buffers[0].uri) return;
            var uri = gltf.buffers[0].uri;
            var b64Idx = uri.indexOf('base64,');
            if (b64Idx === -1) return;
            var binStr = atob(uri.slice(b64Idx + 7));
            var bin = new Uint8Array(binStr.length);
            for (var i = 0; i < binStr.length; i++) bin[i] = binStr.charCodeAt(i);
            this._parseGltfGeometry(key, gltf, bin);
        } catch (e) {}
    };

    Engine3D.prototype._parseGltfGeometry = function (key, gltf, binBytes) {
        var meshes = gltf.meshes || [];
        var accessors = gltf.accessors || [];
        var bufferViews = gltf.bufferViews || [];
        var verts = [], faces = [];
        var binDv = new DataView(binBytes.buffer, binBytes.byteOffset, binBytes.byteLength);

        for (var m = 0; m < meshes.length; m++) {
            var prims = meshes[m].primitives || [];
            for (var p = 0; p < prims.length; p++) {
                var prim = prims[p];
                if (!prim.attributes || prim.attributes.POSITION === undefined) continue;
                var posAcc = accessors[prim.attributes.POSITION];
                if (!posAcc || posAcc.bufferView === undefined) continue;
                var posBv = bufferViews[posAcc.bufferView];
                if (!posBv) continue;

                var baseVertOffset = verts.length;
                var pOff = (posBv.byteOffset || 0) + (posAcc.byteOffset || 0);
                var pStride = posBv.byteStride || 12;
                for (var vi = 0; vi < posAcc.count; vi++) {
                    var at = pOff + vi * pStride;
                    if (at + 12 > binDv.byteLength) break;
                    verts.push({
                        x: binDv.getFloat32(at, true),
                        y: -binDv.getFloat32(at + 4, true),
                        z: binDv.getFloat32(at + 8, true)
                    });
                }

                if (prim.indices !== undefined) {
                    var idxAcc = accessors[prim.indices];
                    var idxBv = idxAcc && idxAcc.bufferView !== undefined ? bufferViews[idxAcc.bufferView] : null;
                    if (idxAcc && idxBv) {
                        var iOff = (idxBv.byteOffset || 0) + (idxAcc.byteOffset || 0);
                        var compType = idxAcc.componentType;
                        var bpe = compType === 5125 ? 4 : (compType === 5123 ? 2 : 1);
                        var readIdx = function (k) {
                            var a = iOff + k * bpe;
                            if (a + bpe > binDv.byteLength) return 0;
                            if (compType === 5125) return binDv.getUint32(a, true);
                            if (compType === 5123) return binDv.getUint16(a, true);
                            return binDv.getUint8(a);
                        };
                        for (var t = 0; t + 2 < idxAcc.count; t += 3) {
                            faces.push([baseVertOffset + readIdx(t), baseVertOffset + readIdx(t + 1), baseVertOffset + readIdx(t + 2)]);
                        }
                    }
                } else {
                    for (var t2 = 0; t2 + 2 < posAcc.count; t2 += 3) {
                        faces.push([baseVertOffset + t2, baseVertOffset + t2 + 1, baseVertOffset + t2 + 2]);
                    }
                }
            }
        }
        this._storeNormalizedMesh(key, verts, faces);
    };

    // Crisp offscreen text texture so text stays strictly flat & locked as a real 3D plane when orbiting
    Engine3D.prototype._getTextCanvas = function (lyr) {
        var txt = String(lyr.textContent || lyr.name || 'TEXT');
        var color = lyr.textColor || '#ffffff';
        var key = txt + '|' + color + '|' + Math.round(lyr.width || 640) + '|' + Math.round(lyr.height || 200);
        if (this._textCache[key]) return this._textCache[key];

        var cw = 512;
        var aspect = Math.max(0.18, Math.min(1.5, (lyr.height || 220) / Math.max(120, lyr.width || 640)));
        var ch = Math.max(96, Math.round(cw * aspect));
        var off = document.createElement('canvas');
        off.width = cw; off.height = ch;
        var octx = off.getContext('2d');
        octx.clearRect(0, 0, cw, ch);

        var lines = txt.split(/\r?\n/);
        var fSize = Math.max(24, Math.min(88, Math.floor((ch * 0.72) / Math.max(1, lines.length))));
        octx.font = '700 ' + fSize + 'px Inter, system-ui, sans-serif';
        // Shrink font if widest line overflows
        var maxLineW = 0;
        for (var i = 0; i < lines.length; i++) maxLineW = Math.max(maxLineW, octx.measureText(lines[i]).width);
        if (maxLineW > cw * 0.9) {
            fSize = Math.max(16, Math.floor(fSize * ((cw * 0.9) / maxLineW)));
            octx.font = '700 ' + fSize + 'px Inter, system-ui, sans-serif';
        }
        octx.fillStyle = color;
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';
        for (var l = 0; l < lines.length; l++) {
            var y = ch / 2 + (l - (lines.length - 1) / 2) * fSize * 1.15;
            octx.fillText(lines[l], cw / 2, y);
        }
        this._textCache[key] = off;
        return off;
    };

    Engine3D.prototype.resetView = function () {
        this.orbit = { yaw: -0.52, pitch: 0.30, dist: 5600, target: { x: 0, y: 0, z: 0 } };
        this.orthoScale = 0.08;
        this.orthoPan = { x: 0, y: 0 };
        this.render();
    };

    Engine3D.prototype.resize = function () {
        var parent = this.canvas.parentElement;
        if (!parent) return;
        var cw = parent.clientWidth || Math.floor(parent.getBoundingClientRect().width);
        var ch = parent.clientHeight || Math.floor(parent.getBoundingClientRect().height);
        if (cw < 40 || ch < 40) return; // Never resize to 0 when viewport is hidden on non-3D tabs!
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.width = cw;
        this.height = ch;
        this.canvas.style.width = cw + 'px';
        this.canvas.style.height = ch + 'px';
        this.canvas.width = Math.round(cw * dpr);
        this.canvas.height = Math.round(ch * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.render();
    };

    Engine3D.prototype._getProjector = function (camState) {
        var w = this.width, h = this.height, cx = w / 2, cy = h / 2;

        if (this.viewMode === 'POV') {
            var comp = (this.scene && this.scene.comp) ? this.scene.comp : { width: 1920, height: 1080 };
            var pad = 26;
            var scaleFit = Math.min((w - pad * 2) / comp.width, (h - pad * 2) / comp.height);
            var frameW = comp.width * scaleFit;
            var frameH = comp.height * scaleFit;
            var focalPx = comp.width * (camState.focalLength / 36.0) * scaleFit;
            var basis = buildCameraBasis(camState.pos, camState.poi, camState.roll, camState.rotX, camState.rotY);

            return {
                mode: 'POV', frameW: frameW, frameH: frameH, camPos: camState.pos, basis: basis,
                project: function (p) {
                    var rel = vSub(p, camState.pos);
                    var vz = vDot(rel, basis.forward);
                    if (vz <= 20) return null;
                    var vx = vDot(rel, basis.right);
                    var vy = vDot(rel, basis.down);
                    var s = focalPx / vz;
                    return { x: cx + vx * s, y: cy + vy * s, z: vz, scale: s };
                }
            };
        }

        if (this.viewMode === 'TOP') {
            var scT = this.orthoScale, panT = this.orthoPan;
            return {
                mode: 'TOP',
                project: function (p) { return { x: cx + (p.x + panT.x) * scT, y: cy - (p.z + panT.y) * scT, z: p.y, scale: scT }; }
            };
        }

        if (this.viewMode === 'SIDE') {
            var scS = this.orthoScale, panS = this.orthoPan;
            return {
                mode: 'SIDE',
                project: function (p) { return { x: cx + (p.z + panS.x) * scS, y: cy + (p.y + panS.y) * scS, z: p.x, scale: scS }; }
            };
        }

        var o = this.orbit;
        var cp = Math.cos(o.pitch), sp = Math.sin(o.pitch);
        var eye = {
            x: o.target.x + o.dist * Math.sin(o.yaw) * cp,
            y: o.target.y - o.dist * sp,
            z: o.target.z - o.dist * Math.cos(o.yaw) * cp
        };
        var basis3D = buildCameraBasis(eye, o.target, 0, 0, 0);
        var fovPx = Math.min(w, h) * 1.15;

        return {
            mode: '3D', camPos: eye, basis: basis3D,
            project: function (p) {
                var rel = vSub(p, eye);
                var vz = vDot(rel, basis3D.forward);
                if (vz <= 30) return null;
                var vx = vDot(rel, basis3D.right);
                var vy = vDot(rel, basis3D.down);
                var s = fovPx / vz;
                return { x: cx + vx * s, y: cy + vy * s, z: vz, scale: s };
            }
        };
    };

    Engine3D.prototype.render = function () {
        var ctx = this.ctx;
        var w = (isFinite(this.width) && this.width > 10) ? this.width : 480;
        var h = (isFinite(this.height) && this.height > 10) ? this.height : 300;
        if ('filter' in ctx) ctx.filter = 'none';
        ctx.clearRect(0, 0, w, h);

        // Deep void backdrop with subtle dual ambient aura
        ctx.fillStyle = '#050409';
        ctx.fillRect(0, 0, w, h);
        var gLeft = ctx.createRadialGradient(w * 0.14, h * 0.35, 8, w * 0.14, h * 0.35, Math.max(w, h) * 0.52);
        gLeft.addColorStop(0, this._hexToRgba(this.secondaryColor, 0.11));
        gLeft.addColorStop(1, 'rgba(5,4,9,0)');
        ctx.fillStyle = gLeft; ctx.fillRect(0, 0, w, h);

        var gRight = ctx.createRadialGradient(w * 0.86, h * 0.35, 8, w * 0.86, h * 0.35, Math.max(w, h) * 0.52);
        gRight.addColorStop(0, this._hexToRgba(this.accentColor, 0.13));
        gRight.addColorStop(1, 'rgba(5,4,9,0)');
        ctx.fillStyle = gRight; ctx.fillRect(0, 0, w, h);

        if (!this.scene) return;
        var activeCam = this._getActiveCamera();
        if (!activeCam) return;

        var activeState = evaluateCameraAtTime(activeCam, this.scene.comp, this.currentTime);
        var proj = this._getProjector(activeState);
        this._hitItems = [];
        this._gizmoHandles = [];

        if (this.viewMode !== 'POV') {
            if (this.showGrid) this._drawGrid(ctx, proj);
            this._drawCompFrame(ctx, proj);
            this._drawGroupMarkers(ctx, proj);
        }

        this._drawLayers(ctx, proj, activeCam, activeState);

        if (this.viewMode !== 'POV') {
            var cams = this.scene.cameras || [];
            for (var c = 0; c < cams.length; c++) {
                var camObj = cams[c];
                if (camObj.id === activeCam.id || camObj.enabled === false) continue;
                var st = evaluateCameraAtTime(camObj, this.scene.comp, this.currentTime);
                this._drawCameraPath(ctx, proj, camObj, st, false);
                this._drawCameraFrustum(ctx, proj, camObj, st, false);
            }
            this._drawCameraPath(ctx, proj, activeCam, activeState, true);
            this._drawCameraFrustum(ctx, proj, activeCam, activeState, true);
            this._drawSelectionGizmo(ctx, proj, activeCam);
        } else {
            this._drawPOVOverlay(ctx, proj, activeCam, activeState);
        }

        if (this.pointer.marquee) {
            var m = this.pointer.marquee;
            ctx.save();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.strokeStyle = this.accentColor;
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 3]);
            ctx.fillRect(Math.min(m.x1, m.x2), Math.min(m.y1, m.y2), Math.abs(m.x2 - m.x1), Math.abs(m.y2 - m.y1));
            ctx.strokeRect(Math.min(m.x1, m.x2), Math.min(m.y1, m.y2), Math.abs(m.x2 - m.x1), Math.abs(m.y2 - m.y1));
            ctx.restore();
        }

        if (this.cb && this.cb.onTelemetry) {
            var focusDist = (activeCam.rig && activeCam.rig.dofMode === 'manual')
                ? Number(activeCam.rig.manualFocusDist || 2000)
                : Math.max(10, vLen(vSub(activeState.poi, activeState.pos)) + Number((activeCam.rig && activeCam.rig.focusOffset) || 0));
            this.cb.onTelemetry({
                camName: activeCam.name,
                pos: activeState.pos,
                focal: activeState.focalLength,
                focusDist: focusDist,
                dofOn: Boolean(activeCam.rig && activeCam.rig.dofEnabled),
                layers: (this.scene.layers || []).length,
                kfs: (activeCam.keyframes || []).length,
                viewMode: this.viewMode
            });
        }
    };

    // Expanded ±16,000px 3D World Grid
    Engine3D.prototype._drawGrid = function (ctx, proj) {
        var comp = this.scene.comp || { width: 1920, height: 1080 };
        var floorY = comp.height * 0.5;
        var extent = 16000;
        var step = 1000;

        ctx.save();
        ctx.lineWidth = 1;
        for (var i = -extent; i <= extent; i += step) {
            var isMajor = (i % 4000 === 0);
            ctx.strokeStyle = (i === 0) ? 'rgba(255,255,255,0.16)' : (isMajor ? 'rgba(255,255,255,0.065)' : 'rgba(255,255,255,0.028)');
            var a1 = proj.project({ x: i, y: floorY, z: -extent });
            var b1 = proj.project({ x: i, y: floorY, z: extent });
            if (a1 && b1) { ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.stroke(); }

            var a2 = proj.project({ x: -extent, y: floorY, z: i });
            var b2 = proj.project({ x: extent, y: floorY, z: i });
            if (a2 && b2) { ctx.beginPath(); ctx.moveTo(a2.x, a2.y); ctx.lineTo(b2.x, b2.y); ctx.stroke(); }
        }
        var orig = proj.project({ x: 0, y: 0, z: 0 });
        var ax = proj.project({ x: 500, y: 0, z: 0 });
        var ay = proj.project({ x: 0, y: 500, z: 0 });
        var az = proj.project({ x: 0, y: 0, z: 500 });
        if (orig) {
            if (ax) { ctx.strokeStyle = 'rgba(239,68,68,0.55)'; ctx.beginPath(); ctx.moveTo(orig.x, orig.y); ctx.lineTo(ax.x, ax.y); ctx.stroke(); }
            if (ay) { ctx.strokeStyle = 'rgba(34,197,94,0.55)'; ctx.beginPath(); ctx.moveTo(orig.x, orig.y); ctx.lineTo(ay.x, ay.y); ctx.stroke(); }
            if (az) { ctx.strokeStyle = 'rgba(59,130,246,0.55)'; ctx.beginPath(); ctx.moveTo(orig.x, orig.y); ctx.lineTo(az.x, az.y); ctx.stroke(); }
        }
        ctx.restore();
    };

    Engine3D.prototype._computeGroupCentroids = function () {
        var centroids = {};
        var groups = this.scene.groups || [];
        var layers = this.scene.layers || [];
        for (var g = 0; g < groups.length; g++) {
            var gid = groups[g].id;
            var sx = 0, sy = 0, sz = 0, cnt = 0;
            for (var i = 0; i < layers.length; i++) {
                if (layers[i].groupId === gid) {
                    sx += Number(layers[i].x || 0);
                    sy += Number(layers[i].y || 0);
                    sz += Number(layers[i].z || 0);
                    cnt++;
                }
            }
            centroids[gid] = cnt > 0 ? { x: sx / cnt, y: sy / cnt, z: sz / cnt } : { x: 0, y: 0, z: 0 };
        }
        return centroids;
    };

    Engine3D.prototype._drawGroupMarkers = function (ctx, proj) {
        var groups = this.scene.groups || [];
        var centroids = this._computeGroupCentroids();
        for (var i = 0; i < groups.length; i++) {
            var g = groups[i];
            var piv = centroids[g.id] || { x: 0, y: 0, z: 0 };
            var gp = proj.project({ x: piv.x + (g.x || 0), y: piv.y + (g.y || 0), z: piv.z + (g.z || 0) });
            if (!gp) continue;
            ctx.save();
            ctx.strokeStyle = g.color || '#a855f7';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(gp.x - 6, gp.y - 6, 12, 12);
            ctx.font = '600 9px ui-monospace, monospace';
            ctx.fillStyle = g.color || '#a855f7';
            ctx.fillText('GRP:' + g.name, gp.x + 10, gp.y + 3);
            ctx.restore();
        }
    };

    Engine3D.prototype._drawCompFrame = function (ctx, proj) {
        var comp = this.scene.comp || { width: 1920, height: 1080 };
        var hw = comp.width / 2, hh = comp.height / 2;
        var pts = [
            { x: -hw, y: -hh, z: 0 }, { x: hw, y: -hh, z: 0 },
            { x: hw, y: hh, z: 0 }, { x: -hw, y: hh, z: 0 }
        ].map(proj.project);
        if (pts.some(function (p) { return !p; })) return;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (var i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
    };

    // True Perspective-Correct 2x2 Subdivided Textured Mesh (fixes bottom-right corner drift!)
    Engine3D.prototype._drawTexturedTriangle = function (ctx, img, x0, y0, x1, y1, x2, y2, u0, v0, u1, v1, u2, v2) {
        var denom = (u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1));
        if (Math.abs(denom) < 1e-4) return;
        // Expand triangle slightly outward from centroid (0.6px) to eliminate hairline seams
        var cx = (x0 + x1 + x2) / 3, cy = (y0 + y1 + y2) / 3;
        function expPt(x, y) {
            var dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1;
            return { x: x + (dx / l) * 0.65, y: y + (dy / l) * 0.65 };
        }
        var e0 = expPt(x0, y0), e1 = expPt(x1, y1), e2 = expPt(x2, y2);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(e0.x, e0.y); ctx.lineTo(e1.x, e1.y); ctx.lineTo(e2.x, e2.y);
        ctx.closePath();
        ctx.clip();

        var m11 = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / denom;
        var m12 = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / denom;
        var m13 = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / denom;
        var m21 = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / denom;
        var m22 = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / denom;
        var m23 = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / denom;

        ctx.transform(m11, m21, m12, m22, m13, m23);
        ctx.drawImage(img, 0, 0);
        ctx.restore();
    };

    Engine3D.prototype._drawPerspectiveImage = function (ctx, imgCanvas, proj, worldCorners3D) {
        var iw = imgCanvas.videoWidth || imgCanvas.width, ih = imgCanvas.videoHeight || imgCanvas.height;
        if (iw < 1 || ih < 1) return;
        var c0 = worldCorners3D[0], c1 = worldCorners3D[1], c2 = worldCorners3D[2], c3 = worldCorners3D[3];
        var N = this.fastMode ? 1 : 2;
        var gridP = [], gridU = [], gridV = [];
        for (var r = 0; r <= N; r++) {
            var v = r / N;
            var rowP = [], rowU = [], rowV = [];
            for (var col = 0; col <= N; col++) {
                var u = col / N;
                var topX = c0.x + (c1.x - c0.x) * u, topY = c0.y + (c1.y - c0.y) * u, topZ = c0.z + (c1.z - c0.z) * u;
                var botX = c3.x + (c2.x - c3.x) * u, botY = c3.y + (c2.y - c3.y) * u, botZ = c3.z + (c2.z - c3.z) * u;
                var p = proj.project({ x: topX + (botX - topX) * v, y: topY + (botY - topY) * v, z: topZ + (botZ - topZ) * v });
                if (!p) return;
                rowP.push(p); rowU.push(u * iw); rowV.push(v * ih);
            }
            gridP.push(rowP); gridU.push(rowU); gridV.push(rowV);
        }
        for (var r2 = 0; r2 < N; r2++) {
            for (var c2i = 0; c2i < N; c2i++) {
                var p00 = gridP[r2][c2i], p10 = gridP[r2][c2i + 1], p11 = gridP[r2 + 1][c2i + 1], p01 = gridP[r2 + 1][c2i];
                var u00 = gridU[r2][c2i], v00 = gridV[r2][c2i], u10 = gridU[r2][c2i + 1], v10 = gridV[r2][c2i + 1];
                var u11 = gridU[r2 + 1][c2i + 1], v11 = gridV[r2 + 1][c2i + 1], u01 = gridU[r2 + 1][c2i], v01 = gridV[r2 + 1][c2i];
                this._drawTexturedTriangle(ctx, imgCanvas, p00.x, p00.y, p10.x, p10.y, p11.x, p11.y, u00, v00, u10, v10, u11, v11);
                this._drawTexturedTriangle(ctx, imgCanvas, p00.x, p00.y, p11.x, p11.y, p01.x, p01.y, u00, v00, u11, v11, u01, v01);
            }
        }
    };

    Engine3D.prototype._drawLayers = function (ctx, proj, activeCam, camState) {
        var layers = this.scene.layers || [];
        var groups = this.scene.groups || [];
        var groupMap = {};
        for (var g = 0; g < groups.length; g++) groupMap[groups[g].id] = groups[g];
        var groupCentroids = this._computeGroupCentroids();

        var selLayers = this.scene.selectedLayerIds || [];
        var spaceCfg = this.scene.space3D || {};
        var comp = this.scene.comp || { width: 1920, height: 1080 };
        var refDist = comp.width * ((activeCam.rig ? activeCam.rig.focalLength : 50) / 36.0);

        var evaluated = [];
        for (var i = 0; i < layers.length; i++) {
            var lyr = layers[i];
            if (typeof lyr.inPoint === 'number' && typeof lyr.outPoint === 'number' && lyr.outPoint > lyr.inPoint) {
                if (this.currentTime < lyr.inPoint - 0.01 || this.currentTime > lyr.outPoint + 0.01) continue;
            }
            var ax = lyr.x, ay = lyr.y, az = lyr.z;
            var arx = lyr.rx || 0, ary = lyr.ry || 0, arz = lyr.rz || 0;
            var asx = lyr.scaleX || 100, asy = lyr.scaleY || 100;
            var aop = (typeof lyr.opacity === 'number') ? (lyr.opacity / 100) : 1.0;

            // 1. Live AE Timeline Motion Track playback if layer had existing AE animation
            if (lyr.aeMotionTrack && lyr.aeMotionTrack.length > 1) {
                var sample = sampleMotionTrackAt(lyr.aeMotionTrack, this.currentTime);
                if (sample) {
                    ax += (sample.x - (lyr.origX || 0));
                    ay += (sample.y - (lyr.origY || 0));
                    az += (sample.z - (lyr.origZ || 0));
                    asx = sample.sx; asy = sample.sy;
                    arx = sample.rx; ary = sample.ry; arz = sample.rz;
                    aop = sample.op / 100;
                }
            }

            // 2. Andromeda Layer Animation Preset
            if (lyr.anim && lyr.anim.preset && lyr.anim.preset !== 'none') {
                var an = lyr.anim;
                var lt = this.currentTime - Number(an.delay || 0);
                var ldur = Math.max(0.15, Number(an.duration || 0.9));
                var p = evalCurve(Math.max(0, Math.min(1, lt / ldur)), null, an.ease || 82);
                if (an.preset === 'fade_slide_up') {
                    ay += (1 - p) * 180; aop *= Math.max(0, Math.min(1, lt / (ldur * 0.75)));
                } else if (an.preset === 'pop_elastic') {
                    var over = lt > ldur ? (1 + Math.sin((lt - ldur) * 14) * Math.exp(-(lt - ldur) * 5.5) * 0.14) : p;
                    var scF = Math.max(0.01, lt <= 0 ? 0.01 : over);
                    asx *= scF; asy *= scF; aop *= lt <= 0 ? 0.05 : Math.min(1, lt / 0.15);
                } else if (an.preset === 'flip_3d_y') {
                    ary += (1 - p) * -85; aop *= Math.max(0.05, Math.min(1, lt / (ldur * 0.55)));
                } else if (an.preset === 'z_swoop') {
                    az += (1 - p) * 900; aop *= Math.max(0.05, Math.min(1, lt / (ldur * 0.65)));
                } else if (an.preset === 'zoom_in_fade') {
                    var zf = 0.82 + 0.18 * p; asx *= zf; asy *= zf; aop *= Math.max(0.05, Math.min(1, lt / (ldur * 0.75)));
                } else if (an.preset === 'float_loop') {
                    ay += Math.sin(this.currentTime * 1.8 + i * 0.9) * 18;
                    arz += Math.cos(this.currentTime * 1.2 + i * 0.7) * 2.0;
                } else if (an.preset === 'fade_slide_left') {
                    ax += (1 - p) * 220; aop *= Math.max(0, Math.min(1, lt / (ldur * 0.75)));
                } else if (an.preset === 'flip_3d_x') {
                    arx += (1 - p) * -85; aop *= Math.max(0.05, Math.min(1, lt / (ldur * 0.55)));
                } else if (an.preset === 'z_drop_in') {
                    az += (1 - p) * -750; aop *= Math.max(0.05, Math.min(1, lt / (ldur * 0.55)));
                } else if (an.preset === 'blur_scale_in') {
                    var bf = 1.18 - 0.18 * p; asx *= bf; asy *= bf; aop *= Math.max(0.05, Math.min(1, lt / (ldur * 0.7)));
                } else if (an.preset === 'glitch_snap') {
                    ax += (1 - p) * -260; aop *= lt <= 0 ? 0.05 : 1;
                }
            }

            // 3. Apply Parent Group transform around EXACT MEMBER CENTROID (1:1 parity with AE!)
            if (lyr.groupId && groupMap[lyr.groupId]) {
                var grp = groupMap[lyr.groupId];
                var piv = groupCentroids[grp.id] || { x: 0, y: 0, z: 0 };
                var gs = Math.max(0.01, (grp.scale !== undefined ? grp.scale : 100) / 100);
                function sRand(seedVal) {
                    var x = Math.sin(seedVal * 12.9898 + 78.233) * 43758.5453;
                    return (x - Math.floor(x)) * 2 - 1;
                }
                var sdBase = (Math.round(Number(grp.randSeed || 1)) * 100) + (i + 1) * 17;
                var rPosAmp = Number(grp.randPos || 0);
                var rRotAmp = Number(grp.randRot || 0);
                if (rPosAmp > 0) {
                    ax += sRand(sdBase + 1) * rPosAmp;
                    ay += sRand(sdBase + 2) * rPosAmp;
                    az += sRand(sdBase + 3) * rPosAmp;
                }
                if (rRotAmp > 0) {
                    arx += sRand(sdBase + 4) * rRotAmp;
                    ary += sRand(sdBase + 5) * rRotAmp;
                    arz += sRand(sdBase + 6) * rRotAmp;
                }
                // Local coords relative to centroid -> scale -> rotate -> add centroid + group offset
                var loc = { x: (ax - piv.x) * gs, y: (ay - piv.y) * gs, z: (az - piv.z) * gs };
                var rel = rotateEuler(loc, grp.rx || 0, grp.ry || 0, grp.rz || 0);
                ax = piv.x + (grp.x || 0) + rel.x;
                ay = piv.y + (grp.y || 0) + rel.y;
                az = piv.z + (grp.z || 0) + rel.z;
                arx += (grp.rx || 0); ary += (grp.ry || 0); arz += (grp.rz || 0);
                asx *= gs; asy *= gs;
                aop *= ((grp.opacity !== undefined ? grp.opacity : 100) / 100);
            }

            var centerP = proj.project({ x: ax, y: ay, z: az });
            if (!centerP) continue;
            evaluated.push({ layer: lyr, ax: ax, ay: ay, az: az, arx: arx, ary: ary, arz: arz, asx: asx, asy: asy, aop: aop, depth: centerP.z, centerP: centerP });
        }

        evaluated.sort(function (a, b) { return b.depth - a.depth; });

        for (var j = 0; j < evaluated.length; j++) {
            var e = evaluated[j], lyr = e.layer;
            var isSel = selLayers.indexOf(lyr.id) !== -1;

            var scaleMult = 1.0;
            if (spaceCfg.compensateScale) {
                var denom = Math.max(50, refDist + (lyr.origZ || 0));
                scaleMult = Math.max(0.05, (refDist + e.az) / denom);
            }

            var effW = (lyr.width || 640) * (e.asx / 100) * scaleMult;
            var effH = (lyr.height || 360) * (e.asy / 100) * scaleMult;
            var hw = effW / 2, hh = effH / 2;

            var localCorners = [
                { x: -hw, y: -hh, z: 0 }, { x: hw, y: -hh, z: 0 },
                { x: hw, y: hh, z: 0 }, { x: -hw, y: hh, z: 0 }
            ];
            var worldCorners3D = localCorners.map(function (c) {
                var r = rotateEuler(c, e.arx, e.ary, e.arz);
                return { x: e.ax + r.x, y: e.ay + r.y, z: e.az + r.z };
            });
            var pts = worldCorners3D.map(proj.project);
            if (pts.some(function (p) { return !p; })) continue;

            ctx.save();
            ctx.globalAlpha = Math.max(0.05, Math.min(1, e.aop));

            // REAL Visual Depth-of-Field Blur in POV 1:1 Mode!
            if (this.viewMode === 'POV' && activeCam.rig && activeCam.rig.dofEnabled) {
                var focusDist = (activeCam.rig.dofMode === 'manual')
                    ? Math.max(10, Number(activeCam.rig.manualFocusDist || 2000))
                    : Math.max(10, vLen(vSub(camState.poi, camState.pos)) + Number(activeCam.rig.focusOffset || 0));
                var layerDist = vLen(vSub({ x: e.ax, y: e.ay, z: e.az }, camState.pos));
                var deltaFocus = Math.abs(layerDist - focusDist);
                var ap = Math.max(0, Number(activeCam.rig.aperture || 65));
                var bl = Math.max(0, Number(activeCam.rig.blurLevel || 85));
                var blurPx = Math.min(18, (deltaFocus / 480) * (ap / 60) * (bl / 100));
                if (blurPx > 0.35 && 'filter' in ctx) {
                    ctx.filter = 'blur(' + blurPx.toFixed(1) + 'px)';
                }
            }

            if (lyr.kind === 'model3d') {
                var parsedMesh = (this.showLayerMedia && lyr.sourcePath) ? this._modelCache[lyr.sourcePath] : null;
                var mScale = Math.max(effW, effH);
                var holoColor = isSel ? '#ffffff' : (lyr.color || '#38bdf8');

                if (this.showLayerMedia && parsedMesh && parsedMesh.verts.length > 2) {
                    // LIGHTWEIGHT 3D HOLOGRAM PREVIEW (fast wireframe silhouette + subtle holographic glow, no heavy polygon fills)
                    var pVerts = parsedMesh.verts.map(function (v) {
                        var rv = rotateEuler({ x: v.x * mScale, y: v.y * mScale, z: v.z * mScale }, e.arx, e.ary, e.arz);
                        return proj.project({ x: e.ax + rv.x, y: e.ay + rv.y, z: e.az + rv.z });
                    });

                    // Pass 1: Soft holographic outer glow aura (single batched path — super fast!)
                    ctx.beginPath();
                    for (var me = 0; me < parsedMesh.edges.length; me++) {
                        var pa = pVerts[parsedMesh.edges[me][0]], pb = pVerts[parsedMesh.edges[me][1]];
                        if (pa && pb) { ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); }
                    }
                    ctx.strokeStyle = this._hexToRgba(holoColor, isSel ? 0.30 : 0.16);
                    ctx.lineWidth = isSel ? 3.2 : 2.2;
                    ctx.stroke();

                    // Pass 2: Crisp holographic wireframe core
                    ctx.strokeStyle = this._hexToRgba(holoColor, isSel ? 0.96 : 0.72);
                    ctx.lineWidth = isSel ? 1.1 : 0.8;
                    ctx.stroke();

                    // Pass 3: Subtle holographic scan-nodes
                    if (!this.fastMode && parsedMesh.holoPts && parsedMesh.holoPts.length > 0) {
                        ctx.fillStyle = this._hexToRgba('#e0f2fe', isSel ? 0.7 : 0.35);
                        for (var hp = 0; hp < parsedMesh.holoPts.length; hp++) {
                            var pt = pVerts[parsedMesh.holoPts[hp]];
                            if (pt) ctx.fillRect(pt.x - 0.9, pt.y - 0.9, 1.8, 1.8);
                        }
                    }
                } else {
                    // LAYER BOXES MODE (or unsupported format): Clean 3D Bounding Cube matching model size (no floating buggy label!)
                    var bnd = (lyr.sourcePath && this._modelCache[lyr.sourcePath] && this._modelCache[lyr.sourcePath].bounds) || null;
                    var bx = bnd ? (mScale * bnd.x) / 2 : hw;
                    var by = bnd ? (mScale * bnd.y) / 2 : hh;
                    var bz = bnd ? (mScale * bnd.z) / 2 : (((lyr.depth || Math.max(effW, effH) * 0.6) * (e.asx / 100) * scaleMult) / 2);
                    var boxVerts = [
                        { x: -bx, y: -by, z: -bz }, { x: bx, y: -by, z: -bz }, { x: bx, y: by, z: -bz }, { x: -bx, y: by, z: -bz },
                        { x: -bx, y: -by, z: bz },  { x: bx, y: -by, z: bz },  { x: bx, y: by, z: bz },  { x: -bx, y: by, z: bz }
                    ].map(function (v) {
                        var rv = rotateEuler(v, e.arx, e.ary, e.arz);
                        return proj.project({ x: e.ax + rv.x, y: e.ay + rv.y, z: e.az + rv.z });
                    });
                    if (!boxVerts.some(function (p) { return !p; })) {
                        var cubeFaces = [[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,3,7,4]];
                        ctx.fillStyle = this._hexToRgba(holoColor, isSel ? 0.16 : 0.08);
                        for (var cf = 0; cf < cubeFaces.length; cf++) {
                            var q = cubeFaces[cf];
                            ctx.beginPath();
                            ctx.moveTo(boxVerts[q[0]].x, boxVerts[q[0]].y);
                            ctx.lineTo(boxVerts[q[1]].x, boxVerts[q[1]].y);
                            ctx.lineTo(boxVerts[q[2]].x, boxVerts[q[2]].y);
                            ctx.lineTo(boxVerts[q[3]].x, boxVerts[q[3]].y);
                            ctx.closePath();
                            ctx.fill();
                        }
                        var edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
                        ctx.strokeStyle = holoColor;
                        ctx.lineWidth = isSel ? 1.6 : 1.0;
                        ctx.beginPath();
                        for (var ed = 0; ed < edges.length; ed++) {
                            var a = boxVerts[edges[ed][0]], b = boxVerts[edges[ed][1]];
                            ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
                        }
                        ctx.stroke();
                    }
                }
            } else if (lyr.kind === 'text') {
                // True 3D Flat Plane Text Texture (locks cleanly in 3D space without billboard spinning)
                var txtCanvas = this._getTextCanvas(lyr);
                this._drawPerspectiveImage(ctx, txtCanvas, proj, worldCorners3D);
                if (isSel) {
                    ctx.beginPath();
                    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y);
                    ctx.lineTo(pts[2].x, pts[2].y); ctx.lineTo(pts[3].x, pts[3].y);
                    ctx.closePath();
                    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
                }
            } else {
                // Video / Image / PNG / Generic Layer (respects showLayerMedia toggle!)
                var vidEnt = (this.showLayerMedia && lyr.kind === 'video') ? (this._videoCache[lyr.id] || (lyr.sourcePath && this._videoCache[lyr.sourcePath])) : null;
                var cached = (this.showLayerMedia && !vidEnt) ? (this._thumbCache[lyr.id] || (lyr.sourcePath && this._thumbCache[lyr.sourcePath])) : null;
                var mediaSource = null;
                if (vidEnt) {
                    if (vidEnt.ready && vidEnt.video.readyState >= 2 && !vidEnt.video.seeking) {
                        this._captureVideoFrame(vidEnt);
                        mediaSource = vidEnt.frameCanvas || vidEnt.video;
                    } else if (vidEnt.hasFrame && vidEnt.frameCanvas) {
                        mediaSource = vidEnt.frameCanvas;
                    }
                } else if (cached && cached.canvas) {
                    mediaSource = cached.canvas;
                }

                if (mediaSource) {
                    this._drawPerspectiveImage(ctx, mediaSource, proj, worldCorners3D);
                    ctx.beginPath();
                    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y);
                    ctx.lineTo(pts[2].x, pts[2].y); ctx.lineTo(pts[3].x, pts[3].y);
                    ctx.closePath();
                    ctx.lineWidth = isSel ? 2 : 0.9;
                    ctx.strokeStyle = isSel ? '#ffffff' : (lyr.kind === 'video' ? 'rgba(56,189,248,0.45)' : 'rgba(255,255,255,0.22)');
                    ctx.stroke();
                    if (lyr.kind === 'video' && this.viewMode !== 'POV') {
                        ctx.font = '700 8.5px ui-monospace, monospace';
                        ctx.fillStyle = '#38bdf8';
                        ctx.fillText('▶ VID', pts[0].x + 18, pts[0].y + 11);
                    }
                } else {
                    ctx.beginPath();
                    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y);
                    ctx.lineTo(pts[2].x, pts[2].y); ctx.lineTo(pts[3].x, pts[3].y);
                    ctx.closePath();
                    ctx.fillStyle = this._hexToRgba(lyr.color || '#6366f1', isSel ? 0.34 : 0.18);
                    ctx.fill();
                    ctx.lineWidth = isSel ? 2 : 1;
                    ctx.strokeStyle = isSel ? '#ffffff' : this._hexToRgba(lyr.color || '#6366f1', 0.8);
                    ctx.stroke();

                    ctx.font = '600 11px Inter, system-ui, sans-serif';
                    ctx.fillStyle = isSel ? '#ffffff' : 'rgba(255,255,255,0.88)';
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText(lyr.name, e.centerP.x, e.centerP.y - 6);
                    ctx.font = '500 9px ui-monospace, monospace';
                    ctx.fillStyle = 'rgba(255,255,255,0.52)';
                    var tag = (lyr.aeMotionTrack ? ' • ▶AE' : '') + ((lyr.anim && lyr.anim.preset !== 'none') ? ' • ⚡' : '');
                    ctx.fillText('Z:' + Math.round(e.az) + tag, e.centerP.x, e.centerP.y + 8);
                }
            }
            if ('filter' in ctx) ctx.filter = 'none';
            ctx.restore();

            if (this.viewMode !== 'POV') {
                this._hitItems.push({
                    type: 'layer', id: lyr.id, x: e.centerP.x, y: e.centerP.y,
                    radius: Math.max(18, Math.min(54, Math.abs(pts[1].x - pts[0].x) * 0.38))
                });
            }
        }
    };

    Engine3D.prototype._drawCameraPath = function (ctx, proj, camObj, camState, isActive) {
        var kfs = camObj.keyframes || [];
        var selKfs = isActive ? (this.scene.selectedKfIds || []) : [];
        var selTarget = this.scene.selectedKfTarget || 'pos';
        var camColor = camObj.color || this.accentColor;
        if (kfs.length === 0) return;

        var total = camState.totalDuration;
        if (kfs.length >= 2 && total > 0) {
            var steps = Math.max(36, kfs.length * 22);
            ctx.save();
            ctx.beginPath();
            var started = false;
            for (var s = 0; s <= steps; s++) {
                var ev = evaluateCameraAtTime(camObj, this.scene.comp, (s / steps) * total);
                var sp = proj.project(ev.pos);
                if (!sp) continue;
                if (!started) { ctx.moveTo(sp.x, sp.y); started = true; } else ctx.lineTo(sp.x, sp.y);
            }
            ctx.strokeStyle = isActive ? camColor : this._hexToRgba(camColor, 0.32);
            ctx.lineWidth = isActive ? 2 : 1.2;
            if (!isActive) ctx.setLineDash([4, 4]);
            ctx.stroke();

            if (isActive) {
                ctx.beginPath(); started = false;
                for (var s2 = 0; s2 <= steps; s2++) {
                    var ev2 = evaluateCameraAtTime(camObj, this.scene.comp, (s2 / steps) * total);
                    var sp2 = proj.project(ev2.poi);
                    if (!sp2) continue;
                    if (!started) { ctx.moveTo(sp2.x, sp2.y); started = true; } else ctx.lineTo(sp2.x, sp2.y);
                }
                ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
                ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]); ctx.stroke();
            }
            ctx.restore();
        }
        if (!isActive) return;

        for (var i = 0; i < kfs.length; i++) {
            var kf = kfs[i];
            var isSel = selKfs.indexOf(kf.id) !== -1;
            var isPosSel = isSel && selTarget === 'pos';
            var isPoiSel = isSel && selTarget === 'poi';
            var pPos = proj.project(kf.pos), pPoi = proj.project(kf.poi);

            if (pPos && pPoi) {
                ctx.save();
                ctx.strokeStyle = isSel ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.12)';
                ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
                ctx.beginPath(); ctx.moveTo(pPos.x, pPos.y); ctx.lineTo(pPoi.x, pPoi.y); ctx.stroke();
                ctx.restore();
            }
            if (pPoi) {
                ctx.save();
                var rPoi = isPoiSel ? 6.5 : 4.5;
                ctx.translate(pPoi.x, pPoi.y); ctx.rotate(Math.PI / 4);
                ctx.fillStyle = isPoiSel ? '#ffffff' : '#22d3ee';
                ctx.strokeStyle = isPoiSel ? '#22d3ee' : '#06070a';
                ctx.lineWidth = 1.6;
                ctx.fillRect(-rPoi, -rPoi, rPoi * 2, rPoi * 2);
                ctx.strokeRect(-rPoi, -rPoi, rPoi * 2, rPoi * 2);
                ctx.restore();
                ctx.save();
                ctx.font = '600 9px ui-monospace, monospace';
                ctx.fillStyle = isPoiSel ? '#22d3ee' : 'rgba(34,211,238,0.65)';
                ctx.fillText('F' + (i + 1), pPoi.x + 8, pPoi.y + 3);
                ctx.restore();
                this._hitItems.push({ type: 'poi', id: kf.id, x: pPoi.x, y: pPoi.y, radius: 13 });
            }
            if (pPos) {
                ctx.save();
                ctx.fillStyle = isPosSel ? '#ffffff' : camColor;
                ctx.strokeStyle = isPosSel ? camColor : '#06070a';
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(pPos.x, pPos.y, isPosSel ? 7 : 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.font = '600 10px ui-monospace, monospace';
                ctx.fillStyle = isPosSel ? '#ffffff' : 'rgba(255,255,255,0.75)';
                ctx.fillText('K' + (i + 1), pPos.x + 10, pPos.y + 3);
                ctx.restore();
                this._hitItems.push({ type: 'keyframe', id: kf.id, x: pPos.x, y: pPos.y, radius: 13 });
            }
        }
    };

    Engine3D.prototype._drawCameraFrustum = function (ctx, proj, camObj, camState, isActive) {
        var basis = buildCameraBasis(camState.pos, camState.poi, camState.roll, camState.rotX, camState.rotY);
        var comp = this.scene.comp || { width: 1920, height: 1080 };
        var dist = isActive ? 460 : 340;
        var zoomPx = comp.width * (camState.focalLength / 36.0);
        var halfW = (comp.width / 2) * (dist / zoomPx);
        var halfH = (comp.height / 2) * (dist / zoomPx);

        var center = vAdd(camState.pos, vScale(basis.forward, dist));
        var pts = [
            vAdd(vAdd(center, vScale(basis.right, -halfW)), vScale(basis.down, -halfH)),
            vAdd(vAdd(center, vScale(basis.right, halfW)), vScale(basis.down, -halfH)),
            vAdd(vAdd(center, vScale(basis.right, halfW)), vScale(basis.down, halfH)),
            vAdd(vAdd(center, vScale(basis.right, -halfW)), vScale(basis.down, halfH))
        ].map(proj.project);
        var pEye = proj.project(camState.pos), pPoi = proj.project(camState.poi);
        if (!pEye || pts.some(function (p) { return !p; })) return;

        var camColor = camObj.color || this.accentColor;
        ctx.save();
        if (isActive && pPoi) {
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.moveTo(pEye.x, pEye.y); ctx.lineTo(pPoi.x, pPoi.y); ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(pPoi.x, pPoi.y, 6, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.strokeStyle = isActive ? '#f8fafc' : this._hexToRgba(camColor, 0.45);
        ctx.lineWidth = isActive ? 1.4 : 1;
        for (var i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(pEye.x, pEye.y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
        for (var j = 1; j < 4; j++) ctx.lineTo(pts[j].x, pts[j].y);
        ctx.closePath();
        ctx.fillStyle = isActive ? 'rgba(255,255,255,0.06)' : this._hexToRgba(camColor, 0.04);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = isActive ? '#ffffff' : camColor;
        ctx.beginPath(); ctx.arc(pEye.x, pEye.y, isActive ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
        // Visual DOF Focus Plane indicator in 3D view
        if (isActive && camObj.rig && camObj.rig.dofEnabled) {
            var fDist = (camObj.rig.dofMode === 'manual')
                ? Math.max(50, Number(camObj.rig.manualFocusDist || 2000))
                : Math.max(50, vLen(vSub(camState.poi, camState.pos)) + Number(camObj.rig.focusOffset || 0));
            var fCenter = vAdd(camState.pos, vScale(basis.forward, fDist));
            var fHW = Math.min(900, (comp.width * 0.24) * (fDist / Math.max(400, zoomPx)));
            var fHH = fHW * (comp.height / comp.width);
            var fPts = [
                vAdd(vAdd(fCenter, vScale(basis.right, -fHW)), vScale(basis.down, -fHH)),
                vAdd(vAdd(fCenter, vScale(basis.right, fHW)), vScale(basis.down, -fHH)),
                vAdd(vAdd(fCenter, vScale(basis.right, fHW)), vScale(basis.down, fHH)),
                vAdd(vAdd(fCenter, vScale(basis.right, -fHW)), vScale(basis.down, fHH))
            ].map(proj.project);
            if (!fPts.some(function (p) { return !p; })) {
                ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
                ctx.lineWidth = 1;
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.moveTo(fPts[0].x, fPts[0].y);
                for (var fi = 1; fi < 4; fi++) ctx.lineTo(fPts[fi].x, fPts[fi].y);
                ctx.closePath();
                ctx.stroke();
                ctx.setLineDash([]);
            }
        }

        ctx.font = '600 9.5px Inter, sans-serif';
        ctx.fillStyle = isActive ? '#ffffff' : this._hexToRgba(camColor, 0.85);
        ctx.fillText(camObj.name, pEye.x + 8, pEye.y - 6);
        ctx.restore();
    };

    Engine3D.prototype._drawPOVOverlay = function (ctx, proj, activeCam, camState) {
        var w = this.width, h = this.height;
        var fx = (w - proj.frameW) / 2, fy = (h - proj.frameH) / 2;
        ctx.save();
        ctx.fillStyle = 'rgba(4, 5, 8, 0.82)';
        ctx.fillRect(0, 0, w, fy); ctx.fillRect(0, fy + proj.frameH, w, h - (fy + proj.frameH));
        ctx.fillRect(0, fy, fx, proj.frameH); ctx.fillRect(fx + proj.frameW, fy, w - (fx + proj.frameW), proj.frameH);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
        ctx.strokeRect(fx, fy, proj.frameW, proj.frameH);

        if (this.showSafeGuides) {
            ctx.strokeStyle = 'rgba(255,255,255,0.06)';
            for (var t = 1; t <= 2; t++) {
                ctx.beginPath(); ctx.moveTo(fx + (proj.frameW * t) / 3, fy); ctx.lineTo(fx + (proj.frameW * t) / 3, fy + proj.frameH); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(fx, fy + (proj.frameH * t) / 3); ctx.lineTo(fx + proj.frameW, fy + (proj.frameH * t) / 3); ctx.stroke();
            }
            // Action Safe (90%) & Title Safe (80%)
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = 'rgba(255,255,255,0.11)';
            ctx.strokeRect(fx + proj.frameW * 0.05, fy + proj.frameH * 0.05, proj.frameW * 0.90, proj.frameH * 0.90);
            ctx.strokeStyle = 'rgba(255,255,255,0.07)';
            ctx.strokeRect(fx + proj.frameW * 0.10, fy + proj.frameH * 0.10, proj.frameW * 0.80, proj.frameH * 0.80);
            ctx.setLineDash([]);
        }
        var comp = this.scene.comp || { width: 1920, height: 1080 };
        ctx.font = '500 10px ui-monospace, monospace'; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.textAlign = 'left';
        ctx.fillText(activeCam.name.toUpperCase() + ' 1:1 • ' + comp.width + '×' + comp.height + ' • ' + Math.round(camState.focalLength) + 'mm', fx + 10, fy + proj.frameH - 10);
        ctx.restore();
    };

    Engine3D.prototype._getSelectionCentroid = function (activeCam) {
        var selLayers = this.scene.selectedLayerIds || [], selKfs = this.scene.selectedKfIds || [], selTarget = this.scene.selectedKfTarget || 'pos';
        var pts = [];
        if (selLayers.length > 0) {
            for (var i = 0; i < this.scene.layers.length; i++) {
                var l = this.scene.layers[i];
                if (selLayers.indexOf(l.id) !== -1) pts.push({ x: l.x, y: l.y, z: l.z });
            }
        } else if (selKfs.length > 0 && activeCam) {
            for (var j = 0; j < activeCam.keyframes.length; j++) {
                var k = activeCam.keyframes[j];
                if (selKfs.indexOf(k.id) !== -1) {
                    var pt = (selTarget === 'poi') ? k.poi : k.pos;
                    pts.push({ x: pt.x, y: pt.y, z: pt.z });
                }
            }
        }
        if (pts.length === 0) return null;
        var sum = { x: 0, y: 0, z: 0 };
        for (var p = 0; p < pts.length; p++) { sum.x += pts[p].x; sum.y += pts[p].y; sum.z += pts[p].z; }
        return { x: sum.x / pts.length, y: sum.y / pts.length, z: sum.z / pts.length };
    };

    Engine3D.prototype._drawSelectionGizmo = function (ctx, proj, activeCam) {
        var center = this._getSelectionCentroid(activeCam);
        if (!center) return;
        var p0 = proj.project(center);
        if (!p0) return;

        var len = Math.max(280, Math.min(2400, this.orbit.dist * 0.14));
        var axes = [
            { axis: 'x', vec: { x: len, y: 0, z: 0 }, color: '#ef4444', label: 'X' },
            { axis: 'y', vec: { x: 0, y: len, z: 0 }, color: '#22c55e', label: 'Y' },
            { axis: 'z', vec: { x: 0, y: 0, z: len }, color: '#3b82f6', label: 'Z' }
        ];
        ctx.save();
        for (var i = 0; i < axes.length; i++) {
            var a = axes[i], p1 = proj.project(vAdd(center, a.vec));
            if (!p1) continue;
            ctx.strokeStyle = a.color; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
            ctx.fillStyle = a.color; ctx.beginPath(); ctx.arc(p1.x, p1.y, 5, 0, Math.PI * 2); ctx.fill();
            ctx.font = '700 10px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(a.label, p1.x + (p1.x - p0.x) * 0.14, p1.y + (p1.y - p0.y) * 0.14);
            this._gizmoHandles.push({ axis: a.axis, x0: p0.x, y0: p0.y, x1: p1.x, y1: p1.y, worldLen: len });
        }
        ctx.restore();
    };

    Engine3D.prototype._hexToRgba = function (hex, alpha) {
        var c = (hex || '#6366f1').replace('#', '');
        if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
        var num = parseInt(c, 16);
        return 'rgba(' + ((num >> 16) & 255) + ',' + ((num >> 8) & 255) + ',' + (num & 255) + ',' + alpha + ')';
    };

    Engine3D.prototype._bindEvents = function () {
        var self = this;
        if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
            this._ro = new ResizeObserver(function () { self.resize(); });
            this._ro.observe(this.canvas.parentElement);
        }
        this.canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

        this.canvas.addEventListener('mousedown', function (e) {
            if (!self.scene) return;
            var rect = self.canvas.getBoundingClientRect();
            var mx = e.clientX - rect.left, my = e.clientY - rect.top;
            self.pointer.down = true;
            self.pointer.startX = mx; self.pointer.startY = my; self.pointer.lastX = mx; self.pointer.lastY = my;

            if (e.button === 1 || (e.button === 2 && e.shiftKey)) { self.pointer.mode = 'pan'; return; }
            if (e.button === 2) { self.pointer.mode = 'orbit'; return; }

            if (self.viewMode !== 'POV') {
                for (var g = 0; g < self._gizmoHandles.length; g++) {
                    var h = self._gizmoHandles[g];
                    if (Math.hypot(mx - h.x1, my - h.y1) < 14) {
                        self.pointer.mode = 'gizmo'; self.pointer.axis = h.axis;
                        self.pointer.gizmoHandle = h; self.pointer.gizmoStartSnapshots = self._snapshotSelected();
                        return;
                    }
                }
                var hit = self._hitTest(mx, my);
                if (hit) { self._handleSelectionClick(hit, e.shiftKey); self.pointer.mode = null; return; }
                if (self.toolMode === 'select' || e.altKey) {
                    self.pointer.mode = 'marquee'; self.pointer.marquee = { x1: mx, y1: my, x2: mx, y2: my };
                    self.render(); return;
                }
            }
            self.pointer.mode = (self.viewMode === '3D') ? 'orbit' : 'pan';
        });

        window.addEventListener('mousemove', function (e) {
            if (!self.pointer.down || !self.scene) return;
            var rect = self.canvas.getBoundingClientRect();
            var mx = e.clientX - rect.left, my = e.clientY - rect.top;
            var dx = mx - self.pointer.lastX, dy = my - self.pointer.lastY;
            self.pointer.lastX = mx; self.pointer.lastY = my;

            if (self.pointer.mode === 'orbit' && self.viewMode === '3D') {
                self.orbit.yaw -= dx * 0.0065;
                self.orbit.pitch = Math.max(-1.45, Math.min(1.45, self.orbit.pitch + dy * 0.0065));
                self.render();
            } else if (self.pointer.mode === 'pan') {
                if (self.viewMode === '3D') {
                    var panSpeed = self.orbit.dist * 0.0012;
                    self.orbit.target.x -= dx * panSpeed * Math.cos(self.orbit.yaw);
                    self.orbit.target.z -= dx * panSpeed * Math.sin(self.orbit.yaw);
                    self.orbit.target.y -= dy * panSpeed;
                } else {
                    self.orthoPan.x += dx / self.orthoScale;
                    self.orthoPan.y += (self.viewMode === 'TOP' ? -dy : dy) / self.orthoScale;
                }
                self.render();
            } else if (self.pointer.mode === 'gizmo') {
                var h = self.pointer.gizmoHandle;
                var vx = h.x1 - h.x0, vy = h.y1 - h.y0, screenLen = Math.hypot(vx, vy);
                if (screenLen > 4) {
                    var projPx = ((mx - self.pointer.startX) * vx + (my - self.pointer.startY) * vy) / screenLen;
                    self._applyGizmoDelta(self.pointer.axis, Math.round((projPx / screenLen) * h.worldLen));
                    self.render();
                    if (self.cb.onTransformChange) self.cb.onTransformChange();
                }
            } else if (self.pointer.mode === 'marquee' && self.pointer.marquee) {
                self.pointer.marquee.x2 = mx; self.pointer.marquee.y2 = my; self.render();
            }
        });

        window.addEventListener('mouseup', function (e) {
            if (!self.pointer.down) return;
            if (self.pointer.mode === 'marquee' && self.pointer.marquee) self._finishMarquee(self.pointer.marquee, e.shiftKey);
            self.pointer.down = false; self.pointer.mode = null; self.pointer.marquee = null; self.pointer.gizmoStartSnapshots = null;
            self.render();
        });

        // Zoom up to 120,000 px!
        this.canvas.addEventListener('wheel', function (e) {
            e.preventDefault();
            var factor = e.deltaY > 0 ? 1.12 : 0.89;
            if (self.viewMode === '3D') self.orbit.dist = Math.max(200, Math.min(120000, self.orbit.dist * factor));
            else if (self.viewMode === 'TOP' || self.viewMode === 'SIDE') self.orthoScale = Math.max(0.005, Math.min(2.0, self.orthoScale / factor));
            self.render();
        }, { passive: false });
    };

    Engine3D.prototype._hitTest = function (mx, my) {
        var order = ['poi', 'keyframe', 'layer'];
        for (var o = 0; o < order.length; o++) {
            for (var i = this._hitItems.length - 1; i >= 0; i--) {
                var it = this._hitItems[i];
                if (it.type === order[o] && Math.hypot(mx - it.x, my - it.y) <= it.radius) return it;
            }
        }
        return null;
    };

    Engine3D.prototype._handleSelectionClick = function (hit, shiftKey) {
        if (hit.type === 'layer') {
            this.scene.selectedKfIds = [];
            if (shiftKey) {
                var idx = this.scene.selectedLayerIds.indexOf(hit.id);
                if (idx === -1) this.scene.selectedLayerIds.push(hit.id); else this.scene.selectedLayerIds.splice(idx, 1);
            } else this.scene.selectedLayerIds = [hit.id];
        } else if (hit.type === 'keyframe' || hit.type === 'poi') {
            this.scene.selectedLayerIds = [];
            this.scene.selectedKfTarget = (hit.type === 'poi') ? 'poi' : 'pos';
            if (shiftKey) {
                var kIdx = this.scene.selectedKfIds.indexOf(hit.id);
                if (kIdx === -1) this.scene.selectedKfIds.push(hit.id); else this.scene.selectedKfIds.splice(kIdx, 1);
            } else this.scene.selectedKfIds = [hit.id];
        }
        this.render();
        if (this.cb.onSelectionChange) this.cb.onSelectionChange();
    };

    Engine3D.prototype._finishMarquee = function (m, shiftKey) {
        var minX = Math.min(m.x1, m.x2), maxX = Math.max(m.x1, m.x2), minY = Math.min(m.y1, m.y2), maxY = Math.max(m.y1, m.y2);
        if (maxX - minX < 5 && maxY - minY < 5) {
            if (!shiftKey) { this.scene.selectedLayerIds = []; this.scene.selectedKfIds = []; if (this.cb.onSelectionChange) this.cb.onSelectionChange(); }
            return;
        }
        var foundLayers = [], foundKfs = [], foundPois = [];
        for (var i = 0; i < this._hitItems.length; i++) {
            var it = this._hitItems[i];
            if (it.x >= minX && it.x <= maxX && it.y >= minY && it.y <= maxY) {
                if (it.type === 'layer') foundLayers.push(it.id);
                else if (it.type === 'keyframe') foundKfs.push(it.id);
                else if (it.type === 'poi') foundPois.push(it.id);
            }
        }
        if (foundLayers.length > 0) {
            this.scene.selectedKfIds = [];
            this.scene.selectedLayerIds = shiftKey ? Array.from(new Set(this.scene.selectedLayerIds.concat(foundLayers))) : foundLayers;
        } else if (foundKfs.length > 0) {
            this.scene.selectedLayerIds = []; this.scene.selectedKfTarget = 'pos';
            this.scene.selectedKfIds = shiftKey ? Array.from(new Set(this.scene.selectedKfIds.concat(foundKfs))) : foundKfs;
        } else if (foundPois.length > 0) {
            this.scene.selectedLayerIds = []; this.scene.selectedKfTarget = 'poi';
            this.scene.selectedKfIds = shiftKey ? Array.from(new Set(this.scene.selectedKfIds.concat(foundPois))) : foundPois;
        } else if (!shiftKey) {
            this.scene.selectedLayerIds = []; this.scene.selectedKfIds = [];
        }
        if (this.cb.onSelectionChange) this.cb.onSelectionChange();
    };

    Engine3D.prototype._snapshotSelected = function () {
        var snaps = { layers: {}, kfs: {}, target: this.scene.selectedKfTarget || 'pos' };
        var selL = this.scene.selectedLayerIds || [], selK = this.scene.selectedKfIds || [], activeCam = this._getActiveCamera();
        for (var i = 0; i < this.scene.layers.length; i++) {
            var l = this.scene.layers[i];
            if (selL.indexOf(l.id) !== -1) snaps.layers[l.id] = { x: l.x, y: l.y, z: l.z };
        }
        if (activeCam) {
            for (var j = 0; j < activeCam.keyframes.length; j++) {
                var k = activeCam.keyframes[j];
                if (selK.indexOf(k.id) !== -1) {
                    var src = (snaps.target === 'poi') ? k.poi : k.pos;
                    snaps.kfs[k.id] = { x: src.x, y: src.y, z: src.z };
                }
            }
        }
        return snaps;
    };

    Engine3D.prototype._applyGizmoDelta = function (axis, delta) {
        var snaps = this.pointer.gizmoStartSnapshots; if (!snaps) return;
        for (var i = 0; i < this.scene.layers.length; i++) {
            var l = this.scene.layers[i];
            if (snaps.layers[l.id]) l[axis] = snaps.layers[l.id][axis] + delta;
        }
        var activeCam = this._getActiveCamera();
        if (activeCam) {
            for (var j = 0; j < activeCam.keyframes.length; j++) {
                var k = activeCam.keyframes[j];
                if (snaps.kfs[k.id]) {
                    if (snaps.target === 'poi') k.poi[axis] = snaps.kfs[k.id][axis] + delta;
                    else k.pos[axis] = snaps.kfs[k.id][axis] + delta;
                }
            }
        }
    };

    Engine3D.prototype.captureSnapshot = function (outW, outH) {
        var w = outW || 240, h = outH || 135;
        var off = document.createElement('canvas'); off.width = w; off.height = h;
        var octx = off.getContext('2d');
        octx.fillStyle = '#06070a'; octx.fillRect(0, 0, w, h);
        octx.drawImage(this.canvas, 0, 0, w, h);
        return off.toDataURL('image/jpeg', 0.82);
    };

    Engine3D.prototype.captureAnimatedGIF = function (outW, outH, frameCount) {
        if (!global.AndromedaGifEncoder || !this.scene) return this.captureSnapshot(outW, outH);
        var w = outW || 200, h = outH || 112, frames = Math.max(6, Math.min(20, frameCount || 12));
        var activeCam = this._getActiveCamera();
        var ev0 = evaluateCameraAtTime(activeCam, this.scene.comp, 0);
        var total = Math.max(0.5, ev0.totalDuration || 2.0), prevTime = this.currentTime;
        var off = document.createElement('canvas'); off.width = w; off.height = h;
        var octx = off.getContext('2d'), rgbaFrames = [];
        for (var i = 0; i < frames; i++) {
            this.currentTime = (i / frames) * total;
            this.render();
            octx.fillStyle = '#06070a'; octx.fillRect(0, 0, w, h);
            octx.drawImage(this.canvas, 0, 0, w, h);
            rgbaFrames.push(octx.getImageData(0, 0, w, h).data);
        }
        this.currentTime = prevTime; this.render();
        return global.AndromedaGifEncoder.encodeGIF(rgbaFrames, w, h, Math.min(18, Math.max(7, Math.round((total / frames) * 100))));
    };


    // Studio-Grade Preset Mini-Preview (static at rest, animates ONLY on hover)
    Engine3D.drawPresetMiniFrame = function (canvas, preset, normT, accentColor) {
        var ctx = canvas.getContext('2d');
        var w = (isFinite(canvas.width) && canvas.width > 10) ? canvas.width : 220, h = (isFinite(canvas.height) && canvas.height > 10) ? canvas.height : 124;
        var accent = accentColor || '#6366f1';

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#06070b';
        ctx.fillRect(0, 0, w, h);

        // Ambient studio glow
        var bg = ctx.createRadialGradient(w * 0.5, h * 0.35, 4, w * 0.5, h * 0.5, w * 0.7);
        bg.addColorStop(0, 'rgba(255,255,255,0.08)');
        bg.addColorStop(0.55, 'rgba(99,102,241,0.04)');
        bg.addColorStop(1, 'rgba(6,7,11,0)');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

        var kfs = (preset.cameras && preset.cameras[0] && preset.cameras[0].keyframes) ? preset.cameras[0].keyframes : (preset.keyframes || []);
        var rig = (preset.cameras && preset.cameras[0] && preset.cameras[0].rig) ? preset.cameras[0].rig : (preset.rig || {});
        if (kfs.length === 0) return;

        var fakeCam = { keyframes: kfs, rig: rig };
        var fakeComp = { width: 1920, height: 1080 };
        var ev0 = evaluateCameraAtTime(fakeCam, fakeComp, 0);
        var total = Math.max(0.2, ev0.totalDuration || 2.0);
        var curT = Math.max(0, Math.min(1, normT || 0)) * total;
        var evCur = evaluateCameraAtTime(fakeCam, fakeComp, curT);

        var yaw = -0.56, pitch = 0.36, dist = 6400;
        var cp = Math.cos(pitch), sp = Math.sin(pitch);
        var eye = { x: dist * Math.sin(yaw) * cp, y: -dist * sp, z: -dist * Math.cos(yaw) * cp };
        var basis = buildCameraBasis(eye, { x: 0, y: 0, z: 0 }, 0, 0, 0);
        var fov = Math.min(w, h) * 1.18;
        function proj(p) {
            var rel = vSub(p, eye), vz = vDot(rel, basis.forward);
            if (vz <= 30) return null;
            var s = fov / vz;
            return { x: w / 2 + vDot(rel, basis.right) * s, y: h / 2 + vDot(rel, basis.down) * s };
        }

        // Subtle floor perspective grid
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 0.7;
        for (var g = -2400; g <= 2400; g += 800) {
            var ga = proj({ x: g, y: 540, z: -2400 }), gb = proj({ x: g, y: 540, z: 2400 });
            if (ga && gb) { ctx.beginPath(); ctx.moveTo(ga.x, ga.y); ctx.lineTo(gb.x, gb.y); ctx.stroke(); }
            var gc = proj({ x: -2400, y: 540, z: g }), gd = proj({ x: 2400, y: 540, z: g });
            if (gc && gd) { ctx.beginPath(); ctx.moveTo(gc.x, gc.y); ctx.lineTo(gd.x, gd.y); ctx.stroke(); }
        }

        // Sleek floating glass parallax cards
        var planeZs = [0, 750, 1500];
        for (var pz = 2; pz >= 0; pz--) {
            var z = planeZs[pz], hw = 640, hh = 360;
            var corners = [{ x: -hw, y: -hh, z: z }, { x: hw, y: -hh, z: z }, { x: hw, y: hh, z: z }, { x: -hw, y: hh, z: z }].map(proj);
            if (corners.some(function (c) { return !c; })) continue;
            ctx.beginPath();
            ctx.moveTo(corners[0].x, corners[0].y);
            for (var c = 1; c < 4; c++) ctx.lineTo(corners[c].x, corners[c].y);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255,255,255,' + (0.035 + (2 - pz) * 0.03) + ')';
            ctx.strokeStyle = 'rgba(255,255,255,' + (0.12 + (2 - pz) * 0.07) + ')';
            ctx.lineWidth = 0.85;
            ctx.fill(); ctx.stroke();
        }

        // Glowing motion path + speed dots
        ctx.save();
        ctx.beginPath();
        var started = false;
        for (var s = 0; s <= 32; s++) {
            var e = evaluateCameraAtTime(fakeCam, fakeComp, (s / 32) * total);
            var sp2 = proj(e.pos);
            if (!sp2) continue;
            if (!started) { ctx.moveTo(sp2.x, sp2.y); started = true; } else ctx.lineTo(sp2.x, sp2.y);
        }
        ctx.strokeStyle = accent;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 8;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();

        // Active camera frustum pyramid + POI reticle
        var cBasis = buildCameraBasis(evCur.pos, evCur.poi, evCur.roll, 0, 0);
        var fDist = 520;
        var fCenter = vAdd(evCur.pos, vScale(cBasis.forward, fDist));
        var fPts = [
            vAdd(vAdd(fCenter, vScale(cBasis.right, -170)), vScale(cBasis.down, -95)),
            vAdd(vAdd(fCenter, vScale(cBasis.right, 170)), vScale(cBasis.down, -95)),
            vAdd(vAdd(fCenter, vScale(cBasis.right, 170)), vScale(cBasis.down, 95)),
            vAdd(vAdd(fCenter, vScale(cBasis.right, -170)), vScale(cBasis.down, 95))
        ].map(proj);
        var pCam = proj(evCur.pos), pPoi = proj(evCur.poi);

        if (pCam && pPoi) {
            ctx.strokeStyle = 'rgba(34,211,238,0.55)'; ctx.lineWidth = 0.9; ctx.setLineDash([2, 2]);
            ctx.beginPath(); ctx.moveTo(pCam.x, pCam.y); ctx.lineTo(pPoi.x, pPoi.y); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(pPoi.x, pPoi.y, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        if (pCam && !fPts.some(function (p) { return !p; })) {
            ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 0.9;
            for (var f = 0; f < 4; f++) { ctx.beginPath(); ctx.moveTo(pCam.x, pCam.y); ctx.lineTo(fPts[f].x, fPts[f].y); ctx.stroke(); }
            ctx.beginPath(); ctx.moveTo(fPts[0].x, fPts[0].y);
            for (var f2 = 1; f2 < 4; f2++) ctx.lineTo(fPts[f2].x, fPts[f2].y);
            ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill(); ctx.stroke();
        }
        if (pCam) {
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(pCam.x, pCam.y, 3.6, 0, Math.PI * 2); ctx.fill();
        }

        // Soft edge vignette
        var vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.72);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.45)');
        ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);
    };

    global.AndromedaEngine3D = Engine3D;
    global.evaluateAndromedaCamera = evaluateCameraAtTime;
})(window);
