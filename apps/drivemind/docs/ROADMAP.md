# DriveMind roadmap

## Phase 0 — Product and safety foundation

- [x] Define standalone BMW MGU application.
- [x] Select maximum automation as the owner autonomy level.
- [x] Define source-aware observation contract.
- [x] Define guarded action policy and fail-closed behavior.
- [x] Add initial driver profile and preference schemas.
- [x] Add deterministic preference inference and scenario decision engine.
- [x] Add unit tests for minimum samples, manual preference priority, verified capability and unknown motion state.
- [ ] Complete threat model and privacy/retention review.

## Phase 1 — Core personalization

- [ ] Persist driver profiles and preference signals in JsonStore.
- [ ] Add profile, preferences and learning-control API endpoints.
- [ ] Add scenario definitions, enable/disable and owner editing endpoints.
- [ ] Add scenario decision preview endpoint with explainable reasons.
- [ ] Add automation audit log and action-result lifecycle.
- [ ] Add explicit export and delete controls for profile and learning data.
- [ ] Add context scheduling based on user-approved time windows.

## Phase 2 — MGU user experience

- [ ] Replace telemetry-first navigation with Home, Driver Profile, Scenarios, Learning and Settings.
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
