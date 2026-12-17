#!/usr/bin/env python3
"""Build a standalone BMW MGU package with a pinned community MGU App Kit.

BMW's OAP SDK is proprietary. It must be extracted from the owner's own
head unit and remains local-only; it is never downloaded or committed here.
"""
from __future__ import print_function

import io
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request

DEFAULT_APP_ID = "drivemind"
SUPPORTED_APP_IDS = {"drivemind"}
TOOLKIT_REPO = "DSOGH/apps"
TOOLKIT_COMMIT = "5e7ea82ed14a84c12ac3d8a0c6af7ffc577b4f50"
ARCHIVE_URL = "https://codeload.github.com/{0}/tar.gz/{1}".format(TOOLKIT_REPO, TOOLKIT_COMMIT)


def copy_tree_from_archive(archive_bytes, destination):
    os.makedirs(destination)
    with tarfile.open(fileobj=io.BytesIO(archive_bytes), mode="r:gz") as archive:
        members = archive.getmembers()
        kit_members = [m for m in members if "/kit/" in m.name and m.isfile()]
        for member in kit_members:
            relative = member.name.split("/kit/", 1)[1]
            if not relative or relative.startswith("/") or ".." in relative.split("/"):
                raise RuntimeError("Unsafe path in pinned toolkit archive: " + member.name)
            target = os.path.abspath(os.path.join(destination, relative))
            if not target.startswith(os.path.abspath(destination) + os.sep):
                raise RuntimeError("Toolkit archive path escaped destination")
            os.makedirs(os.path.dirname(target), exist_ok=True)
            source = archive.extractfile(member)
            if source is None:
                raise RuntimeError("Cannot read toolkit file: " + member.name)
            with source, open(target, "wb") as output:
                shutil.copyfileobj(source, output)


def main():
    app_id = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_APP_ID
    if app_id not in SUPPORTED_APP_IDS:
        raise SystemExit("Unsupported app id: " + app_id + ". Supported apps: " + ", ".join(sorted(SUPPORTED_APP_IDS)))

    root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    sdk = os.path.join(root, "oap-sdk")
    if not os.path.isfile(os.path.join(sdk, "index.js")) or not os.path.isfile(os.path.join(sdk, "package.json")):
        raise SystemExit(
            "Missing local oap-sdk. Extract it from your own BMW MGU head unit first. "
            "Do not download or commit BMW's SDK."
        )

    print("Downloading pinned MGU App Kit commit " + TOOLKIT_COMMIT)
    request = urllib.request.Request(ARCHIVE_URL, headers={"User-Agent": "BMW-MGU-Apps-Builder"})
    with urllib.request.urlopen(request, timeout=90) as response:
        archive_bytes = response.read()

    work = tempfile.mkdtemp(prefix="drivemind-build-")
    try:
        toolkit = os.path.join(work, "kit")
        copy_tree_from_archive(archive_bytes, toolkit)
        build_tool = os.path.join(toolkit, "tools", "build.py")
        if not os.path.isfile(build_tool):
            raise RuntimeError("Pinned toolkit archive does not contain kit/tools/build.py")

        temp_root = os.path.join(work, "project")
        os.makedirs(os.path.join(temp_root, "apps"))
        shutil.copytree(os.path.join(root, "apps", app_id), os.path.join(temp_root, "apps", app_id))
        shutil.copytree(sdk, os.path.join(temp_root, "oap-sdk"))
        shutil.copytree(toolkit, os.path.join(temp_root, "kit"))

        subprocess.check_call(
            [sys.executable, os.path.join(temp_root, "kit", "tools", "build.py"), app_id],
            cwd=temp_root
        )

        source_dist = os.path.join(temp_root, "dist")
        target_dist = os.path.join(root, "dist")
        os.makedirs(target_dist, exist_ok=True)
        generated = [
            filename for filename in os.listdir(source_dist)
            if filename.startswith(app_id + "@") and filename.endswith(".mgu")
        ]
        if len(generated) != 1:
            raise RuntimeError(
                "Expected exactly one installable .mgu package for " + app_id + ", found: " + repr(generated)
            )
        artifact = os.path.join(target_dist, generated[0])
        shutil.copy2(os.path.join(source_dist, generated[0]), artifact)

        # Keep the generated app source tree and the matching pinned preview
        # runner so the owner can inspect screens before installing on the car.
        preview_project = os.path.join(target_dist, app_id + "-preview")
        shutil.rmtree(preview_project, ignore_errors=True)
        shutil.copytree(os.path.join(source_dist, app_id), preview_project)
        preview_runner = os.path.join(target_dist, "mgu-preview.js")
        shutil.copy2(os.path.join(temp_root, "kit", "tools", "preview.js"), preview_runner)

        print(app_id + " package created: " + artifact)
        print("Preview project: " + preview_project)
        print("Preview command: node dist/mgu-preview.js dist/" + app_id + "-preview dist/preview-output render")
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
