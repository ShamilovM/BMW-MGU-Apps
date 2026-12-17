# DriveMind 0.5.1 — release notes

## Implemented
- Fixed the MGU Store build helper's invalid Python newline argument that stopped package generation.
- Added a regression test for the App Kit CommonJS helper patch.
- Replaced the placeholder local Core dashboard navigation with seven working sections: overview, vehicle/Vehicle DNA, Comfort DNA, Vehicle Care, Driving Experience, scenarios, and driver learning.
- Added Core-backed Comfort DNA profile activation and manual preference editing with optimistic revision conflict handling.
- Added Vehicle Care owner-entry create, update and delete controls in the dashboard.
- Added verified-trip history rendering and clearer no-data states.
- Added an in-memory Bearer token field for dashboard API access; the token is not persisted in browser storage.
- Added integration coverage for dashboard navigation and Core-backed sections.
- Added Cyrillic and Russian punctuation fallback to the native MGU text recorder; the offline preview verifies glyph rendering and all eleven screens.
- Fixed footer-note collisions on Vehicle DNA, Vehicle Care and Comfort DNA screens.
- Included the DejaVu-derived glyph attribution and license notice.

## Safety and limitations
- The dashboard and Core API do not send commands to the vehicle.
- MGU-native screens remain separate from the Core dashboard. MGU-to-Core transport is not enabled until secure credential storage, TLS permissions and runtime lifecycle are verified with the genuine BMW SDK.
- Real vehicle telemetry, trip ingestion, and target-car CBS validation remain unavailable.
- The package smoke build still uses a placeholder SDK; it does not prove BMW SDK or on-car compatibility.
- No ECU coding, programming, fault clearing, service reset or vehicle-control operation is implemented.

## Validation
- CI for the latest source revision must pass before treating it as source-validated. The CI pipeline includes Python builder tests, Cyrillic recorder probe, eleven-screen offline preview, TypeScript checks, unit/API/integration tests, production build and npm audit.
- BMW G20 ID7 installation and hardware validation remain outstanding.
