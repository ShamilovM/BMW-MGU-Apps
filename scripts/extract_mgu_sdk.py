#!/usr/bin/env python3
"""Extract BMW's private OAP SDK from an app file copied off the owner's own MGU.

Usage:
    python3 scripts/extract_mgu_sdk.py /path/to/stock-or-installed-app.js

The input must be javascript/app.js from an OAP app on the user's own head unit.
The resulting oap-sdk/ directory is local-only and is excluded by .gitignore.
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

TOOLKIT_REPO = "DSOGH/apps"
TOOLKIT_COMMIT = "5e7ea82ed14a84c12ac3d8a0c6af7ffc577b4f50"
ARCHIVE_URL = "https://codeload.github.com/{0}/tar.gz/{1}".format(TOOLKIT_REPO, TOOLKIT_COMMIT)


def extract_kit_tools(archive_bytes, destination):
    os.makedirs(destination)
    with tarfile.open(fileobj=io.BytesIO(archive_bytes), mode="r:gz") as archive:
        for member in archive.getmembers():
            if not member.isfile() or "/kit/tools/extract_sdk.js" not in member.name:
                continue
            relative = "extract_sdk.js"
            target = os.path.abspath(os.path.join(destination, relative))
            if not target.startswith(os.path.abspath(destination) + os.sep):
                raise RuntimeError("Unsafe path in toolkit archive")
            source = archive.extractfile(member)
            if source is None:
                raise RuntimeError("Cannot read extract_sdk.js from pinned toolkit")
            with source, open(target, "wb") as output:
                shutil.copyfileobj(source, output)
            return target
    raise RuntimeError("Pinned toolkit archive does not contain kit/tools/extract_sdk.js")


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 scripts/extract_mgu_sdk.py /path/to/app.js")
    source_app_js = os.path.abspath(sys.argv[1])
    if not os.path.isfile(source_app_js):
        raise SystemExit("Input app.js not found: " + source_app_js)

    root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    target = os.path.join(root, "oap-sdk")
    if os.path.exists(target):
        raise SystemExit("oap-sdk already exists. Move it aside first; this script will not overwrite it.")

    request = urllib.request.Request(ARCHIVE_URL, headers={"User-Agent": "BMW-MGU-Apps-SDK-Extractor"})
    with urllib.request.urlopen(request, timeout=90) as response:
        archive_bytes = response.read()

    work = tempfile.mkdtemp(prefix="mgu-sdk-extract-")
    try:
        tool_dir = os.path.join(work, "tool")
        extractor = extract_kit_tools(archive_bytes, tool_dir)
        subprocess.check_call(["node", extractor, source_app_js, target])
        if not (os.path.isfile(os.path.join(target, "index.js")) and
                os.path.isfile(os.path.join(target, "package.json"))):
            raise RuntimeError("SDK extraction finished without the expected index.js/package.json")
        print("Private BMW OAP SDK extracted locally to " + target)
        print("Do not commit, publish, or distribute this directory.")
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
