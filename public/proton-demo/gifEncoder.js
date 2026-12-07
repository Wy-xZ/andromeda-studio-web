/**
 * Andromeda Stage v5.2 — Lightweight Pure-JS GIF89a Encoder
 * Captures real animated GIFs (data:image/gif;base64,...) directly from the 3D viewport
 * using a fast 6x6x6 + 40-gray 256-color palette and LZW compression.
 */
(function (global) {
    'use strict';

    // Build fixed 256-color palette (216 web-safe cube + 40 dark-UI grayscale steps)
    var PALETTE = new Uint8Array(256 * 3);
    (function () {
        var idx = 0;
        for (var r = 0; r < 6; r++) {
            for (var g = 0; g < 6; g++) {
                for (var b = 0; b < 6; b++) {
                    PALETTE[idx++] = Math.round(r * 51);
                    PALETTE[idx++] = Math.round(g * 51);
                    PALETTE[idx++] = Math.round(b * 51);
                }
            }
        }
        for (var k = 0; k < 40; k++) {
            var v = Math.round((k / 39) * 255);
            PALETTE[idx++] = v;
            PALETTE[idx++] = v;
            PALETTE[idx++] = v;
        }
    })();

    function mapColorIndex(r, g, b) {
        // Check if near-grayscale for cleaner dark UI gradients
        var maxC = Math.max(r, g, b);
        var minC = Math.min(r, g, b);
        if (maxC - minC < 14) {
            var avg = (r + g + b) / 3;
            return 216 + Math.min(39, Math.max(0, Math.round((avg / 255) * 39)));
        }
        var ri = Math.round(r / 51);
        var gi = Math.round(g / 51);
        var bi = Math.round(b / 51);
        return ri * 36 + gi * 6 + bi;
    }

    function lzwEncode(indices, minCodeSize) {
        var clearCode = 1 << minCodeSize;
        var eoiCode = clearCode + 1;
        var out = [];
        var bitBuf = 0, bitCount = 0;
        var subBlock = [];

        function flushSub() {
            if (subBlock.length > 0) {
                out.push(subBlock.length);
                for (var i = 0; i < subBlock.length; i++) out.push(subBlock[i]);
                subBlock.length = 0;
            }
        }

        function writeCode(code, size) {
            bitBuf |= (code << bitCount);
            bitCount += size;
            while (bitCount >= 8) {
                subBlock.push(bitBuf & 0xff);
                bitBuf >>= 8;
                bitCount -= 8;
                if (subBlock.length === 255) flushSub();
            }
        }

        var codeSize = minCodeSize + 1;
        var nextCode = eoiCode + 1;
        var dict = new Map();

        writeCode(clearCode, codeSize);
        var prefix = indices[0];

        for (var i = 1; i < indices.length; i++) {
            var k = indices[i];
            var key = (prefix << 8) | k;
            var found = dict.get(key);
            if (found !== undefined) {
                prefix = found;
            } else {
                writeCode(prefix, codeSize);
                if (nextCode < 4096) {
                    dict.set(key, nextCode++);
                    if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
                } else {
                    writeCode(clearCode, codeSize);
                    dict.clear();
                    codeSize = minCodeSize + 1;
                    nextCode = eoiCode + 1;
                }
                prefix = k;
            }
        }

        writeCode(prefix, codeSize);
        writeCode(eoiCode, codeSize);
        if (bitCount > 0) subBlock.push(bitBuf & 0xff);
        flushSub();
        out.push(0); // block terminator
        return out;
    }

    function encodeGIF(framesRGBA, width, height, delayCs) {
        var bytes = [];
        function pushStr(s) { for (var i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i)); }
        function push16(v) { bytes.push(v & 0xff, (v >> 8) & 0xff); }

        // Header
        pushStr('GIF89a');
        push16(width);
        push16(height);
        bytes.push(0xf7, 0x00, 0x00); // GCT flag=1, 256 colors

        // Global Color Table
        for (var p = 0; p < PALETTE.length; p++) bytes.push(PALETTE[p]);

        // Netscape 2.0 Infinite Loop Application Extension
        bytes.push(0x21, 0xff, 0x0b);
        pushStr('NETSCAPE2.0');
        bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

        var delay = Math.max(4, delayCs || 10);
        var pixelCount = width * height;
        var indices = new Uint8Array(pixelCount);

        for (var f = 0; f < framesRGBA.length; f++) {
            var data = framesRGBA[f];
            for (var i = 0, j = 0; i < pixelCount; i++, j += 4) {
                indices[i] = mapColorIndex(data[j], data[j + 1], data[j + 2]);
            }

            // Graphic Control Extension
            bytes.push(0x21, 0xf9, 0x04, 0x04);
            push16(delay);
            bytes.push(0x00, 0x00);

            // Image Descriptor
            bytes.push(0x2c);
            push16(0); push16(0);
            push16(width); push16(height);
            bytes.push(0x00); // No local color table

            // LZW Image Data
            bytes.push(8); // min code size = 8
            var lzw = lzwEncode(indices, 8);
            for (var b = 0; b < lzw.length; b++) bytes.push(lzw[b]);
        }

        bytes.push(0x3b); // Trailer

        // Convert to base64 data URL
        var bin = '';
        var chunk = 8192;
        for (var c = 0; c < bytes.length; c += chunk) {
            bin += String.fromCharCode.apply(null, bytes.slice(c, c + chunk));
        }
        return 'data:image/gif;base64,' + btoa(bin);
    }

    global.AndromedaGifEncoder = { encodeGIF: encodeGIF };
})(window);
