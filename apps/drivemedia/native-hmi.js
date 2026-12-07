'use strict';

/*
 * Native HMI artwork renderer. Text is rasterized into PNG so Russian glyphs
 * remain readable even though standard RHMI text cells in the pinned community
 * kit sanitize non-ASCII characters. The RHMI buttons remain real focusable
 * components and are used for rotary/controller navigation.
 */

var Canvas;
try { Canvas = require('./kit/canvas'); } catch (ignore) { Canvas = null; }


var CYRILLIC = {
    'А': ['01110','10001','10001','11111','10001','10001','10001'],
    'Б': ['11111','10000','10000','11110','10001','10001','11110'],
    'В': ['11110','10001','10001','11110','10001','10001','11110'],
    'Г': ['11111','10000','10000','10000','10000','10000','10000'],
    'Д': ['00110','01010','01010','01010','10001','11111','10001'],
    'Е': ['11111','10000','10000','11110','10000','10000','11111'],
    'Ё': ['01010','11111','10000','11110','10000','10000','11111'],
    'Ж': ['10101','10101','01110','00100','01110','10101','10101'],
    'З': ['11110','00001','00001','01110','00001','00001','11110'],
    'И': ['10001','10011','10101','11001','10001','10001','10001'],
    'Й': ['01010','10001','10011','10101','11001','10001','10001'],
    'К': ['10001','10010','10100','11000','10100','10010','10001'],
    'Л': ['00111','01001','01001','01001','10001','10001','10001'],
    'М': ['10001','11011','10101','10101','10001','10001','10001'],
    'Н': ['10001','10001','10001','11111','10001','10001','10001'],
    'О': ['01110','10001','10001','10001','10001','10001','01110'],
    'П': ['11111','10001','10001','10001','10001','10001','10001'],
    'Р': ['11110','10001','10001','11110','10000','10000','10000'],
    'С': ['01111','10000','10000','10000','10000','10000','01111'],
    'Т': ['11111','00100','00100','00100','00100','00100','00100'],
    'У': ['10001','10001','10001','01111','00001','10001','01110'],
    'Ф': ['00100','01110','10101','10101','01110','00100','00100'],
    'Х': ['10001','10001','01010','00100','01010','10001','10001'],
    'Ц': ['10001','10001','10001','10001','10001','11111','00001'],
    'Ч': ['10001','10001','10001','01111','00001','00001','00001'],
    'Ш': ['10101','10101','10101','10101','10101','10101','11111'],
    'Щ': ['10101','10101','10101','10101','10101','11111','00001'],
    'Ъ': ['11000','01000','01000','01110','01001','01001','01110'],
    'Ы': ['10001','10001','11001','10101','10101','10101','11001'],
    'Ь': ['10000','10000','10000','11110','10001','10001','11110'],
    'Э': ['01111','10000','10000','01110','10000','10000','01111'],
    'Ю': ['10010','10101','10101','11101','10101','10101','10010'],
    'Я': ['01111','10001','10001','01111','00101','01001','10001']
};

function drawText(canvas, value, x, baseline, size, color) {
    var text = String(value === undefined || value === null ? '' : value);
    var scale = Math.max(1, Math.floor(Number(size || 16) / 8));
    var cursor = x;
    for (var index = 0; index < text.length; index += 1) {
        var character = text.charAt(index);
        var upper = character.toUpperCase();
        var pattern = CYRILLIC[upper];
        if (pattern) {
            var top = baseline - 7 * scale;
            for (var row = 0; row < 7; row += 1) {
                for (var column = 0; column < 5; column += 1) {
                    if (pattern[row].charAt(column) === '1') {
                        canvas.fillRect(cursor + column * scale, top + row * scale, scale, scale, color);
                    }
                }
            }
            cursor += 6 * scale;
        } else if (character === ' ') {
            cursor += 3 * scale;
        } else {
            var width = canvas.text(character, cursor, baseline, size, color, { font: 'label' });
            cursor += width || (5 * scale);
        }
    }
    return cursor - x;
}

function createNativeHmi(options) {
    options = options || {};
    var ui = options.ui;
    var qrRenderer = options.qrRenderer || null;
    var width = Math.max(640, Math.min(1920, Number(options.width) || 1280));
    var height = Math.max(360, Math.min(900, Number(options.height) || 480));
    var theme = options.theme || 'm_tricolour';
    var colors = theme === 'ice'
        ? { bg: '#101820', panel: '#1C2A34', line: '#7193A5', accent: '#A8D8E8', hot: '#E8F4F8', muted: '#A3B4BE' }
        : theme === 'amber'
            ? { bg: '#100F0A', panel: '#292316', line: '#80632D', accent: '#F1B84B', hot: '#FFF2D6', muted: '#BAA77B' }
            : theme === 'm_red'
                ? { bg: '#101014', panel: '#211B21', line: '#773B42', accent: '#E45B63', hot: '#F7E9EA', muted: '#B9A5A8' }
                : { bg: '#071116', panel: '#142329', line: '#3E6F6C', accent: '#6FB7B3', hot: '#F1F8F7', muted: '#9BB3B4' };

    function draw(screen, title, lines, selectedIndex, subtitle) {
        if (!Canvas || !ui || typeof ui.image !== 'function') return Promise.resolve(false);
        var canvas = new Canvas(width, height);
        canvas.clear(colors.bg);
        canvas.fillRect(0, 0, width, 6, colors.accent);
        drawText(canvas, 'DriveMedia', 46, 60, 25, colors.accent);
        drawText(canvas, String(title || ''), 46, 116, 37, colors.hot);
        if (subtitle) drawText(canvas, String(subtitle), 48, 154, 18, colors.muted);

        var y = 188;
        var lineHeight = Math.min(48, Math.max(31, Math.floor((height - y - 32) / Math.max(1, Math.min(6, lines.length || 1)))));
        lines.slice(0, 6).forEach(function (line, index) {
            var active = index === selectedIndex;
            canvas.roundRect(42, y, width - 84, lineHeight - 7, 10, active ? '#234448' : colors.panel);
            canvas.strokeRoundRect(42, y, width - 84, lineHeight - 7, 10, 1, active ? colors.accent : colors.line);
            drawText(canvas, String(index + 1).padStart(2, '0'), 62, y + lineHeight / 2 + 5, 18, active ? colors.accent : colors.muted);
            var value = typeof line === 'string' ? line : line && line.title || '';
            var sub = typeof line === 'object' && line ? line.subtitle : '';
            drawText(canvas, value, 118, y + lineHeight / 2 + 5, 21, colors.hot);
            if (sub) drawText(canvas, String(sub), width - 310, y + lineHeight / 2 + 5, 15, colors.muted);
            y += lineHeight;
        });
        canvas.fillRect(42, height - 23, width - 84, 1, colors.line);
        drawText(canvas, 'iDrive Controller  |  Native service client', 46, height - 6, 14, colors.muted);
        return ui.image(screen + '_GFX', canvas).then(function () { return true; });
    }

    function renderQr(screen, payload) {
        var value = String(payload || '').trim();
        if (!qrRenderer || !ui || typeof ui.image !== 'function' ||
            value.indexOf('https://') !== 0 || value.length > 2048) return Promise.resolve(false);
        var render = typeof qrRenderer === 'function' ? qrRenderer :
            (typeof qrRenderer.render === 'function' ? qrRenderer.render.bind(qrRenderer) : null);
        if (!render) return Promise.resolve(false);
        return Promise.resolve().then(function () {
            return render(value, { width: Math.min(320, Math.floor(width * 0.28)), height: Math.min(320, height - 190), margin: 2 });
        }).then(function (image) {
            if (!image) return false;
            return ui.image(screen + '_GFX', image).then(function () { return true; });
        });
    }

    return {
        available: !!Canvas,
        render: draw,
        renderQr: renderQr,
        qrAvailable: !!qrRenderer
    };
}

module.exports = {
    createNativeHmi: createNativeHmi,
    drawText: drawText,
    CYRILLIC: CYRILLIC
};
