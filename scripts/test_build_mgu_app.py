import importlib.util
import json
import os
import tarfile
import tempfile
import unittest

SCRIPT = os.path.join(os.path.dirname(__file__), "build_mgu_app.py")
SPEC = importlib.util.spec_from_file_location("build_mgu_app", SCRIPT)
BUILDER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BUILDER)


class StorePackageTests(unittest.TestCase):
    def make_source(self, path, include_sdk=True):
        with tarfile.open(path, "w:gz") as archive:
            package = json.dumps({"name": "shamilov_drivemind", "version": "0.4.0"}).encode("utf-8")
            info = tarfile.TarInfo("package/package.json")
            info.size = len(package)
            archive.addfile(info, __import__("io").BytesIO(package))
            if include_sdk:
                payload = b"private sdk placeholder"
                info = tarfile.TarInfo("package/node_modules/oap-sdk/index.js")
                info.size = len(payload)
                archive.addfile(info, __import__("io").BytesIO(payload))
            app = b"module.exports = {};"
            info = tarfile.TarInfo("package/javascript/app.js")
            info.size = len(app)
            archive.addfile(info, __import__("io").BytesIO(app))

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
