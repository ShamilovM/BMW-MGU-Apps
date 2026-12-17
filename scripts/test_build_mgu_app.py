import importlib.util
import io
import json
import os
import sys
import tarfile
import tempfile
import types
import unittest
from unittest import mock

SCRIPT = os.path.join(os.path.dirname(__file__), "build_mgu_app.py")
SPEC = importlib.util.spec_from_file_location("build_mgu_app", SCRIPT)
BUILDER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BUILDER)


class StoreBuildDependencyTests(unittest.TestCase):
    def test_patches_pinned_app_kit_to_package_commonjs_helpers(self):
        with tempfile.TemporaryDirectory() as directory:
            build_tool = os.path.join(directory, "build.py")
            with open(build_tool, "w", encoding="utf-8") as handle:
                handle.write("if f.endswith('.js'):\\n    copy(f)\\n")
            BUILDER.enable_commonjs_helpers(build_tool)
            with open(build_tool, "r", encoding="utf-8") as handle:
                patched = handle.read()
            self.assertIn("if f.endswith(('.js', '.cjs')) and not f.endswith('.test.cjs'):", patched)

    def test_refuses_unrecognized_pinned_builder_copy_rule(self):
        with tempfile.TemporaryDirectory() as directory:
            build_tool = os.path.join(directory, "build.py")
            with open(build_tool, "w", encoding="utf-8") as handle:
                handle.write("copy_all_sources()\\n")
            with self.assertRaises(RuntimeError):
                BUILDER.enable_commonjs_helpers(build_tool)

    def test_patches_builder_using_valid_newline_translation(self):
        with tempfile.TemporaryDirectory() as directory:
            build_tool = os.path.join(directory, "build.py")
            with open(build_tool, "w", encoding="utf-8", newline="") as handle:
                handle.write("if f.endswith('.js'):\\n    copy(f)\\n")
            BUILDER.enable_commonjs_helpers(build_tool)
            with open(build_tool, "r", encoding="utf-8") as handle:
                patched = handle.read()
            self.assertIn("if f.endswith(('.js', '.cjs')) and not f.endswith('.test.cjs'):", patched)
            self.assertNotIn("\\r", patched)

    def test_installs_cyrillic_bitmap_and_patches_pinned_canvas(self):
        with tempfile.TemporaryDirectory() as directory:
            runtime = os.path.join(directory, "runtime")
            os.makedirs(runtime)
            canvas_source = """const fonts = require('./fonts');
const RAD = Math.PI / 180;
class Canvas {
    text(str, x, y, size, c, opts) {
        opts = opts || {};
        const f = fonts.get(opts.font || 'label', size);
        if (!f) return 0;
        c = rgba(c);
        const scale = size / f.size;
        const s = String(str);
        const w = fonts.measure(f, s) * scale + (opts.spacing || 0) * Math.max(0, s.length - 1);
        let pen = opts.align === 'center' ? x - w / 2 : opts.align === 'right' ? x - w : x;
        for (const ch of s) {
            const g = f.glyphs[ch.codePointAt(0)] || f.glyphs[63];
            if (!g) continue;
            const [gx, gy, gw, gh, ox, oy, adv] = g;
            if (gw && gh) this._blit(f, gx, gy, gw, gh, pen + ox * scale, y + oy * scale, scale, c);
            pen += adv * scale + (opts.spacing || 0);
        }
        return w;
    }
    textWidth(str, size, opts) {
        const f = fonts.get((opts && opts.font) || 'label', size);
        return f ? fonts.measure(f, String(str)) * (size / f.size) + ((opts && opts.spacing) || 0) * Math.max(0, String(str).length - 1) : 0;
    }
}"""
            with open(os.path.join(runtime, "canvas.js"), "w", encoding="utf-8") as handle:
                handle.write(canvas_source)
            record_source = """const fonts = require('./fonts');
class Recorder {
    text(str, x, y, size, c, opts) {
        opts = opts || {};
        const family = opts.font || 'label';
        const f = fonts.get(family, size * this.textScale);
        if (!f) return 0;
        const s = String(str), sc = size / f.size, sp = opts.spacing || 0;
        const w = fonts.measure(f, s) * sc + sp * Math.max(0, s.length - 1);
        let pen = opts.align === 'center' ? x - w / 2 : opts.align === 'right' ? x - w : x;
        let cnt = 0;
        const head = this.n;
        this._grow(4 + s.length * 8);
        const fl = this.f, u = this.u;
        let i = head + 4;
        for (const ch of s) {
            const g = f.glyphs[ch.codePointAt(0)] || f.glyphs[63];
            if (!g) continue;
            const gx = g[0], gy = g[1], gw = g[2], gh = g[3];
            if (gw && gh) {
                fl[i++] = pen + g[4] * sc; fl[i++] = y + g[5] * sc; fl[i++] = gw * sc; fl[i++] = gh * sc;
                fl[i++] = gx; fl[i++] = gy; fl[i++] = gx + gw; fl[i++] = gy + gh;
                cnt++;
            }
            pen += g[6] * sc + sp;
        }
        if (cnt) {
            const aid = atlasId(f, family); this.atlases.add(aid);
            u[head] = OP.GLYPHS; u[head + 1] = aid; u[head + 2] = pack(c); u[head + 3] = cnt;
            this.n = i;
        }
        return w;
    }
    textWidth(str, size, opts) {
        const f = fonts.get((opts && opts.font) || 'label', size * this.textScale);
        const s = String(str);
        return f ? fonts.measure(f, s) * (size / f.size) + ((opts && opts.spacing) || 0) * Math.max(0, s.length - 1) : 0;
    }
}"""
            with open(os.path.join(runtime, "record.js"), "w", encoding="utf-8") as handle:
                handle.write(record_source)

            BUILDER.patch_cyrillic_runtime(directory, os.path.dirname(os.path.dirname(SCRIPT)))

            with open(os.path.join(runtime, "cyrillic-bitmap.json"), "r", encoding="utf-8") as handle:
                glyphs = json.load(handle)
            for character in "АаЯяЁё·—":
                self.assertIn(str(ord(character)), glyphs)
                self.assertEqual(len(glyphs[str(ord(character))]["rows"]), 20)
            with open(os.path.join(runtime, "canvas.js"), "r", encoding="utf-8") as handle:
                patched_canvas = handle.read()
            self.assertIn("const CYRILLIC = require('./cyrillic-bitmap.json')", patched_canvas)
            self.assertIn("function textAdvance", patched_canvas)
            self.assertIn("bitmap.rows[row]", patched_canvas)
            self.assertIn("column < 20", patched_canvas)
            with open(os.path.join(runtime, "record.js"), "r", encoding="utf-8") as handle:
                patched_record = handle.read()
            self.assertIn("const CYRILLIC = require('./cyrillic-bitmap.json')", patched_record)
            self.assertIn("function textAdvance", patched_record)
            self.assertIn("this.fillRect(pen + start * bitmapScale", patched_record)
            self.assertIn("const start = column", patched_record)
            self.assertIn("bitmapScale = size / 16", patched_record)
            self.assertIn("row < 20", patched_record)
            self.assertIn("c = rgba(c)", patched_record)

    def test_build_script_has_no_runtime_font_install_or_external_font_fetch(self):
        with open(SCRIPT, "r", encoding="utf-8") as handle:
            source = handle.read()
        self.assertNotIn("enable_cyrillic_canvas_fonts", source)
        self.assertNotIn("pip install", source)
        self.assertNotIn("from PIL", source)
        self.assertNotIn("downloads.sourceforge.net", source)



