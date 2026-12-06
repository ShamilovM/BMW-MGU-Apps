# BMW MGU / iDrive 7 Runtime Research

**Research date:** 2026-12-06  
**Target:** BMW G20 330i xDrive, model year 2022, USA  
**Verification status:** community documentation reviewed; exact target vehicle/firmware not yet inspected.

## 1. Current working runtime model

Community MGU App Kit documentation describes the iDrive 7 MGU as exposing BMW's OAP app platform:
- App code runs in a Node.js 8-era runtime (community kit packages target Node >=8.7).
- App UI is generated as BMW RHMI screens and widgets from an `app.json` manifest.
- Typical source entry point is `main.js`; the app is built into an OAP package (`.tgz` / Store package).
- The BMW OAP SDK is bundled inside stock apps on the head unit. Community tooling can extract it from the owner's own unit; the SDK is proprietary and must not be committed or redistributed.
- MGU Store can install/update apps from GitHub sources and USB. Its setup documentation describes root SSH access and requires the car to remain parked and on stable power during installation.

These are community-documented implementation details, **not an official BMW developer specification**. Treat them as the current engineering hypothesis until verified against the user's exact MGU software train and hardware.

## 2. Media and cluster video precedent

A public MGU media-client project demonstrates a Jellyfin-based video pipeline on iDrive 7:
- It can send video to the instrument cluster middle, full cluster, HUD, or MGU display.
- Its documented safety gate requires both speed below 1 km/h and selector position P; unknown/stale vehicle state is treated as not parked.
- The video image is removed when the vehicle moves; audio may continue through the vehicle's media system.
- Its implementation relies on separate renderer/tool dependencies and a server-side media source/transcoding workflow.

This establishes that cluster video has been demonstrated by the community on some MGU configurations. Its documented pipeline uses an HLS feed (H.264 Baseline + AAC), a TS demuxer, a WebAssembly H.264 decoder, a cluster-render video layer and BMW's media audio route. The client also supports video on the MGU display via a separate GPU renderer. It depends on other MGU Store tools/services and, for the example app, a Jellyfin server that transcodes the source media. The codebase is MIT-licensed overall, but individual components have separate notices: the cluster-render client is MPL-2.0 and the tinyh264 WASM decoder is Apache-2.0; its optional AirPlay receiver is GPL-3.0-or-later. Any code reuse must preserve component-specific licenses and notices, and the GPL AirPlay component is not part of the current DriveMedia baseline.

This establishes that cluster video has been demonstrated by the community on some MGU configurations. It does **not** establish that the user's G20 firmware, display layout, cluster configuration, provider services, or all output targets are compatible.


## 3. Additional media/browser projects reviewed on 2026-12-06

### RideTube — YouTube
The public RideTube README describes a YouTube client for MGU ID7 with device-code sign-in, subscriptions/history/playlists, chapter controls and quality selection. It reports a tested car as a BMW X5 G05 with firmware P18_23w44.2. Its video pipeline depends on a separate root service, Node.js 22, yt-dlp and a decoder tool. It replaces the picture with a podcast-style view while driving by default; its documentation warns that any motion-enabled picture is for passengers only.

Engineering use: evidence that a YouTube-focused MGU client is possible on at least one ID7 configuration and that device-code authentication/localization are practical patterns. Its code is GPL-3.0-or-later and has a substantial service/toolchain. Do not copy its implementation into this repository without a deliberate license decision and full dependency/security review. Do not use stream extraction, DRM circumvention or undocumented player workarounds.

### MGU Browser — Chromium
The public MGU Browser project currently describes an experimental Chromium-based browser package for x86_64 MGU, separated into UI, runtime and browser-engine packages. Its documentation notes that protected streams need a separately authorized Widevine module, and that provider playback/audio is not confirmed on the target head unit. It also recommends substantial free persistent storage.

Engineering use: a possible optional external browser dependency, not a foundational assumption. Do not embed its package or depend on it until the exact version, license notices, browser lifecycle, audio focus, DRM availability and G20 compatibility are checked.

### JLTube-MGU
The public repository describes a parked-only YouTube/portal development project. Its own README lists real-MGU playback and audio as unvalidated and says a full browser is not implemented. Treat as research material only; do not assume working URL browsing or a production playback path.

### Media Client for MGU
The Jellyfin media client demonstrates a more complete video pipeline on some MGU configurations, including center-display and cluster/HUD targets with a parked-only gate. It relies on additional renderer/decoder/service components and is not a ready-made adapter for the five requested providers. Its safety behavior and interface boundaries are useful references; integration requires a separate dependency audit.

### MGU Store build metadata
The MGU Store changelog documents repo-source Python build scripts, local injection of the donor OAP SDK via build.sdk, and network-enabled builds through the Store's uplink (build.network). The DriveMedia source manifest uses those fields. Actual behavior still must be validated against the installed Store/updater/deploy versions.

## 4. Engineering decisions (continued)


1. Target a native OAP/RHMI shell first, not an assumed WebView or Android APK.
2. Keep domain logic in plain CommonJS JavaScript compatible with the MGU's legacy Node.js runtime.
3. Use a PC-side Node.js test harness without adding runtime dependencies to the car app.
4. Do not bundle BMW's `oap-sdk`; extract it locally from the target vehicle.
5. Pin and identify third-party build tooling; preserve its license and source attribution.
6. Provider adapters must report explicit capability status. No scraping, DRM circumvention, paywall bypass or unapproved stream extraction.
7. Driver-visible video remains parked-only. The park gate must fail closed on missing/stale/contradictory signals.

## 5. Target-vehicle facts still required

The following cannot be inferred reliably from model year alone:
- Exact MGU hardware identifier / variant.
- Exact iDrive software version and firmware train.
- Exact app platform version and current OAP SDK bundle.
- Whether MGU Store is installed and which version.
- Whether the vehicle has any supported renderer/cluster video dependencies installed.
- Which cluster display layout and central display area options are enabled.
- Whether the vehicle exposes speed and selector signals with the same identifiers/encodings observed by community projects.

Record evidence from the target vehicle before package installation or signal binding.

## 6. References reviewed

- DSOGH MGU Custom Apps / App Kit: https://github.com/DSOGH/apps
- MGU Store: https://github.com/robertnisipeanu/mgu-store
- MGU Media Client (Jellyfin; documented parked-only cluster/HUD video): https://github.com/leschi/mgu-media-client
- RideTube (YouTube; GPL-3.0-or-later): https://github.com/JustAnotherPU/ridetube
- MGU Browser (experimental Chromium): https://github.com/pllanaio/mgu-browser
- JLTube-MGU (experimental YouTube portal/player): https://github.com/shjeladze/JLTube-MGU
- Awesome BMW MGU community catalog: https://github.com/FidelisClayton/awesome-bmw-mgu
- MGU Store (repo builds and dependency management): https://github.com/robertnisipeanu/mgu-store
- Bimmer Lab community apps for MGU Store: https://github.com/bimmer-lab/apps
