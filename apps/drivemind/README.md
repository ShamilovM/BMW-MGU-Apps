# DriveMind

**DriveMind is a context-aware companion for BMW owners.** It turns vehicle data and ownership history into understandable status, trends and timely recommendations.

The first release establishes a reliable vehicle profile, accepts explicitly configured data sources, records observations, and presents explainable insights. MGU integration is a later adapter, subject to the actual capabilities and permissions of the target head unit.

## Product goals

1. Give the driver one clear view of vehicle health and recent changes.
2. Keep a verifiable history of observations, maintenance and user notes.
3. Explain every recommendation using its source data and freshness.
4. Learn preferences only with explicit user control.
5. Provide an in-car experience that can be understood at a glance.

## Initial target

- Vehicle: BMW G20 330i xDrive, model year 2022.
- Head unit: MGU, iDrive 7.
- Initial language: Russian, with localization-ready message keys.
- Companion/backend: independent service that can run and be tested without access to the car.
- Vehicle data: adapter-based; no assumption that MGU exposes unrestricted telemetry.

## MVP scope

### Included

- Vehicle profile and configurable units.
- Telemetry ingestion API with schema validation.
- Timestamped observations with source and quality metadata.
- Event history and user-maintained service records.
- Rule-based insights with evidence, severity and confidence.
- Health dashboard API and a minimal web companion.
- Demo mode with clearly marked synthetic data.

### Deferred

- Direct vehicle-bus access and control. MGU-specific capabilities are documented separately and are not assumed until verified on the target head unit.
- Remote commands, coding and ECU programming.
- Predictive failure probability until supported by validated datasets.
- Cloud accounts, multi-vehicle sharing and commercial integrations.

## Architecture

```text
Vehicle / OBD adapter / manual entries / demo generator
                         |
                         v
                 Ingestion API
                         |
              validation + provenance
                         |
                         v
              Telemetry & event store
                         |
                Insight rule engine
                         |
              REST API / companion UI
                         |
               Future MGU client
```

The backend owns normalization, history and insight generation. Input adapters are replaceable and each reading preserves its origin. The optional MGU client is a presentation-only layer with its own narrow interface contract. It does not import DriveMedia and must degrade gracefully when a data source or HMI capability is unavailable. See [MGU interface capability matrix](docs/MGU_INTERFACE.md).

## Data contract

Each observation includes `vehicleId`, `metric`, `value`, `unit`, `observedAt` (ISO 8601), `source`, and `quality`. The system must never silently treat an estimated or stale reading as live measured data.

## Safety and trust

- MVP is monitoring and information only.
- No write commands to vehicle ECUs, CAN bus or head-unit configuration.
- No safety-critical driving instructions.
- Insights are advisory and show the evidence that triggered them.
- Unknown values remain unknown; do not fabricate defaults.
- Vehicle identifiers and location history are sensitive and must not be logged unnecessarily.
- Demo readings are visibly marked as simulated.

## Suggested technology

- TypeScript and Node.js for the service.
- Fastify for the HTTP API.
- Zod for request validation.
- SQLite for the first local development iteration; PostgreSQL can replace it when multi-user/cloud needs are defined.
- React for a companion dashboard.
- Docker only when deployment requirements are known.

## Development

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

The API binds to `127.0.0.1:3100` by default. Local data is stored in `data/drivemind.json`; set `DRIVEMIND_DATA_FILE` to change the path.

Useful endpoints:

- `GET /` — Russian companion dashboard
- `GET /health`
- `GET /api/v1/vehicles`
- `GET /api/v1/vehicles/:vehicleId/observations`
- `GET /api/v1/vehicles/:vehicleId/insights`
- `POST /api/v1/observations`
- `POST /api/v1/demo/seed/:vehicleId`

Seed demo readings with:

```bash
curl -X POST http://127.0.0.1:3100/api/v1/demo/seed/g20-primary
```

Demo readings are synthetic and are always labelled `source=demo`, `quality=simulated`.

Run checks with `npm run typecheck`, `npm test`, and `npm run build`.

See [docs/ROADMAP.md](docs/ROADMAP.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

DriveMind is the working product name. Trademark and package-name availability have not yet been checked.
