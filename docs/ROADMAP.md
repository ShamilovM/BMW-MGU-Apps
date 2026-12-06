# DriveMedia and BMW MGU Platform Roadmap

**Product direction:** one integrated Chromium browser shell plus local media library  
**Target:** BMW G20 330i xDrive 2022 USA / MGU ID7

## Phase 0 — Confirm the target platform
- [x] Review the community OAP/RHMI runtime, Node.js 8-era app packaging and MGU Store workflow.
- [x] Identify the MGU Browser project as a candidate Chromium implementation.
- [ ] Record exact headunit firmware, OAP/Node runtime, processor architecture, available storage, renderer and installed MGU Store/deploy versions.
- [ ] Verify which OAP/browser/renderer components are installed on the actual G20.
- [ ] Validate vehicle signal enums and parked-state freshness on the actual car.
- [ ] Confirm available USB ports and factory media behavior; identify authorized third-party storage APIs separately.
- [ ] Record available decoder/codec/audio interfaces and actual runtime limits.

**Exit gate:** device-specific compatibility report, no guessed SDK/browser/storage APIs.

## Phase 1 — Native DriveMedia foundation (started)
- [x] Native OAP manifest, home/status screens and settings model.
- [x] Read-only vehicle-state adapter and fail-closed parked-only gate.
- [x] Shared browser navigation domain contract and route registry for all five websites.
- [x] HTTP(S)-only address policy and browser-host interface.
- [x] Separate read-only media source contracts for USB Mass Storage and phone MTP/PTP.
- [x] Tests for provider routing, address safety, missing runtime, source isolation and vehicle-state failures.
- [ ] Build/test with the target car's local donor SDK.
- [ ] Verify the actual RHMI UI, controller focus and lifecycle on the head unit.

## Phase 2 — Integrate the browser as DriveMedia
- [ ] Pin and audit the selected MGU Browser source and required runtime/engine packages.
- [ ] Review upstream code, package dependencies, licenses, binary redistribution and runtime security.
- [ ] Port/fork the native browser frontend and backend into DriveMedia identity, or add an explicit authenticated IPC contract that registers the DriveMedia app UID.
- [ ] Do not call a private browser socket from an unrelated app or assume undocumented WebView APIs.
- [ ] Integrate Chromium rendering into DriveMedia's native HMI view and controller input path.
- [ ] Implement address/search bar, Home, Back, Forward, Reload, Stop, tabs, bookmarks, history and site-data cleanup.
- [ ] Implement one shared browser profile/session and cookie continuity.
- [ ] Validate HTTPS certificate checking, site isolation, sandboxing, memory, process lifecycle and error handling.
- [ ] Confirm ordinary forms, keyboards, popups, fullscreen, focus and iDrive rotary/controller behavior.
- [ ] PC Preview must exercise the same browser host/IPC contract where possible; iframe-based HTML preview must be labelled a mock, not real Chromium.

## Phase 3 — Validate the five services as websites
- [ ] Open YouTube as a top-level site inside DriveMedia.
- [ ] Open Rutube as a top-level site inside DriveMedia.
- [ ] Open VK Видео as a top-level site inside DriveMedia.
- [ ] Open Media Station X as a top-level site; configure a Start Parameter/JSON portal when needed.
- [ ] Open ZONA as a top-level site; verify the optional MSX `m.zona.ms` hand-off.
- [ ] Test each site's own login, search, browsing, video page, ordinary playback, seek, fullscreen and audio.
- [ ] Verify cookie/session retention on restart and after sleep/wake.
- [ ] Record each service's failures separately: provider policy, login, browser version, codec, DRM, network, audio focus or MGU renderer.
- [ ] Do not introduce per-provider API gateways or iframe players as replacements for complete site browsing.

## Phase 4 — USB local media
- [ ] Discover an authorized MGU/OEM API for USB mass-storage volumes. Do not assume mount paths.
- [ ] Implement read-only enumeration and file streaming for supported volumes.
- [ ] Test FAT32/exFAT and supported file systems on actual headunit hardware.
- [ ] Probe real codecs and build a playlist/common-player path.
- [ ] Handle volume eject/removal during scan or playback.
- [ ] Add read-only Android MTP and iPhone/BMW media-provider adapters only if supported protocols are available.
- [ ] Keep USB flash drive and USB-connected phone as separate sources and UI states.
- [ ] If the target MGU does not expose a supported phone protocol, report it as unsupported instead of root-hacking or assuming mass storage.

## Phase 5 — Playback, audio and safety
- [ ] Verify Chromium and local-media HTML5/codec playback paths on target firmware.
- [ ] Verify BMW audio focus/output and clean release on pause, exit, sleep and crash.
- [ ] Ensure all driver-visible video stops/blank on movement or loss of fresh Park/speed signals.
- [ ] Verify fail-closed state transitions; no user override.
- [ ] Cluster video only if an OEM-authorized display route is documented and independently validated.

## Phase 6 — Release maturity
- [ ] Build reproducible MGU Store packages for exact ID7 runtime/architecture.
- [ ] Validate package signatures/hashes, licenses and dependency versions.
- [ ] Prepare install, update and rollback instructions.
- [ ] Run on-car regression suite and publish evidence-backed capability matrix.
- [ ] Do not claim a provider, USB source or firmware as working without target hardware results.

## Definition of done

DriveMedia is complete only when the five provider websites run inside the same DriveMedia app, local USB Mass Storage works through an authorized read-only adapter, phone-over-USB media works through a separately verified protocol adapter, and all playback/safety behaviors pass on the target G20 MGU firmware.
