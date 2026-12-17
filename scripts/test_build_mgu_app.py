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

    def test_build_script_has_no_runtime_font_install_or_external_font_fetch(self):
        with open(SCRIPT, "r", encoding="utf-8") as handle:
            source = handle.read()
        self.assertNotIn("enable_cyrillic_canvas_fonts", source)
        self.assertNotIn("pip install", source)
        self.assertNotIn("from PIL", source)
        self.assertNotIn("downloads.sourceforge.net", source)



