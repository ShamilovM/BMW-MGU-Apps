# Platform Roadmap

**Status:** Initial plan; hybrid architecture selected. Sequence may change after MGU runtime investigation.

## Phase 0 — Establish facts
- [ ] Identify exact MGU hardware/software identifiers and firmware version.
- [x] Review community-documented BMW OAP/RHMI runtime, Node.js 8-era app packaging and MGU Store workflow.
- [ ] Verify exact runtime, OAP SDK, package installation path and firmware compatibility on the user's vehicle; browser/WebView remains unassumed.
- [x] Confirm from MGU Store project documentation that third-party GitHub app sources and app package installation are supported by the community Store.
- [ ] Validate private-repository access, build execution and update flow with the user's Store installation.
- [ ] Inventory available OAP interfaces for media playback, permitted service launch, storage, network and vehicle data; confirm each on the target firmware.
- [ ] Verify whether an OEM-supported instrument-cluster content/display interface exists, and whether reliable Park/vehicle-speed state is available through an authorized source.
- [ ] Record display/input behavior, codecs, DRM constraints, storage, memory and runtime limits.
- [ ] Test each requested media provider on the exact MGU: YouTube, Rutube, VK Video, Media Station X and ZONA.
- [ ] Separate verified facts from community claims and unknowns.

**Exit gate:** evidence-backed compatibility report and a minimal app/UI shell launched through a legitimate supported route.

## Phase 1 — Native MGU foundation
- [x] Select CommonJS JavaScript compatible with the community-documented Node.js 8-era OAP runtime.
- [x] Add native MGU app manifest with RHMI home/status screens and settings schema.
- [x] Add provider registry for YouTube, Rutube, VK Video, Media Station X and ZONA.
- [x] Add versioned settings model and safe defaults.
- [x] Add fail-closed parked-only gate and motion-response policy.
- [x] Add a read-only vehicle-state signal adapter and bind it to the app shell; on-car value/enum validation remains open.
- [x] Add PC-side Node test runner and GitHub Actions workflow.
- [x] Add pinned MGU App Kit build bootstrap without bundling BMW's proprietary SDK.
- [ ] Build a package with the SDK extracted from the target car and validate the generated RHMI screens.
- [ ] Bind vehicle signals and test app lifecycle, data persistence and resource limits on the car.
- [ ] Implement Russian-capable canvas/UI navigation and accessibility.

## Phase 2 — DriveMedia media features
- [ ] Build unified home screen and provider catalog.
- [ ] Implement the comprehensive Settings center from docs/DRIVEMEDIA_SPEC.md (language, subtitles, quality, audio, playback, appearance, library, accounts, network/cache, accessibility and safety).
- [ ] Implement provider capability/status model.
- [ ] Test YouTube, Rutube, VK Video, Media Station X and ZONA separately.
- [ ] Use official API/SDK/embed or supported browser/deep-link integration where permitted.
- [ ] Clearly distinguish in-app playback from opening a provider's own experience.
- [ ] Validate codecs, DRM, authentication/session behavior, focus/navigation and playback controls.
- [ ] Map every provider setting to verified provider/player capabilities; hide or disable unsupported options.
- [ ] Implement versioned local preferences, settings migration, reset-to-default and optional opt-in sync.
- [ ] Implement motion response as Pause or verified Audio-only; visual video on driver-visible displays remains blocked while moving.
- [ ] Add local media library only through supported storage/media access.
- [ ] Investigate optional video output to the digital instrument cluster through an OEM-supported interface; implement only as a strictly parked-only mode (transmission in Park and confirmed zero speed).
- [ ] Require fail-closed behavior: do not start if vehicle-state signals are unavailable, stale or contradictory; stop immediately on movement, exit from Park or loss of the safety-state signal.
- [ ] Ensure OEM speed, warnings, telltales and driver-assistance information remain unobstructed; otherwise declare cluster video unsupported. No undocumented cluster/CAN injection or safety-interlock bypass.
- [ ] Handle pause/resume, lifecycle, errors, offline states and unsupported services.
- [ ] Test performance and thermal/resource behavior on target hardware.
- [ ] Document installation and rollback.

## Phase 3 — Read-only vehicle data
- [ ] Confirm authorized data source and legal/safety constraints.
- [ ] Implement normalized telemetry models with timestamps and freshness.
- [ ] Add Diagnostics read-only views.
- [ ] Add Cluster display prototype only if the runtime permits it.
- [ ] Test missing, stale, malformed and disconnected data.
- [ ] For any cluster display prototype, validate OEM display priority and parked-only safety-state transitions; do not use undocumented cluster injection or bypass safety interlocks.

## Phase 4 — Optional cloud services
- [ ] Decide whether account features are necessary.
- [ ] Select identity provider and companion-device pairing flow.
- [ ] Implement backend API, token rotation, revocation and access scopes.
- [ ] Add privacy controls and data deletion/retention policy.
- [ ] Keep local app functionality independent from cloud availability.

## Phase 5 — Comfort and release maturity
- [ ] Map each proposed feature to a documented capability and permission.
- [ ] Keep control/write operations out of scope until separately reviewed.
- [ ] Add compatibility matrix, release signing and artifact verification.
- [ ] Establish beta testing, crash triage and rollback process.

## Definition of done for each app

- Supported MGU firmware/runtime range is stated.
- Feature uses documented/verified capabilities only.
- Offline and failure paths are tested.
- No secrets or sensitive user data are exposed.
- Build artifact is reproducible and integrity-checked.
- Installation, update and rollback steps are documented.
