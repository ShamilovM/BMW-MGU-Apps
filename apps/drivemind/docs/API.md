# DriveMind Core API v1

The API defaults to http://127.0.0.1:3100 and loopback-only access. When DRIVEMIND_API_TOKEN is configured, every /api/* endpoint requires Authorization: Bearer <token>; /health remains available for health checks. Token comparison uses a constant-time byte comparison.

To bind Core to a non-loopback interface, set HOST and provide DRIVEMIND_API_TOKEN with at least 32 characters. Startup fails closed if a non-loopback host is configured without a sufficiently long token. Keep the token secret; do not commit it, put it in the MGU manifest, or expose Core directly to the public internet. Use a trusted TLS-terminating reverse proxy and firewall before any remote connection.

The MGU runtime's secure secret storage, TLS/network permissions and lifecycle behavior have not yet been verified against the genuine BMW SDK. Therefore the native app is not connected to this API yet. Do not copy the token into main.js or app.json.

## Local Core dashboard

Open `http://127.0.0.1:3100` in a browser while Core is running. The dashboard reads the same local API and exposes overview, vehicle compatibility and feature catalogue, Comfort DNA profile activation and manual preference editing, Vehicle Care record CRUD, Driving Experience overview, scenarios and learning data. If `DRIVEMIND_API_TOKEN` is configured, enter it in the dashboard token field. It is held in page memory only and is not persisted in browser storage. The dashboard does not send vehicle commands.

## Owner data export

- `GET /api/v1/vehicles/:vehicleId/export` — downloads a JSON snapshot for the selected vehicle.

The export includes the vehicle profile, driver profile, preference signals, observations, scenarios, Vehicle DNA catalogue, Comfort DNA profiles and revision, owner-entered Vehicle Care records, and stored trip summaries. It includes an export timestamp and schema version. The response sets `Cache-Control: no-store` and an attachment filename. Treat the downloaded file as personal data: store it securely and delete it when no longer needed. Export is read-only and does not change or delete Core data. If a bearer token is configured, this route requires it like every other `/api/*` route.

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

## Vehicle identity and capability status

- `GET /api/v1/vehicles/:vehicleId/identity` — returns the identity record, provenance, inferred HMI label, per-status capability counts and adapter state.
- Owner-entered profile data is returned with `status: "reference"` and `source: "owner_profile"`; it is not hardware identification.
- A missing profile returns HTTP 404. The public response does not include a VIN.
- The current adapter state is explicitly disconnected/unverified. A future `verified` identity requires a verified adapter, evidence and observation timestamp; conflicting fields are rejected.
- Capability counts summarize the existing catalogue. A count is not proof that the corresponding capability works.

## Platform compatibility

- `GET /api/v1/platform-compatibility` — platform profiles. The current Store catalogue declares ID7 only; ID8 is listed as not Store-eligible and not vehicle-validated.
- `GET /api/v1/vehicles/:vehicleId/compatibility` — resolves the vehicle's `headUnit` label to ID7, ID8 or unknown. This is a conservative label parser, not hardware attestation.

ID7 is the only declared Store target. ID8 is recognized for diagnostics but is not Store-eligible. No platform is marked vehicle-validated, and the capability list is intentionally empty until a trusted adapter verifies each signal/action on a specific vehicle and software version. Unknown platforms fail closed.

## Vehicle DNA (read-only catalogue)

- `GET /api/v1/vehicles/:vehicleId/features` — returns the vehicle-specific feature catalogue, evidence, dependencies and verification status.

New catalog entries start as `unknown`. Every non-unknown status, including `unsupported` and `requires_hardware`, requires explicit evidence and provenance. Read/write verification requires a verified adapter source. The API does not expose a client-controlled capability registration endpoint: an app client cannot self-assert that an equipment item or vehicle command is verified. This catalogue is informational and does not perform coding or activate vehicle functions.

The local JsonStore format is v6. Existing v1-v5 data is migrated on startup; vehicle observations, driver profiles, preference signals, scenarios, Vehicle DNA, Comfort DNA, owner-entered Vehicle Care records and trip summaries are preserved. New collections are initialized empty for older stores.

## Comfort DNA profiles

- `GET /api/v1/vehicles/:vehicleId/comfort-profiles` — returns six local starter profiles and the current integer `revision`.
- `PUT /api/v1/vehicles/:vehicleId/comfort-profiles` — validates and saves the owner's profile preferences only when `expectedRevision` matches the current revision.
- `POST /api/v1/vehicles/:vehicleId/comfort-profiles/:profileId/activate` — selects one enabled preference profile only when the supplied `expectedRevision` matches; this does not execute vehicle commands.

Both write endpoints require an `expectedRevision` integer in the request body. A successful write increments the revision and returns it. A stale write returns HTTP 409 with `error: "comfort_profiles_conflict"`, `currentRevision` and the latest `profiles`; clients should reload those profiles and ask the owner to reconcile/reapply their change rather than blindly retrying. Revision comparison and replacement run inside the JsonStore write queue, so concurrent writes from this process cannot both win against the same revision.

Only one profile may be active per vehicle. Disabled profiles cannot be active. Setting availability is explicit: `manual_only`, `vehicle_verified`, `recommendation_only`, `unavailable` or `unknown`. Until a trusted vehicle adapter is implemented, API writes claiming `vehicle_verified` are rejected with HTTP 409. Profile activation only changes the locally stored preference selection and never actuates the vehicle.

The local JsonStore format is v6. Migrations from v1-v5 preserve existing data and initialize Vehicle Care and Driving Experience collections; migrations from v1-v4 also initialize revision tracking for each stored vehicle, and migrations from v1-v3 initialize six default Comfort DNA profiles.

## Vehicle Care — owner service history and read-only health

- `GET /api/v1/vehicles/:vehicleId/care` — list owner-entered service history and report whether live health signals are available.
- `POST /api/v1/vehicles/:vehicleId/care/records` — create an owner-entered maintenance, repair, inspection, tire, battery or other service-history record.
- `PUT /api/v1/vehicles/:vehicleId/care/records/:recordId` — update an existing owner-entered record.
- `DELETE /api/v1/vehicles/:vehicleId/care/records/:recordId` — delete an owner-entered record.

A record is explicitly tagged `source: "owner_entry"`. It is a historical note, not proof of current vehicle condition, service compliance, battery health, tire condition or a BMW diagnostic result. The API does not expose a client-write endpoint for live health signals. Such signals remain unavailable until an individually verified read-only adapter provides them.

Example request:

```json
{
  "category": "scheduled_service",
  "title": "Замена моторного масла",
  "performedAt": "2026-12-01T10:00:00.000Z",
  "odometerKm": 60000,
  "provider": "Service centre"
}
```

## Native MGU BMW CBS probe

The native MGU client has an experimental, opt-in read-only probe for `de.bmw.infotainment.KombiInterface_2`:
- `cbsDataServiceList: "rs"`
- `cbsDataSBA: "rs"`

The `vehicleCareCbsProbe` setting defaults to false. When enabled in the MGU app settings, the app subscribes to the two read/subscribe fields only; it does not call service-hint methods or any write/setter operation. Disabling the setting shuts down the proxy. The values are shown as BMW CBS data, with last-received time, not as an independent diagnosis. Availability and payload interpretation have not yet been verified on the target 2022 US G20. This native signal path does not currently synchronize records or signals to Core JsonStore.

## Driving Experience — verified trip summaries

- `GET /api/v1/vehicles/:vehicleId/driving-experience` — return stored trip summaries and a derived overview.

There is intentionally no public trip-ingestion endpoint. Trip summaries enter the store only through a future trusted adapter. A trip marked `quality: "valid"` must use `sourceType: "verified_vehicle_adapter"`; simulated, stale, invalid, estimated and future-dated trips do not contribute to distance, duration or average-speed metrics. The overview contains no driving score or behavior ranking. Precise route history is not collected by this model.
