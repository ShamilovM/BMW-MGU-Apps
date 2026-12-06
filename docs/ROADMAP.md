# Platform Roadmap

**Status:** Initial plan; sequence may change after MGU runtime investigation.

## Phase 0 — Establish facts
- [ ] Identify exact MGU hardware/software identifiers and firmware version.
- [ ] Verify actual app runtime, package format, installation path and signing requirements.
- [ ] Determine whether MGU Store supports third-party packages and how it validates them.
- [ ] Inventory documented APIs for media, storage, network and vehicle data.
- [ ] Record device storage, memory and runtime constraints.
- [ ] Separate verified facts from community claims and unknowns.

**Exit gate:** a compatibility note with evidence and a minimal app that launches through a legitimate supported route.

## Phase 1 — Repository foundation
- [ ] Define coding language/toolchain based on Phase 0.
- [ ] Add lint, format, unit-test and build workflows.
- [ ] Add app manifest/schema and versioning policy.
- [ ] Implement Platform Core contracts and capability registry.
- [ ] Add logging/redaction and configuration validation.
- [ ] Document local development and reproducible build steps.

## Phase 2 — First vertical slice: RusVideo
- [ ] Validate media capabilities and supported codecs.
- [ ] Build a minimal player shell and safe file/media selection.
- [ ] Handle pause/resume, lifecycle, errors and unsupported media.
- [ ] Test performance and thermal/resource behavior on target hardware.
- [ ] Document installation and rollback.

## Phase 3 — Read-only vehicle data
- [ ] Confirm authorized data source and legal/safety constraints.
- [ ] Implement normalized telemetry models with timestamps and freshness.
- [ ] Add Diagnostics read-only views.
- [ ] Add Cluster display prototype only if the runtime permits it.
- [ ] Test missing, stale, malformed and disconnected data.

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
