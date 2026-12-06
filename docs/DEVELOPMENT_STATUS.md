# DriveMedia Development Status

**Branch:** `feature/drivemedia-runtime-foundation`  
**Milestone:** M1 — Native MGU foundation  
**Status:** In progress

## Completed in this milestone

- [x] Created an implementation branch based on the approved architecture and DriveMedia specification.
- [x] Added native MGU app manifest for ID7.
- [x] Added provider registry for YouTube, Rutube, VK Video, Media Station X and ZONA.
- [x] Added versioned settings model and defaults.
- [x] Added fail-closed parked-only video gate.
- [x] Added initial RHMI menu and settings definitions.
- [x] Added Node-based core test runner with 21 checks covering provider registration, settings validation, vehicle signal decoding, ambiguous/stale states and shutdown behavior.
- [x] Added pinned MGU App Kit build bootstrap and SDK privacy boundary.
- [x] Added CI checks for JavaScript syntax, Python build-helper syntax and JSON manifests.
- [x] Recorded runtime research and remaining vehicle-specific unknowns.

## Current limitations

- The app shell is not yet a production media player.
- Provider capability records intentionally remain `unverified`.
- No browser/WebView launch path is assumed.
- Vehicle-state subscriptions are now wired into the shell; their behavior and signal encodings still require confirmation on the exact target car.
- Cluster video has not been enabled; it requires a compatible OEM-authorized renderer and on-car validation.
- The exact target firmware, hardware variant and OAP SDK must still be recorded from the car.

## Next milestones

### M2 — MGU integration and display shell
- Run the local SDK extraction helper with an OAP app copied from the target head unit.
- Verify the pinned toolkit build on a clean development environment with that local OAP SDK.
- Add real vehicle-signal adapter with timestamp and stale-signal handling.
- Implement the Russian-capable RHMI/canvas main interface and complete settings navigation.
- Verify settings persistence and app lifecycle on the head unit.

### M3 — Media engine
- Confirm what video decode/render path is available on the target firmware.
- Build a generic player contract and a local test media pipeline.
- Add provider adapters only through official APIs, permitted embeds or supported provider/browser handoff.
- Validate one provider at a time; do not mark unsupported providers as working.

### M4 — On-car verification
- Test install, update, rollback, cold start, sleep/wake and resource limits.
- Validate parked-only output gate before any cluster or MGU-display video test.
- Record exact versions, observed behavior and recovery instructions.

## Release gate

No version is considered ready for installation outside the development vehicle until it has a reproducible build, verified package compatibility, test evidence, a rollback path, and a provider-by-provider capability matrix.
