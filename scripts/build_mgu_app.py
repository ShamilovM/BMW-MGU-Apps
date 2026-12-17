#!/usr/bin/env python3
"""Build DriveMind for BMW MGU and MGU Store's Repo tree source.

The Store supplies a donor-derived local oap-sdk in ./oap-sdk. The SDK is
used only to generate the OAP package and is stripped from the published
artifact; the head unit's deploy tool links the app against its own donor.
"""
from __future__ import print_function

import io
import json
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request

DEFAULT_APP_ID = "shamilov_drivemind"
SUPPORTED_APP_IDS = {"shamilov_drivemind"}
SOURCE_APP_DIR = "drivemind"
TOOLKIT_REPO = "DSOGH/apps"
TOOLKIT_COMMIT = "5e7ea82ed14a84c12ac3d8a0c6af7ffc577b4f50"
ARCHIVE_URL = "https://codeload.github.com/{0}/tar.gz/{1}".format(TOOLKIT_REPO, TOOLKIT_COMMIT)


def copy_tree_from_archive(archive_bytes, destination):
    os.makedirs(destination)
    with tarfile.open(fileobj=io.BytesIO(archive_bytes), mode="r:gz") as archive:
        members = [m for m in archive.getmembers() if "/kit/" in m.name and m.isfile()]
        for member in members:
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


def make_store_package(source_tgz, destination, needs_internet):
    """Remove BMW's proprietary SDK from the OAP package and set Store metadata."""
    removed_sdk_files = 0
    with tarfile.open(source_tgz, "r:gz") as source, tarfile.open(destination, "w:gz") as output:
        for member in source.getmembers():
            parts = member.name.replace("\\", "/").split("/")
            if len(parts) >= 3 and parts[0] == "package" and parts[1] == "node_modules" and parts[2] == "oap-sdk":
                removed_sdk_files += 1
                continue
            if member.name == "package/package.json":
                stream = source.extractfile(member)
                package = json.load(stream)
                if needs_internet:
                    package["mguInternet"] = True
                payload = (json.dumps(package, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
                info = tarfile.TarInfo(member.name)
                info.size = len(payload)
                info.mode = member.mode
                info.mtime = member.mtime
                output.addfile(info, io.BytesIO(payload))
                continue
            if member.isfile():
                stream = source.extractfile(member)
                if stream is None:
                    raise RuntimeError("Cannot read package member: " + member.name)
                output.addfile(member, stream)
            else:
                output.addfile(member)
    if removed_sdk_files == 0:
        raise RuntimeError("Expected the generated BMW SDK folder in the build archive; refusing to publish an unverified package")
    with tarfile.open(destination, "r:gz") as check:
        names = [m.name.replace("\\", "/") for m in check.getmembers()]
        if any("/node_modules/oap-sdk/" in ("/" + name) for name in names):
            raise RuntimeError("BMW SDK files remain in the Store package")
        package_member = check.extractfile("package/package.json")
        package = json.load(package_member)
        if package.get("mguInternet") is not needs_internet:
            raise RuntimeError("mguInternet metadata was not written correctly")
    return removed_sdk_files


def enable_cyrillic_canvas_fonts(toolkit):
    """Enable Cyrillic glyphs when the build host has Pillow and a usable font.

    MGU Store's minimal Python environment does not promise Pillow or system
    fonts. Missing optional font tooling must not prevent the OAP app itself
    from building; the App Kit's stock atlas remains as a safe fallback.
    """
    baker = os.path.join(toolkit, "tools", "bake_fonts.py")
    if not os.path.isfile(baker):
        raise RuntimeError("Pinned App Kit font baker is missing")

    # Probe the exact interpreter used for the build before invoking the baker.
    probe = (
        "import os; from PIL import Image, ImageDraw, ImageFont; "
        "candidates=['/usr/share/fonts/truetype/ubuntu/Ubuntu[wdth,wght].ttf', "
        "'/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']; "
        "assert any(os.path.isfile(p) for p in candidates)"
    )
    available = subprocess.call([sys.executable, "-c", probe]) == 0
    if not available:
        print("WARNING: Pillow or a supported system font is unavailable; "
              "keeping the stock App Kit font atlas so the Store build can continue.")
        return False

    with open(baker, "r", encoding="utf-8") as handle:
        source = handle.read()
    old_charset = "TEXT = ''.join(chr(c) for c in range(32, 127)) + '°μ│·–—…×±²³€↑↓→←✓✕'"
    new_charset = ("TEXT = ''.join(chr(c) for c in range(32, 127))"
                   " + ''.join(chr(c) for c in range(0x0400, 0x0500))"
                   " + '°μ│·–—…×±²³€↑↓→←✓✕'")
    if new_charset not in source:
        if old_charset not in source:
            raise RuntimeError("Pinned App Kit font baker changed; cannot safely extend its character set")
        source = source.replace(old_charset, new_charset, 1)

    # Prefer the original Ubuntu variable font; use DejaVu Sans on minimal
    # Linux images where the Ubuntu font package is not installed.
    source = source.replace(
        "FONTDIR = '/usr/share/fonts/truetype/ubuntu'",
        "FONTDIR = '/usr/share/fonts/truetype/ubuntu' if os.path.isfile('/usr/share/fonts/truetype/ubuntu/Ubuntu[wdth,wght].ttf') else '/usr/share/fonts/truetype/dejavu'",
        1
    )
    source = source.replace(
        "'Ubuntu[wdth,wght].ttf'",
        "'Ubuntu[wdth,wght].ttf' if os.path.isfile('/usr/share/fonts/truetype/ubuntu/Ubuntu[wdth,wght].ttf') else 'DejaVuSans.ttf'"
    )
    with open(baker, "w", encoding="utf-8", newline="\\n") as handle:
        handle.write(source)
    subprocess.check_call([sys.executable, baker], cwd=toolkit)
    return True


def main():
    app_id = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_APP_ID
    if app_id not in SUPPORTED_APP_IDS:
        raise SystemExit("Unsupported app id: " + app_id + ". Supported apps: " + ", ".join(sorted(SUPPORTED_APP_IDS)))

    root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    sdk = os.path.join(root, "oap-sdk")
    if not os.path.isfile(os.path.join(sdk, "index.js")) or not os.path.isfile(os.path.join(sdk, "package.json")):
        raise SystemExit(
            "Missing Store-provided oap-sdk. Add sdk: \"oap-sdk\" to mgu-repo.json; "
            "never download or commit BMW's SDK."
        )

    print("Downloading pinned MGU App Kit commit " + TOOLKIT_COMMIT)
    request = urllib.request.Request(ARCHIVE_URL, headers={"User-Agent": "BMW-MGU-Apps-Builder"})
    with urllib.request.urlopen(request, timeout=90) as response:
        archive_bytes = response.read()

    work = tempfile.mkdtemp(prefix="drivemind-build-")
    try:
        toolkit = os.path.join(work, "kit")
        copy_tree_from_archive(archive_bytes, toolkit)
        enable_cyrillic_canvas_fonts(toolkit)
        build_tool = os.path.join(toolkit, "tools", "build.py")
        if not os.path.isfile(build_tool):
            raise RuntimeError("Pinned toolkit archive does not contain kit/tools/build.py")

        temp_root = os.path.join(work, "project")
        temp_app_id = app_id
        app_source = os.path.join(root, "apps", SOURCE_APP_DIR)
        app_target = os.path.join(temp_root, "apps", temp_app_id)
        os.makedirs(os.path.dirname(app_target))
        shutil.copytree(app_source, app_target)
        spec_path = os.path.join(app_target, "app.json")
        with open(spec_path, "r", encoding="utf-8") as handle:
            spec = json.load(handle)
        spec["id"] = app_id
        with open(spec_path, "w", encoding="utf-8", newline="\n") as handle:
            json.dump(spec, handle, ensure_ascii=False, indent=2)
            handle.write("\n")

        shutil.copytree(sdk, os.path.join(temp_root, "oap-sdk"))
        shutil.copytree(toolkit, os.path.join(temp_root, "kit"))
        subprocess.check_call(
            [sys.executable, os.path.join(temp_root, "kit", "tools", "build.py"), temp_app_id],
            cwd=temp_root
        )

        source_dist = os.path.join(temp_root, "dist")
        generated_tgz = os.path.join(source_dist, app_id + "@" + spec["version"] + ".tgz")
        generated_mgu = os.path.join(source_dist, app_id + "@" + spec["version"] + ".mgu")
        if not os.path.isfile(generated_tgz) or not os.path.isfile(generated_mgu):
            raise RuntimeError("Pinned toolkit did not produce both expected .tgz and .mgu artifacts")

        target_dist = os.path.join(root, "dist")
        os.makedirs(target_dist, exist_ok=True)
        store_artifact = os.path.join(target_dist, app_id + "@" + spec["version"] + ".tgz")
        sdk_files_removed = make_store_package(generated_tgz, store_artifact, bool(spec.get("internet")))

        # Keep the conventional .mgu and preview outputs for local engineering.
        local_mgu = os.path.join(target_dist, app_id + "@" + spec["version"] + ".mgu")
        shutil.copy2(generated_mgu, local_mgu)
        preview_project = os.path.join(target_dist, app_id + "-preview")
        shutil.rmtree(preview_project, ignore_errors=True)
        shutil.copytree(os.path.join(source_dist, app_id), preview_project)
        preview_runner = os.path.join(target_dist, "mgu-preview.js")
        shutil.copy2(os.path.join(toolkit, "tools", "preview.js"), preview_runner)

        print("MGU Store package: " + store_artifact)
        print("BMW SDK files excluded from Store package: " + str(sdk_files_removed))
        print("Local .mgu package: " + local_mgu)
        print("Preview project: " + preview_project)
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
