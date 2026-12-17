# BMW MGU Apps

Private workspace for independent applications targeting BMW MGU / iDrive.

## Independent projects

### DriveMedia — native multimedia client

DriveMedia is a standalone MGU multimedia application with provider-specific experiences for YouTube, Rutube, VK Видео, Media Station X and ZONA. It owns its HMI, provider adapters, media session and playback integration.

- Source: `apps/drivemedia/`
- Specification: `docs/DRIVEMEDIA_SPEC.md`
- Dedicated development branch: `feature/drivemedia-runtime-foundation`

### DriveMind — vehicle intelligence companion

DriveMind is a separate native BMW MGU application, installed independently through MGU Store. It owns its MGU application manifest and entry point, vehicle telemetry, event history, maintenance records and insight rules. Its optional Core service is independent of DriveMedia.

- Source: `apps/drivemind/`
- Architecture: `apps/drivemind/docs/ARCHITECTURE.md`
- Dedicated development branch: `feature/drivemind-foundation`

## Separation rules

- DriveMedia and DriveMind have independent application IDs, manifests, build pipelines, runtime dependencies, release versions and product roadmaps.
- DriveMedia does not import DriveMind code or telemetry storage.
- DriveMind does not import DriveMedia provider, playback or account modules.
- Shared code may be introduced only through a separately versioned neutral package with explicit ownership and tests.
- No project may assume unrestricted access to BMW private APIs, CAN, ECU, coding or programming interfaces.
- MGU-facing components must use capabilities verified on the target head unit and fail closed when a capability is absent.
- Vehicle measurements must preserve source, timestamp, units and quality. Unknown values remain unknown.

See each application's README for scope and setup.
