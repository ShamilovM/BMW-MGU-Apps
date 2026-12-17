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
    def test_build_script_has_no_runtime_font_install_or_external_font_fetch(self):
        with open(SCRIPT, "r", encoding="utf-8") as handle:
            source = handle.read()
        self.assertNotIn("enable_cyrillic_canvas_fonts", source)
        self.assertNotIn("pip install", source)
        self.assertNotIn("from PIL", source)
        self.assertNotIn("downloads.sourceforge.net", source)



