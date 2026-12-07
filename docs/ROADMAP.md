# DriveMedia — Native Multi-Provider Development Roadmap

**Product direction:** native RideTube-style multi-provider client and common media player  
**Target:** all BMW head units that expose a supported MGU Store / OAP application runtime; compatibility selected by HMI profile

## Phase 0 — Build the HMI compatibility matrix
- [x] Review the community OAP/RHMI runtime, Node.js 8-era app packaging and MGU Store workflow.
- [x] Inspect RideTube native app/service architecture, dependency list and license.
- [x] Separate vehicle-independent provider/domain logic from HMI resource profiles; no VIN/model/firmware-specific provider code.\n- [x] Add capability-driven HMI/resource profile resolution with explicit ID7 and ID8 RHMI resource profiles.\n- [ ] Qualify each RHMI resource profile on representative head units; app-install support alone is not proof of playback compatibility.
- [ ] Record MGU Store/deploy/App Kit, Node runtime, architecture and storage for a representative unit in each HMI family.
- [ ] Verify renderer/video-layer interfaces separately for every enabled HMI profile.
- [ ] Verify BMW MediaPlayer/CommandControl service and audio route for each runtime profile.
- [ ] Check decoder capabilities, media libraries, ABI and memory limits.
- [ ] Validate the availability and meaning of speed/gear signals through the platform adapter; never assume a particular vehicle model exposes them.

**Exit gate:** a capability matrix by HMI/runtime family, with per-device qualification records and unsupported features clearly separated.

## Phase 1 — Native DriveMedia foundation (started)
- [x] Native OAP manifest, home/status screens and settings model.
- [x] Five native provider tiles registered: YouTube, Rutube, VK Видео, Media Station X and ZONA.
- [x] Native provider engine contract for home/search/details/resolve/auth operations.
- [x] Normalized provider catalogue model and volatile playback descriptor validation.
- [x] DRM-marked content and insecure HTTP stream locations fail closed.
- [x] Initial MSX JSON menu/content parser for safe basic HTTPS video/audio actions.
- [x] Separate read-only USB Mass Storage and USB Phone MTP/PTP source contracts.
- [x] Read-only vehicle-state adapter and fail-closed parked-only gate.
- [x] Tests for provider registry, engine, player descriptor validation, MSX JSON actions, USB source isolation and vehicle safety.
- [ ] Build with a compatible local donor SDK and validate the RHMI resource set on a representative device from each declared HMI family.

## Phase 2 — Shared native media service and player
- [x] Define a bounded, versioned JSONL IPC envelope and chunk-safe frame decoder (`ipc-protocol.js`).
- [ ] Bind the protocol to a verified local transport and enforce peer UID/app identity.
- [ ] Define service lifecycle, reconnect, health, cancellation, command timeout and error handling.
- [x] Implement the provider-agnostic playback state machine: idle, preparing, buffering, playing, paused, seeking, ended, error (`media-session.js`).
- [x] Add hardware-agnostic controller for load/pause/resume/seek/stop and default-deny video authorization (`media-controller.js`).
- [ ] Connect playback state transitions to the native MGU player adapter and real media events.
- [x] Build the hardware-agnostic common player controller contract.
- [ ] Connect verified native player adapters and build the native Player HMI for each enabled HMI profile.
- [ ] Verify authorized BMW MediaPlayer audio route and focus acquire/release.
- [ ] Verify MGU renderer video-layer input and decoder requirements.
- [ ] Probe actual decoder/codec capabilities and implement format selection.
- [ ] Implement bounded read-ahead buffering and avoid whole-video downloads by default.
- [ ] Implement resume, progress, seek, quality changes, pause/resume and process shutdown.
- [ ] Keep provider secrets and short-lived media URLs out of logs/preferences.

## Phase 3 — Full provider-specific data and account adapters
- [ ] YouTube: implement official Data API catalogue/search/channel/playlist methods and TV limited-input OAuth; implement only a permitted player route. Do not treat Data API as a video-stream API.
- [ ] RUTUBE: implement official Showcase API feed/tabs/resources/page parsing and native shelves; secure a partner-approved player/account route and preserve official player/ad behavior.
- [ ] VK Видео: implement documented VK API methods, VK ID OAuth and account/video-album pages; test clips/live/replay and establish an approved playback route; expose search only if a current documented method permits it.
- [ ] MSX: implement native menu/content renderer, nested pages, portal-defined search/auth, resolver requests and a restricted compatibility layer for permitted plugin actions.
- [ ] ZONA: add a named MSX portal preset using Start Parameter m.zona.ms; implement its portal content/auth/actions through the native MSX runtime without hidden-endpoint scraping.
- [x] Add provider-specific error mapping and runtime capability reporting based on actual adapter methods.\n- [ ] Complete provider contract tests and on-device qualification for all provider/player combinations.
- [ ] Validate each provider/profile combination on real target hardware; no provider marked working from PC tests alone.

## Phase 4 — Full native provider experiences and personalization
- [ ] Main screen with five icons and names, clear MGU focus states and iDrive rotary navigation.
- [ ] Provider-native home/feed shelves and content cards using each provider's actual catalogue schema.
- [ ] Search/results and recent searches per provider.
- [ ] Channels, categories, collections and playlists where supported.
- [ ] Item details and common Player screen.
- [x] Define common sign-in lifecycle contracts (device code, QR, authorization code, state validation, refresh/revoke and HMI-safe profiles).
- [ ] Add persistent secure vault and real provider-specific OAuth clients; never ask for passwords inside DriveMedia.
- [ ] Favorites, history and continue watching across providers.
- [ ] Native Russian UI and user-facing service diagnostics, including capability-based unsupported states.
- [ ] Make provider controls capability-driven; do not show unsupported quality/subtitle/audio features.

## Phase 5 — USB and local media
- [ ] Discover an authorized MGU/OEM API for USB Mass Storage; do not assume mount paths.
- [ ] Implement read-only volume and file enumeration.
- [ ] Validate file formats, codecs and actual player decode capabilities.
- [ ] Play USB files using the same common player and history/resume model.
- [ ] Handle USB removal/eject during scan or playback.
- [ ] Implement Android MTP/PTP separately if the MGU exposes a supported protocol.
- [ ] Investigate iPhone/BMW media-provider access separately; no assumption that iPhone appears as a disk.
- [ ] If a phone protocol is not supported, report it as unavailable instead of using root filesystem workarounds.

## Phase 6 — Safety, performance and release
- [ ] Confirm the video gate blocks/ends driver-visible video on motion, stale state or loss of gear/speed signal.
- [ ] Audio-only continuation only if the picture can reliably be suppressed and the provider/player supports it.
- [ ] Verify audio focus, sleep/wake, backend restart, network loss and shutdown cleanup.
- [ ] Cluster video only if an OEM-authorized display route is documented and independently qualified.
- [ ] Package through MGU Store with a reproducible manifest and dependency/license inventory.
- [ ] Document update, uninstall and rollback.
- [ ] Run provider-by-provider regression suite and record real on-car evidence.

## Definition of done

DriveMedia is complete when the five providers have native DriveMedia screens and supported playback through one shared player, USB Mass Storage works through an authorized read-only adapter, phone media is supported through a separately verified protocol adapter, and safety/lifecycle tests pass on the target G20 MGU firmware.
