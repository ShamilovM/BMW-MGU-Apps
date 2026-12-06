# DriveMedia Development Status

**Branch:** feature/drivemedia-runtime-foundation  
**Milestone:** M2 — Native multi-provider engine foundation  
**Status:** Native provider contracts and MSX JSON subset implemented; service/player and provider adapters pending

## Completed

- [x] Corrected the product direction to a native RideTube-style multimedia client. No in-app browser or website launcher is part of DriveMedia.
- [x] Inspected the public RideTube repository, its native OAP HMI, provider/service IPC, car-side media pipeline, decoder/audio/render references and GPL-3.0-or-later license.
- [x] Replaced the previous shared-browser registry with five native provider definitions.
- [x] Added apps/drivemedia/provider-engine.js: provider operation contract, normalized catalogue items, search validation and short-lived playback descriptor checks.
- [x] Added apps/drivemedia/media-session.js: provider-agnostic playback lifecycle state machine, snapshots, seek/timeline transitions and transient source handling.
- [x] Added apps/drivemedia/media-controller.js: hardware-agnostic orchestration for load/pause/resume/seek/stop, default-deny video policy and stale async operation protection.
- [x] Added apps/drivemedia/ipc-protocol.js: bounded versioned JSONL request/response/event framing, strict envelope validation and chunk-safe UTF-8 decoder.
- [x] Added automated tests for the shared player controller and fragmented UTF-8 IPC frames; GitHub Actions run #214 passed the core suite, Node syntax checks, Python build helpers, source manifests and Node 8-era compatibility (43 tests).
- [x] Playback descriptor validation rejects DRM-marked content and insecure HTTP URLs.
- [x] Added apps/drivemedia/msx-json.js: initial parser for MSX native menu/content JSON and basic HTTPS video/audio actions; arbitrary plugin execution is rejected.
- [x] Kept separate read-only media source contracts for USB Mass Storage and USB-connected phone MTP/PTP.
- [x] Updated the app manifest to remove the browser tile and retain five native service tiles, media library, safety and settings.
- [x] Updated app entry point to describe native provider integration status and media-source readiness.
- [x] Rewrote product specification, provider compatibility, architecture and roadmap to match the RideTube-style native-client model.
- [x] Added a detailed RideTube technical reference and licensing analysis.
- [x] Removed the incorrect browser-platform module and browser-specific architecture document.
- [x] Added provider-engine and MSX parser unit tests; existing safety and vehicle-state tests remain.

## Not complete / not claimed

- No actual provider adapter (YouTube, Rutube, VK Видео, MSX full renderer, ZONA) has been completed.
- The media-session state machine, media controller and IPC wire format are implemented and covered by unit tests. No socket transport, service process, BMW player hardware adapter or native Player HMI is connected yet.
- No audio route, MGU video renderer or decoder has been qualified on the target G20.
- YouTube's unofficial RideTube-style extraction route requires separate terms/security review. RideTube is GPL-3.0-or-later; its source has not been copied into DriveMedia.
- Rutube and VK extractor support are candidates only; VK has reported extractor instability.
- Full MSX JSON rendering, nested page loading and resolver actions remain pending.
- No documented native ZONA catalogue/playback API has been established.
- USB Mass Storage enumeration/file streaming and phone MTP/PTP adapters are not implemented.
- No provider playback, local USB playback or account flow has been verified on the target vehicle.

## Next milestone — common media service and player

1. Confirm exact G20 MGU firmware, runtime, renderer, audio interfaces and available decoder libraries.
2. Bind the versioned JSONL protocol to a verified, permission-restricted local transport and implement peer identity checks, timeouts, cancellation and reconnect.
3. Implement the native player adapter and connect it to the media controller; add bounded buffering, audio focus and the verified video-render bridge.
4. Implement one provider at a time, starting only after an authorized/permitted media resolution route is established.
5. Expand MSX native JSON support and separately qualify the USB/MTP source adapters.

## Release gate

No DriveMedia release is described as fully functional until real provider content plays through the shared native player, USB sources are read-only and tested, and audio/video/safety/lifecycle behavior passes on the target BMW G20 MGU firmware.
