# DriveMind Core API v1

The API currently runs locally at `http://127.0.0.1:3100`. It has no authentication yet and must not be exposed to a LAN or the internet.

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
