# DriveMind roadmap

## Phase 0 — Product and technical foundation

- [x] Define target vehicle and initial product boundaries.
- [x] Define source-aware observation contract.
- [x] Define read-only MVP and safety constraints.
- [ ] Confirm local development environment and preferred deployment.
- [ ] Confirm actual MGU app runtime, packaging and installation path.

## Phase 1 — Local MVP

- [x] TypeScript service skeleton.
- [x] Validated telemetry ingestion endpoint.
- [x] Local JSON persistence for vehicles and observations.
- [x] Demo data generator with explicit simulated-data labelling.
- [x] Vehicle status and history endpoints.
- [x] Initial explainable rules for missing, stale, invalid-time and simulated data.
- [x] Minimal Russian companion dashboard.
- [ ] Run build, typecheck and unit tests in the local development environment.

## Phase 2 — Real data sources

- [ ] Document supported OBD adapter and transport.
- [ ] Test signal availability on the target G20.
- [ ] Record source quality, sample rate and failure behavior.
- [ ] Compare readings against a trusted diagnostic reference.
- [ ] Add adapter only after signal mapping is verified.

## Phase 3 — Personalization

- [ ] Explicit driver preferences.
- [ ] User-defined reminders and thresholds.
- [ ] Contextual summaries based on trip and maintenance history.
- [ ] Explainable recommendations with rule versions.

## Phase 4 — BMW MGU client

- [ ] Verify supported app framework and deployment mechanism for MGU ID7.
- [ ] Design compact home/status screen for the actual display.
- [ ] Implement secure pairing with companion service.
- [ ] Graceful offline and disconnected states.
- [ ] Validate interaction while stationary and driving restrictions.

## Release criteria

- API schema and examples are documented.
- Simulated data is visibly labelled.
- Every insight shows evidence and data freshness.
- No unsupported diagnosis or fabricated vehicle reading.
- No vehicle write/control path in MVP.
