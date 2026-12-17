# BMW MGU Apps

Private workspace for custom applications for BMW MGU / iDrive.

## Projects

### DriveMind
An intelligent companion for BMW vehicles. DriveMind combines vehicle telemetry, maintenance history, driver preferences and contextual recommendations into one carefully scoped experience.

**Initial target:** BMW G20 330i xDrive (2022), MGU / iDrive 7.

Project documentation and starter implementation: [apps/drivemind](apps/drivemind/README.md).

## Repository principles

- Treat vehicle signals as read-only unless a future feature is explicitly designed, reviewed and proven safe.
- Never claim a diagnosis from a single sensor or an unverified data source.
- Clearly identify the source, timestamp, units and freshness of every vehicle measurement.
- Keep the in-car UI glanceable; detailed configuration belongs in a companion interface.
- Do not assume that MGU apps can access arbitrary vehicle buses or private BMW APIs.

See each application directory for its architecture, setup and roadmap.
