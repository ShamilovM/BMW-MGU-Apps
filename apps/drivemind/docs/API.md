# DriveMind Core API v1

The API defaults to http://127.0.0.1:3100 and loopback-only access. When DRIVEMIND_API_TOKEN is configured, every /api/* endpoint requires Authorization: Bearer <token>; /health remains available for health checks. Token comparison uses a constant-time byte comparison.

To bind Core to a non-loopback interface, set HOST and provide DRIVEMIND_API_TOKEN with at least 32 characters. Startup fails closed if a non-loopback host is configured without a sufficiently long token. Keep the token secret; do not commit it, put it in the MGU manifest, or expose Core directly to the public internet. Use a trusted TLS-terminating reverse proxy and firewall before any remote connection.

The MGU runtime's secure secret storage, TLS/network permissions and lifecycle behavior have not yet been verified against the genuine BMW SDK. Therefore the native app is not connected to this API yet. Do not copy the token into main.js or app.json.

## Driver profile

- `GET /api/v1/vehicles/:vehicleId/driver-profile` — read profile.
- `PUT /api/v1/vehicles/:vehicleId/driver-profile` — replace profile settings and preferences.

The profile includes `learningEnabled`, `automaticExecutionEnabled`, and explicit/inferred preferences. Manual preferences take precedence during learning.

## Preference learning

- `POST /api/v1/vehicles/:vehicleId/preference-signals`

Request:

```json
{
  "signals": [
    {
      "vehicleId": "g20-primary",
      "key": "cabin_temperature",
      "category": "climate",
      "value": 21,
      "observedAt": "2026-12-17T08:00:00.000Z",
      "context": "climate_change",
      "explicit": false
    }
  ]
}
```

The service stores signals only while learning is enabled. It infers a preference after at least three consistent passive observations in the rolling seven-day window, with confidence of at least 0.60. Explicit signals are excluded from passive learning.

- `DELETE /api/v1/vehicles/:vehicleId/learning-data` — deletes stored learning signals and inferred preferences; manual preferences are retained.

## Scenarios

- `GET /api/v1/vehicles/:vehicleId/scenarios` — list scenarios.
- `PUT /api/v1/vehicles/:vehicleId/scenarios` — replace scenario definitions.
- `POST /api/v1/vehicles/:vehicleId/scenarios/:scenarioId/preview` — evaluate one scenario without executing actions.

Preview request:

```json
{
  "trigger": "usual_departure",
  "vehicleMotion": "unknown"
}
```

The preview endpoint does not accept capability claims from clients. Until a trusted adapter populates a capability registry, its internal registry is empty and actions remain suggestions. No vehicle commands are sent by this endpoint.

## Existing vehicle-data endpoints

- `GET /api/v1/vehicles`
- `GET /api/v1/vehicles/:vehicleId`
- `POST /api/v1/observations`
- `GET /api/v1/vehicles/:vehicleId/observations`
- `GET /api/v1/vehicles/:vehicleId/insights`
- `POST /api/v1/demo/seed/:vehicleId`

Demo observations are explicitly marked `simulated` and cannot authorize automation.

## Platform compatibility

- `GET /api/v1/platform-compatibility` — declared MGU platform profiles (ID7 and ID8), their validation status and currently available capabilities.
- `GET /api/v1/vehicles/:vehicleId/compatibility` — resolves the vehicle's `headUnit` label to ID7, ID8 or unknown. This is a conservative label parser, not hardware attestation.

ID7 and ID8 are declared Store targets. Neither platform is marked vehicle-validated, and the capability list is intentionally empty until a trusted adapter verifies each signal/action on a specific vehicle and software version. Unknown platforms fail closed.

## Vehicle DNA (read-only catalogue)

- `GET /api/v1/vehicles/:vehicleId/features` — returns the vehicle-specific feature catalogue, evidence, dependencies and verification status.

New catalog entries start as `unknown`. Confirmed statuses require explicit evidence and provenance in the domain schema. The API does not expose a client-controlled capability registration endpoint: an app client cannot self-assert that an equipment item or vehicle command is verified. This catalogue is informational and does not perform coding or activate vehicle functions.

The local JsonStore format is v4. Existing v1, v2 and v3 data is migrated on startup; vehicle observations, driver profiles, preference signals, scenarios and existing Vehicle DNA entries are preserved. New vehicles receive the appropriate starter catalogues.

## Comfort DNA profiles

- `GET /api/v1/vehicles/:vehicleId/comfort-profiles` — returns six local starter profiles: morning, evening, commute, long trip, seasonal and custom.
- `PUT /api/v1/vehicles/:vehicleId/comfort-profiles` — validates and saves the owner's profile preferences.
- `POST /api/v1/vehicles/:vehicleId/comfort-profiles/:profileId/activate` — selects one enabled preference profile; this does not execute vehicle commands.

Only one profile may be active per vehicle. Disabled profiles cannot be active. Setting availability is explicit: `manual_only`, `vehicle_verified`, `recommendation_only`, `unavailable` or `unknown`. Until a trusted vehicle adapter is implemented, API writes claiming `vehicle_verified` are rejected with HTTP 409. Profile activation only changes the locally stored preference selection and never actuates the vehicle.

The local JsonStore format is v4. Migrations from v1, v2 and v3 preserve existing data and initialize six default Comfort DNA profiles for each stored vehicle.
