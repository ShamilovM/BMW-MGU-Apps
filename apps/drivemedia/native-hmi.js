'use strict';

/*
 * Native HMI artwork renderer. Text is rasterized into PNG so Russian glyphs
 * remain readable even though standard RHMI text cells in the pinned community
 * kit sanitize non-ASCII characters. The RHMI buttons remain real focusable
 * components and are used for rotary/controller navigation.
 */

var Canvas;
try { Canvas = require('./kit/canvas'); } catch (ignore) { Canvas = null; }

function createNativeHmi(options) {
    options = options || {};
    var ui = options.ui;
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
        canvas.text('DriveMedia', 46, 60, 25, colors.accent, { font: 'label' });
        canvas.text(String(title || ''), 46, 116, 37, colors.hot, { font: 'label' });
        if (subtitle) canvas.text(String(subtitle), 48, 154, 18, colors.muted, { font: 'label' });

        var y = 188;
        var lineHeight = Math.min(48, Math.max(31, Math.floor((height - y - 32) / Math.max(1, Math.min(6, lines.length || 1)))));
        lines.slice(0, 6).forEach(function (line, index) {
            var active = index === selectedIndex;
            canvas.roundRect(42, y, width - 84, lineHeight - 7, 10, active ? '#234448' : colors.panel);
            canvas.strokeRoundRect(42, y, width - 84, lineHeight - 7, 10, 1, active ? colors.accent : colors.line);
            canvas.text(String(index + 1).padStart(2, '0'), 62, y + lineHeight / 2 + 5, 18, active ? colors.accent : colors.muted, { font: 'label' });
            var value = typeof line === 'string' ? line : line && line.title || '';
            var sub = typeof line === 'object' && line ? line.subtitle : '';
            canvas.text(value, 118, y + lineHeight / 2 + 5, 21, colors.hot, { font: 'label' });
            if (sub) canvas.text(String(sub), width - 310, y + lineHeight / 2 + 5, 15, colors.muted, { font: 'label' });
            y += lineHeight;
        });
        canvas.fillRect(42, height - 23, width - 84, 1, colors.line);
        canvas.text('iDrive Controller  |  Native service client', 46, height - 6, 14, colors.muted, { font: 'label' });
        return ui.image(screen + '_GFX', canvas).then(function () { return true; });
    }

    return {
        available: !!Canvas,
        render: draw
    };
}

module.exports = { createNativeHmi: createNativeHmi };
