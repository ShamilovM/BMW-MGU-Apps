# DriveMind roadmap

## Phase 0 — Product and safety foundation

- [x] Define standalone BMW MGU application.
- [x] Select maximum automation as the owner autonomy level.
- [x] Define source-aware observation contract.
- [x] Define guarded action policy and fail-closed behavior.
- [x] Add driver profile and preference schemas.
- [x] Add deterministic preference inference and scenario decision engine.
- [x] Add tests for minimum samples, manual preference priority, verified capability and unknown motion state.
- [x] Add native MGU navigation for Profile, Scenarios, Learning and Automation.
- [ ] Complete threat model and privacy/retention review.

## Phase 1 — Core personalization

- [x] Persist driver profiles, preference signals and scenarios in JsonStore v2.
- [x] Migrate existing JsonStore v1 data without losing observations.
- [x] Add profile read/write and preference-signal ingestion endpoints.
- [x] Add owner learning toggle and delete-learning-data endpoint.
- [x] Add scenario read/write and suggestion-only preview endpoints.
- [ ] Add automation audit log and action-result lifecycle.
- [ ] Add explicit profile export.
- [ ] Add context scheduling based on owner-approved time windows.

## Phase 2 — MGU user experience

- [x] Replace telemetry-first navigation with Profile, Scenarios, Learning, Automation and Settings screens.
- [ ] Connect MGU screens to Core through a verified transport.
- [ ] Show active automation state and recent scenario decisions.
- [ ] Show confidence and evidence for inferred habits.
- [ ] Add per-scenario pause, disable and manual override.
- [ ] Verify native MGU interaction restrictions and package build.

## Phase 3 — Real data and action adapters

- [ ] Inventory actual MGU ID7 and G20 signals and permissions.
- [ ] Verify climate, media, navigation and comfort action interfaces individually.
- [ ] Implement capability registry backed by adapter verification.
- [ ] Keep unverified capabilities suggestion-only.
- [ ] Test safe behavior on adapter disconnect, stale data and unknown vehicle motion.
- [ ] Validate every action on the actual vehicle before enabling it.

## Phase 4 — Controlled rollout

- [ ] Start with recommendation-only scenarios.
- [ ] Enable automatic execution only for individually verified low-risk capabilities.
- [ ] Record adapter-confirmed outcomes and provide rollback/disable controls.
- [ ] Validate offline behavior, restart recovery and audit integrity.

## Release gates

- No critical vehicle-control, ECU coding or programming actions.
- No action executes from simulated, stale, invalid or unverified inputs.
- Unknown motion state blocks stationary-only actions.
- Manual preferences override inferred preferences.
- Owner can pause automation and delete learned profile data.
- Every action has a traceable decision and adapter-confirmed result.
- MGU package and target-car behavior are tested before claiming installation readiness.
