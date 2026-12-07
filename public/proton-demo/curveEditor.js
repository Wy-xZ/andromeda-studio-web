/**
 * Andromeda Stage v6.1 — Responsive HiDPI Minimalist Cubic-Bezier Graph Editor
 */
(function (global) {
    'use strict';

    var CURVE_PRESETS = {
        linear:   [0.00, 0.00, 1.00, 1.00],
        ease:     [0.42, 0.00, 0.58, 1.00],
        smooth:   [0.65, 0.00, 0.35, 1.00],
        expoOut:  [0.16, 1.00, 0.30, 1.00],
        snappy:   [0.82, 0.00, 0.18, 1.00],
        cineSlow: [0.76, 0.00, 0.24, 1.00]
    };

    function evaluateBezier(t, curve) {
        if (t <= 0) return 0;
        if (t >= 1) return 1;
        var c = curve || [0.65, 0, 0.35, 1];
        var x1 = Math.max(0, Math.min(1, Number(c[0])));
        var y1 = Number(c[1]);
        var x2 = Math.max(0, Math.min(1, Number(c[2])));
        var y2 = Number(c[3]);

        var u = t;
        for (var i = 0; i < 6; i++) {
            var inv = 1 - u;
            var bx = 3 * inv * inv * u * x1 + 3 * inv * u * u * x2 + u * u * u;
            var dx = 3 * inv * inv * x1 + 6 * inv * u * (x2 - x1) + 3 * u * u * (1 - x2);
            if (Math.abs(dx) < 1e-6) break;
            u -= (bx - t) / dx;
            if (u < 0) u = 0; if (u > 1) u = 1;
        }
        var inv2 = 1 - u;
        return 3 * inv2 * inv2 * u * y1 + 3 * inv2 * u * u * y2 + u * u * u;
    }

    function CurveEditor(canvas, onChange) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.onChange = onChange || function () {};
        this.curve = [0.65, 0.0, 0.35, 1.0];
        this.accent = '#6366f1';
        this.dragging = null;
        this.padX = 18;
        this.padY = 16;
        this.cssW = 280;
        this.cssH = 112;

        this._bind();
        this.resize();
    }

    CurveEditor.prototype.resize = function () {
        var rect = this.canvas.getBoundingClientRect();
        if (rect.width < 20 || rect.height < 20) return;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.cssW = Math.floor(rect.width);
        this.cssH = Math.floor(rect.height);
        this.canvas.width = Math.floor(this.cssW * dpr);
        this.canvas.height = Math.floor(this.cssH * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.render();
    };

    CurveEditor.prototype.setCurve = function (c) {
        if (Array.isArray(c) && c.length === 4) {
            this.curve = [Number(c[0]), Number(c[1]), Number(c[2]), Number(c[3])];
        } else {
            this.curve = [0.65, 0.0, 0.35, 1.0];
        }
        this.resize();
    };

    CurveEditor.prototype.setAccent = function (hex) {
        this.accent = hex || '#6366f1';
        this.render();
    };

    CurveEditor.prototype._toPx = function (nx, ny) {
        var w = Math.max(40, this.cssW - this.padX * 2);
        var h = Math.max(40, this.cssH - this.padY * 2);
        return { x: this.padX + nx * w, y: this.padY + (1 - ny) * h };
    };

    CurveEditor.prototype._toNorm = function (px, py) {
        var w = Math.max(40, this.cssW - this.padX * 2);
        var h = Math.max(40, this.cssH - this.padY * 2);
        return {
            x: Math.max(0.01, Math.min(0.99, (px - this.padX) / w)),
            y: Math.max(-0.25, Math.min(1.25, 1 - (py - this.padY) / h))
        };
    };

    CurveEditor.prototype.render = function () {
        var ctx = this.ctx, W = (isFinite(this.cssW) && this.cssW > 20) ? this.cssW : 280, H = (isFinite(this.cssH) && this.cssH > 20) ? this.cssH : 112;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#07080c';
        ctx.fillRect(0, 0, W, H);

        var p0 = this._toPx(0, 0);
        var p1 = this._toPx(this.curve[0], this.curve[1]);
        var p2 = this._toPx(this.curve[2], this.curve[3]);
        var p3 = this._toPx(1, 1);

        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        for (var g = 0; g <= 4; g++) {
            var gx = this._toPx(g / 4, 0).x;
            var gy = this._toPx(0, g / 4).y;
            ctx.beginPath(); ctx.moveTo(gx, p3.y); ctx.lineTo(gx, p0.y); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(p0.x, gy); ctx.lineTo(p3.x, gy); ctx.stroke();
        }

        ctx.strokeStyle = 'rgba(255,255,255,0.09)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p3.x, p3.y); ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p3.x, p3.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();

        ctx.strokeStyle = this.accent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath(); ctx.arc(p0.x, p0.y, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(p3.x, p3.y, 3, 0, Math.PI * 2); ctx.fill();

        [ { pt: p1, color: '#22d3ee' }, { pt: p2, color: '#f8fafc' } ].forEach(function (h) {
            ctx.fillStyle = h.color;
            ctx.strokeStyle = '#07080c';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(h.pt.x, h.pt.y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });

        ctx.font = '500 9.5px ui-monospace, monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillText('cubic-bezier(' + this.curve.map(function (n) { return n.toFixed(2); }).join(', ') + ')', this.padX, 11);
        ctx.restore();
    };

    CurveEditor.prototype._bind = function () {
        var self = this;
        function getPos(e) {
            var rect = self.canvas.getBoundingClientRect();
            return { x: e.clientX - rect.left, y: e.clientY - rect.top };
        }
        this.canvas.setAttribute('draggable', 'false');
        this.canvas.addEventListener('dragstart', function (e) {
            e.preventDefault();
            e.stopPropagation();
        });
        this.canvas.addEventListener('dblclick', function (e) {
            e.preventDefault();
            e.stopPropagation();
            self.curve = [0.65, 0.0, 0.35, 1.0];
            self.render();
            self.onChange(self.curve.slice());
        });
        this.canvas.addEventListener('mousedown', function (e) {
            e.preventDefault();
            e.stopPropagation();
            var pos = getPos(e);
            var p1 = self._toPx(self.curve[0], self.curve[1]);
            var p2 = self._toPx(self.curve[2], self.curve[3]);
            var d1 = Math.hypot(pos.x - p1.x, pos.y - p1.y);
            var d2 = Math.hypot(pos.x - p2.x, pos.y - p2.y);
            if (d1 < 16 && d1 <= d2) self.dragging = 1;
            else if (d2 < 16) self.dragging = 2;
        });
        window.addEventListener('mousemove', function (e) {
            if (!self.dragging) return;
            var n = self._toNorm(getPos(e).x, getPos(e).y);
            if (self.dragging === 1) { self.curve[0] = Number(n.x.toFixed(2)); self.curve[1] = Number(n.y.toFixed(2)); }
            else { self.curve[2] = Number(n.x.toFixed(2)); self.curve[3] = Number(n.y.toFixed(2)); }
            self.render();
            self.onChange(self.curve.slice());
        });
        window.addEventListener('mouseup', function () { self.dragging = null; });

        if (typeof ResizeObserver !== 'undefined') {
            var ro = new ResizeObserver(function () { self.resize(); });
            ro.observe(this.canvas);
        }
        window.addEventListener('resize', function () { self.resize(); });
    };

    global.ANDROMEDA_CURVE_PRESETS = CURVE_PRESETS;
    global.evaluateAndromedaBezier = evaluateBezier;
    global.AndromedaCurveEditor = CurveEditor;
})(window);
