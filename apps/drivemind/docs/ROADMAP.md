# DriveMind roadmap

Product vision and complete feature catalogue: [PRODUCT_VISION.md](PRODUCT_VISION.md).

Target for the first vehicle-validated release: BMW G20 330i xDrive 2022, US market, MGU / iDrive 7. ID8 is a separate validation target. A feature marked planned is not an implemented or vehicle-confirmed capability.

## Phase 0 — Product and safety foundation

- [x] Define standalone BMW MGU application, separate from DriveMedia.
- [x] Define owner autonomy level with capability-bounded maximum automation.
- [x] Define source-aware observation contract and fail-closed action policy.
- [x] Add driver profile, preference schemas and deterministic inference.
- [x] Add scenario decision engine and unit tests.
- [x] Add native MGU navigation foundation.
- [x] Document initial threat model, data classification, current mitigations and release security gates.\n- [ ] Independent security review and configurable retention controls.\n- [x] Add owner-initiated per-vehicle JSON data export and document handling of exported personal data.
- [x] Establish evidence-gated feature truth labels: detected equipment, read/write verified, requires hardware, unsupported and unknown.

## Phase 1 — Reliable core and API

- [x] Persist vehicle observations, profiles, preference signals, scenarios, Vehicle DNA and Comfort DNA in JsonStore v6.
- [x] Migrate v1 data without losing observations.
- [x] Add profile, learning, scenario and preview endpoints.
- [x] Add owner learning toggle and delete-learning-data endpoint.
- [x] Add Fastify app factory and separate production entry point.
- [x] Add HTTP integration test coverage for health, vehicles, observations, profile, learning, deletion, scenarios and demo-data provenance.
- [x] Pass CI on 2026-12-17 at commit ca6543e: TypeScript check, production build, 83 Core/dashboard + 4 CBS + 5 localization + 5 measurement tests (97 total), MGU package smoke build, 25 PNG frames covering all 12 screens, and npm audit (0 vulnerabilities).
- [ ] Add structured decision/action audit log with correlation IDs and idempotency.
- [x] Add optional bearer authentication for Core API; require a strong token before non-loopback binding.
- [ ] Verify secure MGU credential storage, TLS permissions and network lifecycle against the genuine BMW SDK before client connection.
- [x] Add per-vehicle JSON export with explicit schema version, timestamp, no-store response and integration coverage.\n- [ ] Add validated profile/settings import with conflict handling.
- [ ] Add configurable retention and per-category learning controls.

## Phase 2 — Comfort-first MGU experience

- [x] Create core MGU screens and navigation manifest.
- [x] Add connected local Core dashboard with navigation, API token input, data states, Vehicle DNA, Comfort DNA, Vehicle Care CRUD and verified-trip overview.
- [x] Add Cyrillic and Russian punctuation fallback to the native MGU recorder; verify glyph output and all eleven screens in offline preview.
- [ ] Complete every native MGU screen's real data binding and empty/loading/error/stale states.
- [ ] Add glanceable home summary: profile, current context, recommendations and data freshness.
- [x] Add Comfort DNA profile model and six starter templates: morning, evening, commute, long trip, seasonal and custom.
- [x] Persist Comfort DNA profiles in JsonStore v6 with v1-v5 migrations.
- [x] Add validated profile read/write and local activation API; activation does not actuate the vehicle.
- [x] Add per-vehicle Comfort DNA revisions and atomic optimistic-concurrency checks; stale updates return HTTP 409 with current state.
- [x] Reject client claims of vehicle-verified controls until a trusted adapter exists.
- [x] Add native MGU Comfort DNA screen and offline preview coverage.
- [x] Bind native Comfort DNA display to owner-configurable MGU app settings for profile, climate, media and navigation preferences.
- [ ] Synchronize native MGU settings with Core profile persistence and implement editing/selection UX backed by the profile API.
- [ ] Add per-category preferences: climate, media, navigation, cabin comfort and driving-mode preference.
- [ ] Add evidence and confidence explanation for learned preferences.
- [ ] Add one-tap pause, per-scenario disable, manual override and reset.
- [ ] Validate Russian typography, rotary/focus navigation, touch and lifecycle on target MGU.
- [ ] Keep detailed configuration and charts accessible only while parked where appropriate.

## Phase 3 — Vehicle DNA and hidden-feature explorer (read-only)

- [x] Define first target vehicle profile for BMW G20 330i xDrive 2022, US market, MGU ID7; mark unconfirmed fields explicitly.
- [x] Add an evidence-based Vehicle DNA feature schema and initial unknown-state catalogue.
- [x] Persist the Vehicle DNA catalogue in JsonStore v3 with v1/v2 migration.
- [x] Expose a read-only vehicle feature catalogue endpoint.
- [x] Add schema, migration, persistence and API tests for Vehicle DNA.
- [x] Define a provenance-aware vehicle identity record with verified/reference/unknown states; owner profile data is never promoted to verified identity.\n- [ ] Add trusted VIN-derived configuration, production date, market, head unit, software/I-Step and module inventory only after a validated adapter or owner-supplied source is available.
- [ ] Decode factory equipment / option codes from owner-provided build sheet or verified data.
- [ ] Build feature catalogue with hardware dependencies, market/version constraints and provenance.
- [ ] Classify each feature: equipped, software/region dependent, hardware required, interface unverified, unavailable or unknown.
- [ ] Explain factory options and unused capabilities in driver-friendly language.
- [ ] Distinguish coding possibility from retrofit/hardware requirement.
- [ ] Provide owner-facing verification and rollback checklists.
- [ ] Keep coding/ECU programming read-only and outside DriveMind's automation engine.

## Phase 4 — Verified vehicle awareness

- [ ] Obtain and inspect the genuine BMW OAP SDK locally; never commit proprietary SDK files.
- [ ] Inventory documented MGU app-facing interfaces and permitted data sources.
- [ ] Confirm exact G20 ID7 signals and permissions; do not infer availability from generic model lists.
- [ ] Implement vehicle identity binding and adapter health/freshness monitoring.
- [ ] Build a read-only G20 adapter for each individually verified signal.
- [x] Add an opt-in, read-only BMW CBS probe for `KombiInterface_2` service list and next-service summary; setting defaults off and the interface has read/subscribe permissions only.
- [ ] Verify CBS signal availability, payload shape, language, freshness and interpretation on the target 2022 US G20 before calling it vehicle-supported.
- [ ] Add data quality, stale/disconnected states and restart recovery.
- [x] Add Vehicle Care read-only screen with explicit unavailable state until a trusted signal source is connected.
- [ ] Add live Vehicle Care signals only for individually verified read-only service/health sources.
- [ ] Verify each signal on the actual target vehicle with source, units, range and update rate.
- [ ] Keep ID8 as a separate validation target.

## Phase 5 — Learning and driver intelligence

- [x] Deterministic preference inference with minimum sample and confidence thresholds.
- [x] Manual preference priority and learning disable behavior.
- [ ] Add explainable evidence timeline and "why am I seeing this?" details.
- [ ] Add accept/reject/correct feedback for inferred habits.
- [ ] Add conflict detection and ask-before-learning behavior.
- [ ] Learn context patterns only from permissioned, high-quality signals.
- [ ] Add trip summaries and comfort/efficiency trends only where reliable signals exist.
- [ ] Avoid precise route retention by default and do not infer sensitive traits.

## Phase 6 — Scenario and comfort automation

- [x] Scenario definitions and guarded decision evaluator.
- [x] Suggestion-only preview with empty, unverified capability registry.
- [ ] Implement capability registry backed by trusted adapter verification.
- [ ] Add recommendation mode and explicit driver confirmation workflow.
- [ ] Add action request/result lifecycle, timeout, failure and unknown-result states.
- [ ] Validate one low-risk comfort capability at a time (if officially exposed).
- [ ] Add action audit, pause-all, per-scenario disable and recovery/rollback where possible.
- [ ] Enable automation only for individually verified, permissioned low-risk operations.
- [ ] Never automate steering, braking, propulsion, safety systems, ECU coding or programming.

## Phase 7 — Vehicle Care and Driving Experience

### Vehicle Care — забота об автомобиле
- [ ] Add maintenance/service overview using verified read-only sources.
- [ ] Add battery/charging, tire and warning summaries only when supported by a trusted source.
- [ ] Clearly separate informational insights from BMW diagnostic conclusions.
- [ ] Link critical warnings to the vehicle's official guidance / professional diagnosis.
- [x] Add owner-entered service-history records, clearly separated from diagnostic status.
- [x] Keep client input unable to claim a verified vehicle-health source.
- [ ] Do not clear faults, reset service counters or write module data.

### Driving Experience — ощущение автомобиля
- [x] Add a trip-summary domain model with source, timestamps, distance, quality and source provenance.
- [x] Persist trip summaries and derive distance, duration and average speed from verified valid trips only.
- [ ] Connect the read-only trip summary to verified trip and vehicle signals; the native screen currently shows unavailable metrics explicitly.
- [ ] Add smoothness and efficiency trends only where valid signals and defensible calculations exist.
- [ ] Explain documented drive-mode behavior and store owner-selected preferred modes as preferences, not vehicle commands.
- [x] Add a glanceable MGU Driving Experience overview with a truthful no-data state.
- [ ] Add parked-only detailed trip history after signal and MGU lifecycle validation.
- [ ] Avoid unsafe driving scores, competitive rankings, route retention by default and recommendations that encourage risky behavior.
- [ ] Test with synthetic fixtures first, then validate each signal and calculation on the target G20 ID7.

## Phase 8 — Validation, performance and release

- [ ] Complete all unit, API, integration and UI preview tests.
- [ ] Review all preview screenshots for visual quality and readability.
- [ ] Validate package with genuine SDK, not a placeholder.
- [ ] Validate install, update, persistence, offline mode, restart and rollback on G20 ID7.
- [ ] Validate each live signal and approved action on the actual vehicle.
- [ ] Test ID8 separately before claiming ID8 support.
- [ ] Complete security, privacy, threat-model and data-retention review.
- [ ] Verify package size, memory, CPU and runtime stability.
- [ ] Publish accurate release notes and installation/rollback guide.
- [ ] Keep PR draft and do not merge to main or install an unvalidated build without owner approval.

## Release gates

- No critical vehicle-control, ECU coding or programming actions.
- No action executes from simulated, stale, invalid or unverified inputs.
- Unknown motion state blocks stationary-only actions.
- Manual preferences override inferred preferences.
- Owner can pause automation, inspect history, export data and delete learned data.
- Every action has a traceable decision and adapter-confirmed result.
- Every advertised feature has vehicle-specific compatibility evidence or is explicitly labelled unknown/unavailable.
- MGU package and target-car behavior are tested before claiming installation readiness.
