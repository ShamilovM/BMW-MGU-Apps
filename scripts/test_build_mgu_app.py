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

    def test_installs_cyrillic_fallback_and_patches_pinned_runtime(self):
        with tempfile.TemporaryDirectory() as directory:
            runtime = os.path.join(directory, "runtime")
            font_dir = os.path.join(runtime, "fonts")
            os.makedirs(font_dir)
            for family in ("label", "bold"):
                with open(os.path.join(font_dir, family + ".json"), "w", encoding="utf-8") as handle:
                    json.dump({"sizes": [{"size": 18, "glyphs": {"63": [0, 0, 0, 0, 0, 0, 8]}}]}, handle)
            fonts_source = """    if (!best.alpha) best.alpha = zlib.inflateSync(Buffer.from(best._alpha, 'base64'));
    return best;
}
function measure(f, s) {
    let w = 0;
    for (const ch of s) { const g = f.glyphs[ch.codePointAt(0)] || f.glyphs[63]; if (g) w += g[6]; }
    return w;
}"""
            with open(os.path.join(runtime, "fonts.js"), "w", encoding="utf-8") as handle:
                handle.write(fonts_source)
            canvas_source = """        for (const ch of s) {
            const g = f.glyphs[ch.codePointAt(0)] || f.glyphs[63];
            if (!g) continue;
            const [gx, gy, gw, gh, ox, oy, adv] = g;
            if (gw && gh) this._blit(f, gx, gy, gw, gh, pen + ox * scale, y + oy * scale, scale, c);
            pen += adv * scale + (opts.spacing || 0);
        }"""
            with open(os.path.join(runtime, "canvas.js"), "w", encoding="utf-8") as handle:
                handle.write(canvas_source)

            BUILDER.patch_cyrillic_runtime(directory, os.path.dirname(os.path.dirname(SCRIPT)))

            with open(os.path.join(font_dir, "cyrillic.json"), "r", encoding="utf-8") as handle:
                family = json.load(handle)
            glyphs = family["sizes"][0]["glyphs"]
            for character in "АаЯяЁё":
                self.assertIn(str(ord(character)), glyphs)
            with open(os.path.join(runtime, "fonts.js"), "r", encoding="utf-8") as handle:
                patched_fonts = handle.read()
            with open(os.path.join(runtime, "canvas.js"), "r", encoding="utf-8") as handle:
                patched_canvas = handle.read()
            self.assertIn("fallbackFamily", patched_fonts)
            self.assertIn("f.fallback", patched_fonts)
            self.assertIn("glyphFont", patched_canvas)

    def test_build_script_has_no_runtime_font_install_or_external_font_fetch(self):
        with open(SCRIPT, "r", encoding="utf-8") as handle:
            source = handle.read()
        self.assertNotIn("enable_cyrillic_canvas_fonts", source)
        self.assertNotIn("pip install", source)
        self.assertNotIn("from PIL", source)
        self.assertNotIn("downloads.sourceforge.net", source)



