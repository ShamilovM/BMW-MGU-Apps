# BMW MGU Apps

A modular application platform for BMW vehicles whose head units support the community MGU Store / OAP application runtime. Compatibility is selected by HMI family and verified runtime capabilities—not by vehicle model, model year, market or VIN.

DriveMedia's first native UI profile is MGU ID7, following the RideTube/OAP pattern. The codebase is being structured around HMI profiles so other MGU/app-installable head units can be added without making the G20 the product target. ID8 is recognized in the platform matrix but is not yet a qualified DriveMedia UI target. This is an unofficial community runtime, not an official BMW developer platform.

## Applications

### DriveMedia

DriveMedia is designed as a **native RideTube-style multi-provider media client**, not a browser or website launcher.

The home screen contains five native provider cards:
- YouTube
- Rutube
- VK Видео
- Media Station X
- ZONA

Each service receives its own catalogue, content model, account flow and playback integration. DriveMedia retains one native HMI shell and common playback controls/session; a service-owned playback surface is used only where the provider's integration rules require it. MSX is a JSON media-page runtime, and ZONA is handled through its documented MSX portal (`m.zona.ms`) rather than invented hidden APIs.

The local library is intended to support USB Mass Storage and, separately, USB-connected phones through MTP/PTP or a documented BMW media interface. Both are read-only sources. The same shared player should play supported local files.

RideTube is the architectural reference for the native HMI, provider/service IPC, bounded buffering, BMW audio and MGU video pipeline. Its GPL-3.0-or-later license and provider-specific implementation constraints are documented in [RideTube reference analysis](docs/RIDETUBE_REFERENCE_ANALYSIS.md). DriveMedia currently uses independently implemented contracts and does not copy RideTube source files.

**Important:** this is a development target, not a claim that the providers or USB media already work on every app-capable head unit. Provider terms, authorization, codecs, renderer/audio APIs and each HMI profile must be verified before an adapter is marked supported. No DRM circumvention, paywall bypass or unauthorized access-control circumvention is in scope.

The app also contains a fail-closed parked-only video safety gate. No user setting enables driver-visible video while the vehicle is moving.

### Planned platform applications

- **Diagnostics** — read-only vehicle information from verified, authorized sources.
- **Cluster** — auxiliary views and widgets, subject to confirmed OEM-supported interfaces.
- **Comfort** — convenience features limited to documented and authorized interfaces.

## Architecture

The selected direction is a **native OAP application plus car-side media service**:

1. CommonJS domain/core code compatible with the MGU's legacy Node.js runtime.
2. Native RHMI/canvas screens and settings generated from the app manifest.
3. Dedicated provider adapters and a normalized catalogue/playback contract.
4. One shared player and car-side media pipeline for online services and local media.
5. Read-only storage/media adapters for USB and phone sources, where the head unit exposes supported APIs.

The app does not open provider websites in a browser. BMW's proprietary OAP SDK must be extracted locally from the owner's own head unit and is never committed to this repository.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Authentication design](docs/AUTHENTICATION.md)
- [Security model](docs/SECURITY.md)
- [Proposed API](docs/API.md)
- [Roadmap](docs/ROADMAP.md)
- [DriveMedia native product specification](docs/DRIVEMEDIA_SPEC.md)
- [Provider compatibility matrix](docs/PROVIDER_COMPATIBILITY.md)
- [RideTube technical reference analysis](docs/RIDETUBE_REFERENCE_ANALYSIS.md)
- [MGU runtime research](docs/MGU_RUNTIME_RESEARCH.md)
- [Development status](docs/DEVELOPMENT_STATUS.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
- [Build instructions](apps/drivemedia/README.md)
- [MGU Store staging installation](docs/INSTALLATION.md)

## Current status

**Native foundation started.** The repository contains the DriveMedia MGU app manifest/shell, five-provider registry, provider-engine contract, initial MSX JSON parser, settings model, parked-only video gate, read-only media source contracts, unit tests and a pinned build-tool bootstrap. Provider adapters, common player/media service, USB discovery and compatibility across all supported HMI profiles are not yet implemented or verified. See [development status](docs/DEVELOPMENT_STATUS.md) and [runtime research](docs/MGU_RUNTIME_RESEARCH.md).

## Qualification bench

BMW G20 330i xDrive 2022 USA is one available test vehicle only. It is not a hard-coded product target or a limit on the supported vehicle range. Initial release compatibility is tied to MGU ID7/OAP resources and verified capabilities. Other app-installable HMI families get their own resources and compatibility qualification.

## Development principles

- Verify capabilities before implementing integrations.
- Prefer documented provider interfaces and authorized media access.
- Do not copy upstream source without reviewing its license obligations.
- Never embed private credentials or long-lived secrets in client builds.
- Never bypass BMW safety interlocks or interfere with OEM cluster warnings, telltales or driver information.
- Treat vehicle data and external storage as read-only by default.
- Respect provider terms, copyright, regional availability and vehicle safety constraints.
