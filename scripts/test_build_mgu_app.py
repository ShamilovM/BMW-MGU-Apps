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


class FakeFont:
    def getmask(self, char):
        return types.SimpleNamespace(getbbox=lambda: (0, 0, 8, 12))


class CyrillicFontTests(unittest.TestCase):
    def make_toolkit(self, root):
        os.makedirs(os.path.join(root, "tools"))
        os.makedirs(os.path.join(root, "fonts"))
        os.makedirs(os.path.join(root, "runtime", "fonts"))
        with open(os.path.join(root, "fonts", "DejaVuSans.ttf"), "wb") as handle:
            handle.write(b"font-placeholder")
        baker = os.path.join(root, "tools", "bake_fonts.py")
        with open(baker, "w", encoding="utf-8") as handle:
            handle.write(
                "TEXT = ''.join(chr(c) for c in range(32, 127)) + '°μ│·–—…×±²³€↑↓→←✓✕'\\n"
                "FONTDIR = '/usr/share/fonts/truetype/ubuntu'\\n"
                "FAMILIES = {'label': ('Ubuntu[wdth,wght].ttf', None, [])}\\n"
            )
        return baker

    def fake_baker(self, args, cwd=None, env=None):
        self.assertIsNotNone(env)
        pythonpath = env.get("PYTHONPATH", "").split(os.pathsep)
        self.assertTrue(pythonpath)
        self.assertTrue(os.path.isdir(pythonpath[0]))
        output = os.path.join(cwd, "runtime", "fonts")
        os.makedirs(output, exist_ok=True)
        glyphs = {str(ord(ch)): [0, 0, 8, 12, 0, 0, 8] for ch in "АЯаяЁё"}
        for family in ("label", "bold", "num", "light", "gear"):
            with open(os.path.join(output, family + ".json"), "w", encoding="utf-8") as handle:
                json.dump({"sizes": [{"glyphs": glyphs}]}, handle)

    def test_builds_and_verifies_cyrillic_atlases(self):
        with tempfile.TemporaryDirectory() as tmp:
            baker = self.make_toolkit(tmp)
            fake_pil = types.ModuleType("PIL")
            fake_pil.Image = object()
            fake_pil.ImageDraw = object()
            fake_pil.ImageFont = types.SimpleNamespace(truetype=lambda *args: FakeFont())
            with mock.patch.dict(sys.modules, {"PIL": fake_pil}), \
                 mock.patch.object(BUILDER.subprocess, "check_call", side_effect=self.fake_baker) as run:
                self.assertIs(BUILDER.enable_cyrillic_canvas_fonts(tmp), True)
            self.assertEqual(run.call_count, 1)
            with open(baker, "r", encoding="utf-8") as handle:
                source = handle.read()
            self.assertIn("range(0x0400, 0x0500)", source)
            self.assertIn("DejaVuSans.ttf", source)

    def test_missing_pillow_fails_instead_of_shipping_latin_only_atlas(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.make_toolkit(tmp)
            with mock.patch.dict(sys.modules, {"PIL": None}), \
                 mock.patch.object(BUILDER.subprocess, "check_call", side_effect=RuntimeError("pip unavailable")) as run:
                with self.assertRaisesRegex(RuntimeError, "pip unavailable"):
                    BUILDER.enable_cyrillic_canvas_fonts(tmp)
            self.assertEqual(run.call_count, 1)


class StorePackageTests(unittest.TestCase):
    def make_source(self, path, include_sdk=True):
        with tarfile.open(path, "w:gz") as archive:
            package = json.dumps({"name": "shamilov_drivemind", "version": "0.4.0"}).encode("utf-8")
            info = tarfile.TarInfo("package/package.json")
            info.size = len(package)
            archive.addfile(info, io.BytesIO(package))
            if include_sdk:
                payload = b"private sdk placeholder"
                info = tarfile.TarInfo("package/node_modules/oap-sdk/index.js")
                info.size = len(payload)
                archive.addfile(info, io.BytesIO(payload))
            app = b"module.exports = {};"
            info = tarfile.TarInfo("package/javascript/app.js")
            info.size = len(app)
            archive.addfile(info, io.BytesIO(app))

    def test_removes_sdk_and_sets_store_internet_metadata(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = os.path.join(tmp, "source.tgz")
            output = os.path.join(tmp, "store.tgz")
            self.make_source(source)
            removed = BUILDER.make_store_package(source, output, True)
            self.assertEqual(removed, 1)
            with tarfile.open(output, "r:gz") as archive:
                names = archive.getnames()
                self.assertNotIn("package/node_modules/oap-sdk/index.js", names)
                package = json.load(archive.extractfile("package/package.json"))
                self.assertIs(package["mguInternet"], True)

    def test_rejects_archive_without_sdk(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = os.path.join(tmp, "source.tgz")
            output = os.path.join(tmp, "store.tgz")
            self.make_source(source, include_sdk=False)
            with self.assertRaisesRegex(RuntimeError, "Expected the generated BMW SDK folder"):
                BUILDER.make_store_package(source, output, True)


if __name__ == "__main__":
    unittest.main()
