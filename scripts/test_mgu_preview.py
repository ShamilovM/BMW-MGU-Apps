#!/usr/bin/env python3
"""Offline visual smoke test for DriveMind native MGU screens."""
from __future__ import annotations
import json, shutil, subprocess, sys, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
PREVIEW = DIST / "mgu-preview.js"
APP = DIST / "shamilov_drivemind-preview"
FIXTURE = ROOT / "apps/drivemind/test/fixtures/g20-id7-offline.json"
CLICKS = ["render", "BTN_PROFILE", "render", "PROFILE_MORE", "render", "MORE_AUTOMATION", "render", "AUTOMATION_PROFILE", "render", "PROFILE_MORE", "render", "MORE_HISTORY", "render", "HISTORY_PROFILE", "render", "PROFILE_MORE", "render", "MORE_DRIVING_EXPERIENCE", "render", "DRIVING_EXPERIENCE_HOME", "render", "BTN_SCENARIOS", "render", "SCENARIOS_LEARNING", "render", "LEARNING_HOME", "render", "BTN_LEARNING", "render", "BTN_PROFILE", "render", "PROFILE_VEHICLE_DNA", "render", "VEHICLE_DNA_HOME", "render", "BTN_PROFILE", "render", "PROFILE_COMFORT_DNA", "render", "COMFORT_DNA_HOME", "render", "BTN_PROFILE", "render", "PROFILE_VEHICLE_CARE", "render", "VEHICLE_CARE_HOME", "render", "BTN_SETTINGS", "render", "SETTINGS"]
EXPECTED = {"main_gfx", "profile_gfx", "scenarios_gfx", "learning_gfx", "automation_gfx", "history_gfx", "vehicle_dna_gfx", "comfort_dna_gfx", "vehicle_care_gfx", "driving_experience_gfx", "profile_more_gfx", "settings_gfx"}
def main() -> int:
    output_arg = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None
    fixture = json.loads(FIXTURE.read_text(encoding="utf-8"))
    if fixture.get("simulated") is not True or fixture.get("capabilities") != []:
        raise RuntimeError("Offline fixture must be simulated and must not declare vehicle capabilities.")
    if fixture.get("actionAdapter", {}).get("allowExecution") is not False:
        raise RuntimeError("Offline fixture must never allow action execution.")
    if not PREVIEW.is_file() or not APP.is_dir():
        print("Missing preview build. Run scripts/build_mgu_app.py shamilov_drivemind first.", file=sys.stderr); return 2
    if output_arg:
        shutil.rmtree(output_arg, ignore_errors=True)
        output_arg.mkdir(parents=True, exist_ok=True)
        tmp = str(output_arg)
        temporary = None
    else:
        temporary = tempfile.TemporaryDirectory(prefix="drivemind-preview-")
        tmp = temporary.name
    try:
        command = ["node", str(PREVIEW), str(APP), tmp, *CLICKS]
        print("Running:", " ".join(command))
        subprocess.run(command, cwd=ROOT, check=True, timeout=90)
        frames = sorted(Path(tmp).glob("*.png"))
        found = {p.name.rsplit("-", 1)[0] for p in frames}
        missing = EXPECTED - found
        if missing: raise RuntimeError("Preview did not render required screens: " + ", ".join(sorted(missing)))
        for frame in frames:
            data = frame.read_bytes()
            if len(data) < 256 or data[:8] != bytes.fromhex("89504e470d0a1a0a"): raise RuntimeError("Invalid or empty PNG frame: " + frame.name)
        print(f"PASS: {len(frames)} PNG frames captured; all eleven screens rendered.")
        record_runtime = APP / "source" / "javascript" / "kit" / "record.js"
        probe = """const { Recorder, OP } = require(process.argv[1]);
const recorder = new Recorder(300, 100);
const width = recorder.textWidth("ЯяЁё·—", 24);
recorder.text("ЯяЁё·—", 10, 40, 24, "#fff");
const words = recorder.words();
if (!(width > 0) || words[0] !== OP.RECT) {
    throw new Error("Cyrillic text must produce bitmap rectangle commands, not missing-glyph placeholders");
}
console.log("PASS: Russian letters and punctuation are measured and rendered by the recorder.");
"""
        subprocess.run(["node", "-e", probe, str(record_runtime)], cwd=ROOT, check=True, timeout=15)
        print("NOTE: PNG existence validates rendering only; review screenshots for visual quality separately.")
    finally:
        if temporary is not None:
            temporary.cleanup()
    return 0
if __name__ == "__main__": raise SystemExit(main())
