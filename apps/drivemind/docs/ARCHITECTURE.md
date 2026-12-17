# DriveMind architecture

## Components

| Component | Responsibility |
|---|---|
| Source adapters | Read from demo generator, approved OBD adapter, or manual entry |
| Ingestion API | Validate and normalize incoming observations |
| Observation store | Persist timestamped measurements and provenance |
| Insight engine | Apply deterministic, explainable rules |
| Query API | Return vehicle status, trends and events |
| Companion UI | Display information and collect owner preferences |
| MGU client (future) | Present a compact read-only view on the head unit |

## Boundaries

The service does not assume that the MGU application sandbox can read arbitrary CAN signals, access hidden BMW services, or run third-party code with elevated privileges. Every source adapter must document its transport, permissions, supported signals and failure modes.

Vehicle control and coding are outside MVP scope. Any future write-capable integration requires a separate threat model, safety review and explicit feature design.

## Observation lifecycle

1. An adapter receives or creates a reading.
2. The ingestion layer validates metric, unit, timestamp and source.
3. The service records provenance and quality.
4. The insight engine evaluates only observations that meet each rule's freshness and quality requirements.
5. API responses include evidence and a human-readable explanation.
6. The UI distinguishes live, delayed, estimated, simulated and unavailable values.

## First domain entities

- Vehicle: owner-defined vehicle profile.
- Observation: immutable timestamped measurement.
- VehicleEvent: notable event or user note.
- ServiceRecord: maintenance item and date/mileage.
- Insight: derived advisory with evidence and rule version.
- DriverPreference: explicit user-controlled preference.

## Reliability

- Reject malformed payloads.
- Use UTC ISO 8601 timestamps.
- Store units explicitly; normalize only through documented conversions.
- Avoid inferring missing values.
- Keep ingestion idempotency in mind for adapters that retry.
- Expose service health separately from vehicle health.
