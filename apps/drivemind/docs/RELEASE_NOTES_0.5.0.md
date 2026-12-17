## DriveMind 0.5.0 — release notes

## Implemented

- Added Vehicle Care owner service-history records with create, read, update and delete API operations.
- Added JsonStore v6 migration from v1-v5 while preserving existing vehicle, driver, learning, scenario, Vehicle DNA and Comfort DNA data.
- Added Driving Experience trip-summary schema, persistence and derived distance, duration and average-speed overview.
- Driving metrics use only trips marked quality=valid from verified_vehicle_adapter; simulated, estimated, stale, invalid and future-dated trips are excluded.
- Added native MGU Vehicle Care and Driving Experience screens and navigation.
- Added an opt-in BMW CBS read-only probe (service list and next-service summary); it is disabled by default and explicitly unverified on the target G20.
- Extended offline MGU preview coverage to all eleven screens.
- Made the CI package check derive archive names from the MGU manifest version.
- Upgraded the direct Zod dependency to patched 4.6.7; the npm audit reports zero vulnerabilities.
- Added domain, storage, migration and HTTP integration tests for the new modules.

## Explicit limitations

- The MGU UI is not yet connected to Core API. Vehicle Care manual records are available through Core API, not yet through native MGU editing controls.
- No live battery, tire, maintenance, warning or diagnostic signals are connected.
- No real trip source or vehicle telemetry adapter is connected. Driving Experience therefore correctly shows no data.
- CI builds with a placeholder SDK. This does not prove BMW SDK, MGU Store or target-car compatibility.
- No installation on the target BMW G20 has been performed or authorized.
- No ECU coding, programming, fault clearing, service counter reset or vehicle-control command is implemented.

## Validation

CI passed on 2026-12-17: 71/71 tests, typecheck, production build, MGU package smoke build with placeholder SDK, eleven-screen offline preview and npm audit (0 vulnerabilities). Passing CI proves source-level checks, tests, package smoke build and offline UI rendering only. Hardware validation must be completed and recorded separately in DEVICE_VALIDATION.md.
