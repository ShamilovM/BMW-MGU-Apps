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

This establishes that cluster video has been demonstrated by the community on some MGU configurations. It does **not** establish that the user's G20 firmware, display layout, cluster configuration, provider services, or all output targets are compatible.

## 3. Engineering decisions

1. Target a native OAP/RHMI shell first, not an assumed WebView or Android APK.
2. Keep domain logic in plain CommonJS JavaScript compatible with the MGU's legacy Node.js runtime.
3. Use a PC-side Node.js test harness without adding runtime dependencies to the car app.
4. Do not bundle BMW's `oap-sdk`; extract it locally from the target vehicle.
5. Pin and identify third-party build tooling; preserve its license and source attribution.
6. Provider adapters must report explicit capability status. No scraping, DRM circumvention, paywall bypass or unapproved stream extraction.
7. Driver-visible video remains parked-only. The park gate must fail closed on missing/stale/contradictory signals.

## 4. Target-vehicle facts still required

The following cannot be inferred reliably from model year alone:
- Exact MGU hardware identifier / variant.
- Exact iDrive software version and firmware train.
- Exact app platform version and current OAP SDK bundle.
- Whether MGU Store is installed and which version.
- Whether the vehicle has any supported renderer/cluster video dependencies installed.
- Which cluster display layout and central display area options are enabled.
- Whether the vehicle exposes speed and selector signals with the same identifiers/encodings observed by community projects.

Record evidence from the target vehicle before package installation or signal binding.

## 5. References reviewed

- DSOGH MGU Custom Apps / App Kit: https://github.com/DSOGH/apps
- MGU Store: https://github.com/robertnisipeanu/mgu-store
- MGU Media Client (Jellyfin; documented parked-only cluster/HUD video): https://github.com/leschi/mgu-media-client
- Bimmer Lab community apps for MGU Store: https://github.com/bimmer-lab/apps
