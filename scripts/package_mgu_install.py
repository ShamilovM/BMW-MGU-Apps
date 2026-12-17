#!/usr/bin/env python3
"""Create a minimal, reversible install kit for DriveMind.

The kit intentionally excludes the optional GPU renderer and iDrive input gate.
It contains only the pinned App Kit installer, its MainApp patch helper, and
the DriveMind .mgu package. Run deploy-car.sh check before install.
"""
from __future__ import print_function

import hashlib
import io
import os
import shutil
import sys
import tarfile
import tempfile
import urllib.request

TOOLKIT_REPO = "DSOGH/apps"
TOOLKIT_COMMIT = "5e7ea82ed14a84c12ac3d8a0c6af7ffc577b4f50"
ARCHIVE_URL = "https://codeload.github.com/{0}/tar.gz/{1}".format(TOOLKIT_REPO, TOOLKIT_COMMIT)
FILES = {
    "deploy/car/deploy-car.sh": "deploy-car.sh",
    "deploy/mgu-app-install.sh": "mgu-app-install.sh",
    "deploy/mainapp-patch.js": "mainapp-patch.js",
}


def main():
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    dist = os.path.join(root, "dist")
    packages = [f for f in os.listdir(dist) if f.startswith("drivemind@") and f.endswith(".mgu")] if os.path.isdir(dist) else []
    if len(packages) != 1:
        raise SystemExit("Expected exactly one dist/drivemind@<version>.mgu; build DriveMind first.")
    package = os.path.join(dist, packages[0])
    work = tempfile.mkdtemp(prefix="drivemind-install-kit-")
    stage = os.path.join(work, "mgu-install-kit")
    try:
        os.makedirs(os.path.join(stage, "apps"))
        shutil.copy2(package, os.path.join(stage, "apps", "drivemind.mgu"))
        request = urllib.request.Request(ARCHIVE_URL, headers={"User-Agent": "BMW-MGU-Apps-Installer-Packager"})
        with urllib.request.urlopen(request, timeout=90) as response:
            archive_bytes = response.read()
        found = set()
        with tarfile.open(fileobj=io.BytesIO(archive_bytes), mode="r:gz") as archive:
            members = archive.getmembers()
            for source_name, target_name in FILES.items():
                matches = [m for m in members if m.isfile() and m.name.endswith("/" + source_name)]
                if len(matches) != 1:
                    raise RuntimeError("Expected one pinned toolkit file: " + source_name)
                member = matches[0]
                src = archive.extractfile(member)
                if src is None:
                    raise RuntimeError("Cannot read toolkit file: " + source_name)
                with src, open(os.path.join(stage, target_name), "wb") as out:
                    shutil.copyfileobj(src, out)
                found.add(source_name)
        readme = """# DriveMind MGU install kit

1. Run `sh deploy-car.sh check` as root on the MGU. This is a dry run.
2. Review the output. It tests the current MainApp patch and checks that this
   MGU accepts the app manifest. It does not install DriveMind.
3. Only after the check is clean, run `sh deploy-car.sh install`.
4. Check with `sh deploy-car.sh status`.
5. Roll back with `sh deploy-car.sh restore` (interactive confirmation).

This kit does NOT include the optional GPU renderer or controller input gate.
The installer backs up the files it changes locally and on the persistent
partition before installing. Installation enables a persistent MainApp
provisioning hook and restarts the OAP app platform. Keep the backup.

App package: {0}
Pinned App Kit: {1}
""".format(packages[0], TOOLKIT_COMMIT)
        with open(os.path.join(stage, "README-INSTALL.txt"), "w", encoding="utf-8", newline="\n") as f:
            f.write(readme)
        sums = []
        for current, dirs, files in os.walk(stage):
            dirs.sort()
            for name in sorted(files):
                path = os.path.join(current, name)
                rel = os.path.relpath(path, stage).replace(os.sep, "/")
                with open(path, "rb") as f:
                    sums.append(hashlib.sha256(f.read()).hexdigest() + "  " + rel)
        with open(os.path.join(stage, "KIT_SHA256SUMS"), "w", encoding="ascii", newline="\n") as f:
            f.write("\n".join(sums) + "\n")
        target = os.path.join(dist, "mgu-install-kit")
        shutil.rmtree(target, ignore_errors=True)
        shutil.copytree(stage, target)
        print("Install kit created: " + target)
        print("Contains DriveMind .mgu + minimal installer; no renderer/input gate.")
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
