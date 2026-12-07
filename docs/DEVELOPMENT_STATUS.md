# DriveMedia Development Status

**Branch:** feature/drivemedia-runtime-foundation  
**Milestone:** M2 — Native multi-provider engine foundation  
**Status:** Generic MGU HMI profiles, provider-specific experience map, rich content model and secure-auth orchestration contracts implemented; real provider connectors, secure vault, native HMI pages and playback backends pending

## Completed

- [x] Corrected the product direction to a native RideTube-style multimedia client. No in-app browser or website launcher is part of DriveMedia.
- [x] Inspected the public RideTube repository, its native OAP HMI, provider/service IPC, car-side media pipeline, decoder/audio/render references and GPL-3.0-or-later license.
- [x] Replaced the previous shared-browser registry with five native provider definitions.
- [x] Added apps/drivemedia/provider-engine.js: provider operation contract, normalized catalogue items, search validation and short-lived playback descriptor checks.
- [x] Added apps/drivemedia/media-session.js: provider-agnostic playback lifecycle state machine, snapshots, seek/timeline transitions and transient source handling.
- [x] Added apps/drivemedia/media-controller.js: hardware-agnostic orchestration for load/pause/resume/seek/stop, default-deny video policy and stale async operation protection.
- [x] Added apps/drivemedia/ipc-protocol.js: bounded versioned JSONL request/response/event framing, strict envelope validation and chunk-safe UTF-8 decoder.
- [x] Added apps/drivemedia/platform-profile.js: compatibility is selected by HMI family/capabilities, not vehicle model, year or VIN; ID7 is the first UI profile, ID8 is recognized but not qualified.
- [x] Added apps/drivemedia/provider-experience.js: provider-specific sections, content types, authentication modes and playback boundaries for YouTube, RUTUBE, VK Видео, MSX and ZONA.
- [x] Added apps/drivemedia/content-model.js: rich normalized content types and catalogue pages/shelves, preserving provider metadata.
- [x] Added apps/drivemedia/account-manager.js: device-code/QR/authorization-code coordinator, state validation, refresh/revoke lifecycle and sanitized HMI profile output. A persistent platform secure vault and real provider OAuth adapters are not connected.
- [x] Added automated tests for the shared player controller and fragmented UTF-8 IPC frames; GitHub Actions run #214 passed the core suite, Node syntax checks, Python build helpers, source manifests and Node 8-era compatibility (43 tests).
- [x] Playback descriptor validation rejects DRM-marked content and insecure HTTP URLs.
- [x] Added apps/drivemedia/msx-json.js: initial parser for MSX native menu/content JSON and basic HTTPS video/audio actions; arbitrary plugin execution is rejected.
- [x] Kept separate read-only media source contracts for USB Mass Storage and USB-connected phone MTP/PTP.
- [x] Updated the app manifest to remove the browser tile and retain five native service tiles, media library, safety and settings.
- [x] Updated app entry point to describe native provider integration status and media-source readiness.
- [x] Rewrote product specification, provider compatibility, architecture and roadmap to match the RideTube-style native-client model and make the product target HMI/runtime based rather than G20-specific.
- [x] Added a detailed RideTube technical reference and licensing analysis.
- [x] Removed the incorrect browser-platform module and browser-specific architecture document.
- [x] Added provider-engine and MSX parser unit tests; existing safety and vehicle-state tests remain.

## Not complete / not claimed

- No production provider connector is complete yet: YouTube Data API/device OAuth, RUTUBE Showcase API, VK Video API/OAuth, full MSX renderer and the ZONA MSX portal profile still need real network adapters and native pages.
- The media-session state machine, media controller and IPC wire format are implemented and covered by unit tests. No socket transport, service process, platform secure vault, BMW player hardware adapter or native Player HMI is connected yet.
- No audio route, MGU video renderer, decoder or complete HMI resource set has been qualified across the declared platform profiles.
- YouTube's official Data API supports catalogue/account data but is not a native video-stream API. RideTube's unofficial extraction route needs separate terms/security review; its GPL-3.0-or-later source has not been copied.
- RUTUBE Showcase API is a partner-facing catalogue source; official player/ad requirements constrain playback. VK's documented API methods require user-token permissions; a general video search method and approved native playback route are not assumed.
- Full MSX JSON rendering, nested page loading and resolver actions remain pending.
- ZONA is mapped to the documented MSX Start Parameter m.zona.ms; portal rendering/auth/playback actions are not yet integrated.
- USB Mass Storage enumeration/file streaming and phone MTP/PTP adapters are not implemented.
- No live provider catalogue, provider sign-in, provider playback, local USB playback or HMI-wide compatibility has been verified on real devices.

## Next milestone — real provider integrations and native pages

1. Complete provider-specific network adapters and real catalogues: RUTUBE Showcase, YouTube Data API, VK API, then MSX/ZONA portal navigation.
2. Connect documented provider-specific sign-in flows to a persistent secure-vault adapter; do not invent login routes where the service has none.
3. Implement native RHMI pages for service shelves, search, categories, collections, details, account/library and player.
4. Bind the IPC protocol to a verified, permission-restricted local transport; implement peer identity, timeouts, cancellation and reconnect.
5. Add provider-approved playback surfaces/backends, then qualify audio/video adapters per HMI profile.

## Release gate

No DriveMedia release is described as fully functional until real provider catalogues and supported account features render, sign-in lifecycle works through secure storage, every advertised playback backend is qualified, and HMI/input/audio/video/safety/lifecycle behavior passes on each declared platform profile. The G20 remains one validation vehicle, not the product boundary.


## Cross-vehicle and provider integration update (2026-12-07)

- DriveMedia provider/domain logic is vehicle-model, VIN, market and firmware independent. HMI-specific RHMI resource profiles are selected at runtime.
- Added explicit ID8 resource-profile support when `id8-rhmi` resources are supplied; unknown HMI families can only opt in through an explicitly declared compatible resource profile.
- The application startup now resolves and logs the active HMI profile and capability state; this does not imply hardware playback qualification.
- Provider registry now reports implemented service adapters accurately, and engine capability flags are derived from actual adapter operations instead of hard-coded false values.
- YouTube: official Data API catalogue/account primitives and TV limited-input OAuth are integrated; playback still requires a compliant provider-owned player route.
- RUTUBE: Showcase API sections/resources/cards/pagination are integrated; general account login and player integration remain partner/provider dependent.
- VK Видео: documented catalogue/account methods and VK ID OAuth/PKCE are integrated; custom playback and unsupported search methods are not claimed.
- Media Station X and ZONA: native MSX JSON runtime and the ZONA MSX portal preset are integrated; each portal controls its own authentication, catalogues and actions.
- No service is marked as verified on all MGU hardware merely because its metadata adapter is loaded.
