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


def enable_commonjs_helpers(build_tool):
    """Patch the pinned App Kit builder to package explicit CommonJS helper files."""
    with open(build_tool, "r", encoding="utf-8") as handle:
        source = handle.read()
    old = "if f.endswith('.js'):"
    new = "if f.endswith(('.js', '.cjs')) and not f.endswith('.test.cjs'):"
    if source.count(old) != 1:
        raise RuntimeError("Pinned App Kit source-copy rule changed; refusing an unreviewed patch")
    with open(build_tool, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(source.replace(old, new, 1))



def patch_cyrillic_runtime(toolkit_dir, repository_root):
    """Install compact bitmap glyphs and patch App Kit's text fallback."""
    asset = os.path.join(repository_root, "apps", SOURCE_APP_DIR, "assets", "cyrillic-bitmap.json")
    with open(asset, "r", encoding="utf-8") as handle:
        glyphs = json.load(handle)
    required = {str(ord(ch)) for ch in "АаЯяЁё·—"}
    if not required.issubset(glyphs):
        raise RuntimeError("Cyrillic bitmap asset is missing required Russian glyphs")
    for code, glyph in glyphs.items():
        if not isinstance(glyph, dict) or len(glyph.get("rows", [])) != 20 or not isinstance(glyph.get("advance"), (int, float)):
            raise RuntimeError("Invalid Cyrillic bitmap glyph: " + code)

    runtime_dir = os.path.join(toolkit_dir, "runtime")
    shutil.copy2(asset, os.path.join(runtime_dir, "cyrillic-bitmap.json"))
    canvas_path = os.path.join(runtime_dir, "canvas.js")
    with open(canvas_path, "r", encoding="utf-8") as handle:
        source = handle.read()

    old_import = "const fonts = require('./fonts');"
    new_import = old_import + "\nconst CYRILLIC = require('./cyrillic-bitmap.json');"
    if source.count(old_import) != 1:
        raise RuntimeError("Pinned App Kit canvas imports changed; refusing an unreviewed Cyrillic patch")
    source = source.replace(old_import, new_import, 1)

    old_rad = "const RAD = Math.PI / 180;"
    new_rad = """const RAD = Math.PI / 180;

function textAdvance(font, character, size) {
    const code = character.codePointAt(0);
    const glyph = font.glyphs[code];
    if (glyph) return glyph[6] * (size / font.size);
    const bitmap = CYRILLIC[code];
    if (bitmap) return bitmap.advance * (size / 16);
    const fallback = font.glyphs[63];
    return fallback ? fallback[6] * (size / font.size) : 0;
}"""
    if source.count(old_rad) != 1:
        raise RuntimeError("Pinned App Kit canvas constants changed; refusing an unreviewed Cyrillic patch")
    source = source.replace(old_rad, new_rad, 1)

    old_text = """        const scale = size / f.size;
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
        return w;"""
    new_text = """        const scale = size / f.size;
        const bitmapScale = size / 16;
        const s = String(str);
        const spacing = opts.spacing || 0;
        let width = 0;
        for (const ch of s) width += textAdvance(f, ch, size);
        const w = width + spacing * Math.max(0, s.length - 1);
        let pen = opts.align === 'center' ? x - w / 2 : opts.align === 'right' ? x - w : x;
        for (const ch of s) {
            const code = ch.codePointAt(0);
            const g = f.glyphs[code];
            if (g) {
                const [gx, gy, gw, gh, ox, oy, adv] = g;
                if (gw && gh) this._blit(f, gx, gy, gw, gh, pen + ox * scale, y + oy * scale, scale, c);
                pen += adv * scale + spacing;
                continue;
            }
            const bitmap = CYRILLIC[code];
            if (bitmap) {
                for (let row = 0; row < 20; row++) {
                    const mask = bitmap.rows[row];
                    let column = 0;
                    while (column < 20) {
                        while (column < 20 && !(mask & (1 << (19 - column)))) column++;
                        const start = column;
                        while (column < 20 && (mask & (1 << (19 - column)))) column++;
                        if (column > start) {
                            this.fillRect(pen + start * bitmapScale, y + (row - 15) * bitmapScale, (column - start) * bitmapScale, bitmapScale, c);
                        }
                    }
                }
                pen += bitmap.advance * bitmapScale + spacing;
                continue;
            }
            const fallback = f.glyphs[63];
            if (fallback) {
                const [gx, gy, gw, gh, ox, oy, adv] = fallback;
                if (gw && gh) this._blit(f, gx, gy, gw, gh, pen + ox * scale, y + oy * scale, scale, c);
                pen += adv * scale + spacing;
            }
        }
        return w;"""
    if source.count(old_text) != 1:
        raise RuntimeError("Pinned App Kit canvas text renderer changed; refusing an unreviewed Cyrillic patch")
    source = source.replace(old_text, new_text, 1)

    old_width = """        const f = fonts.get((opts && opts.font) || 'label', size);
        return f ? fonts.measure(f, String(str)) * (size / f.size) + ((opts && opts.spacing) || 0) * Math.max(0, String(str).length - 1) : 0;"""
    new_width = """        const f = fonts.get((opts && opts.font) || 'label', size);
        if (!f) return 0;
        const s = String(str);
        const spacing = (opts && opts.spacing) || 0;
        let width = 0;
        for (const ch of s) width += textAdvance(f, ch, size);
        return width + spacing * Math.max(0, s.length - 1);"""
    if source.count(old_width) != 1:
        raise RuntimeError("Pinned App Kit canvas text-width function changed; refusing an unreviewed Cyrillic patch")
    source = source.replace(old_width, new_width, 1)
    with open(canvas_path, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(source)

    record_path = os.path.join(runtime_dir, "record.js")
    with open(record_path, "r", encoding="utf-8") as handle:
        record_source = handle.read()
    old_record_import = "const fonts = require('./fonts');"
    new_record_import = old_record_import + "\nconst CYRILLIC = require('./cyrillic-bitmap.json');"
    if record_source.count(old_record_import) != 1:
        raise RuntimeError("Pinned App Kit recorder imports changed; refusing an unreviewed Cyrillic patch")
    record_source = record_source.replace(old_record_import, new_record_import, 1)
    record_helper = """
function textAdvance(font, character, size) {
    const code = character.codePointAt(0);
    const glyph = font.glyphs[code];
    if (glyph) return glyph[6] * (size / font.size);
    const bitmap = CYRILLIC[code];
    if (bitmap) return bitmap.advance * (size / 16);
    const fallback = font.glyphs[63];
    return fallback ? fallback[6] * (size / font.size) : 0;
}
"""
    record_source = record_source.replace(new_record_import, new_record_import + record_helper, 1)

    old_record_text = """    text(str, x, y, size, c, opts) {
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
    }"""
    new_record_text = """    text(str, x, y, size, c, opts) {
        opts = opts || {};
        const family = opts.font || 'label';
        const f = fonts.get(family, size * this.textScale);
        if (!f) return 0;
        c = rgba(c);
        const s = String(str), sc = size / f.size, bitmapScale = size / 16, sp = opts.spacing || 0;
        let width = 0;
        for (const ch of s) width += textAdvance(f, ch, size);
        const w = width + sp * Math.max(0, s.length - 1);
        let pen = opts.align === 'center' ? x - w / 2 : opts.align === 'right' ? x - w : x;
        let batch = [];
        const flushGlyphs = () => {
            if (!batch.length) return;
            const head = this.n;
            this._grow(4 + batch.length * 8);
            const fl = this.f, u = this.u;
            let i = head + 4;
            for (const glyph of batch) {
                fl[i++] = glyph[0]; fl[i++] = glyph[1]; fl[i++] = glyph[2]; fl[i++] = glyph[3];
                fl[i++] = glyph[4]; fl[i++] = glyph[5]; fl[i++] = glyph[6]; fl[i++] = glyph[7];
            }
            const aid = atlasId(f, family); this.atlases.add(aid);
            u[head] = OP.GLYPHS; u[head + 1] = aid; u[head + 2] = pack(c); u[head + 3] = batch.length;
            this.n = i;
            batch = [];
        };
        for (const ch of s) {
            const code = ch.codePointAt(0);
            let glyph = f.glyphs[code];
            if (!glyph && CYRILLIC[code]) {
                flushGlyphs();
                const bitmap = CYRILLIC[code];
                for (let row = 0; row < 20; row++) {
                    const mask = bitmap.rows[row];
                    let column = 0;
                    while (column < 20) {
                        while (column < 20 && !(mask & (1 << (19 - column)))) column++;
                        const start = column;
                        while (column < 20 && (mask & (1 << (19 - column)))) column++;
                        if (column > start) {
                            this.fillRect(pen + start * bitmapScale, y + (row - 15) * bitmapScale, (column - start) * bitmapScale, bitmapScale, c);
                        }
                    }
                }
                pen += bitmap.advance * bitmapScale + sp;
                continue;
            }
            if (!glyph) glyph = f.glyphs[63];
            if (glyph) {
                const gw = glyph[2], gh = glyph[3];
                if (gw && gh) batch.push([
                    pen + glyph[4] * sc, y + glyph[5] * sc, gw * sc, gh * sc,
                    glyph[0], glyph[1], glyph[0] + gw, glyph[1] + gh
                ]);
                pen += glyph[6] * sc + sp;
            }
        }
        flushGlyphs();
        return w;
    }
    textWidth(str, size, opts) {
        const f = fonts.get((opts && opts.font) || 'label', size * this.textScale);
        if (!f) return 0;
        const s = String(str), spacing = (opts && opts.spacing) || 0;
        let width = 0;
        for (const ch of s) width += textAdvance(f, ch, size);
        return width + spacing * Math.max(0, s.length - 1);
    }"""
    if record_source.count(old_record_text) != 1:
        raise RuntimeError("Pinned App Kit recorder text methods changed; refusing an unreviewed Cyrillic patch")
    record_source = record_source.replace(old_record_text, new_record_text, 1)
    with open(record_path, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(record_source)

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
        build_tool = os.path.join(toolkit, "tools", "build.py")
        if not os.path.isfile(build_tool):
            raise RuntimeError("Pinned toolkit archive does not contain kit/tools/build.py")
        enable_commonjs_helpers(build_tool)
        patch_cyrillic_runtime(toolkit, root)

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
