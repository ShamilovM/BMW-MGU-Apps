# BMW MGU Apps

A modular application platform for **BMW MGU / iDrive 7**, initially targeting a **2022 BMW G20 330i xDrive (USA)**.

The repository now targets the community-documented native BMW OAP/RHMI application model for MGU ID7: Node.js 8-compatible app code, manifest-generated HMI screens/settings, and isolated platform adapters. This is an unofficial engineering baseline, not an official BMW SDK specification; the exact runtime and SDK still need confirmation on the target vehicle.

## Applications

### DriveMedia

A multimedia application concept for video services, media library, and playback.

Planned provider support to investigate individually:

- YouTube
- Rutube
- VK Video
- Media Station X
- ZONA

The intended experience includes a unified provider catalog, service launch, local media library where permitted by the runtime, playback controls where supported, favorites, history, and a comprehensive personalization center for interface language, subtitles, video quality, audio, playback, appearance, accounts, library, network/cache and accessibility. See [DriveMedia specification](docs/DRIVEMEDIA_SPEC.md). An additional feasibility item is optional video output to the digital instrument cluster, strictly while parked (transmission in P and confirmed zero speed) and only through an OEM-supported interface. No user setting will enable driver-visible video while the vehicle is moving; the motion response can be configured to pause or continue audio-only only where that behavior is verified. If the required interface or reliable safety-state signals are unavailable, this feature will be marked unsupported.

**Important:** this is a development target, not a claim that all providers currently work on MGU. Some services may only be launchable in their own supported web experience or through an official handoff; unified in-app playback depends on runtime, authentication, codec, DRM, and provider restrictions. No scraping or access-control circumvention is in scope.

### Planned platform applications

- **Diagnostics** — read-only vehicle information from verified, authorized sources.
- **Cluster** — auxiliary views and widgets, subject to confirmed platform capabilities.
- **Comfort** — convenience features limited to documented and authorized interfaces.

## Architecture

The selected direction is a **native-first hybrid architecture**:

1. CommonJS domain/core code compatible with the MGU's legacy Node.js runtime.
2. Native RHMI screens and settings generated from the app manifest.
3. Thin adapters for verified BMW OAP and renderer capabilities.
4. Optional companion/backend services where provider policies or media processing require them.

The browser/WebView route is not assumed. BMW's proprietary OAP SDK must be extracted locally from the owner's own head unit and is never committed to this repository.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Authentication design](docs/AUTHENTICATION.md)
- [Security model](docs/SECURITY.md)
- [Proposed API](docs/API.md)
- [Roadmap](docs/ROADMAP.md)
- [DriveMedia product and settings specification](docs/DRIVEMEDIA_SPEC.md)
- [Provider compatibility matrix](docs/PROVIDER_COMPATIBILITY.md)
- [MGU runtime research](docs/MGU_RUNTIME_RESEARCH.md)
- [Development status](docs/DEVELOPMENT_STATUS.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
- [Build instructions](apps/drivemedia/README.md)
- [MGU Store staging installation](docs/INSTALLATION.md)

## Current status

**Native foundation started.** The repository now contains the first DriveMedia MGU app manifest/shell, provider capability registry, settings model, parked-only video gate, unit tests and a pinned build-tool bootstrap. Provider playback, cluster renderer integration and exact target-car compatibility are not yet implemented or verified. See [development status](docs/DEVELOPMENT_STATUS.md) and [runtime research](docs/MGU_RUNTIME_RESEARCH.md).

## Target vehicle

- BMW G20 330i xDrive
- Model year: 2022
- Market: USA
- Head unit: MGU / iDrive 7

## Development principles

- Verify capabilities before selecting frameworks or implementing integrations.
- Prefer official APIs, supported embeds, browser experiences, or official handoff.
- Never embed private credentials or long-lived secrets in client builds.
- Never bypass BMW safety interlocks or interfere with OEM cluster warnings, telltales, or driver information.
- Treat vehicle data as read-only by default.
- Respect provider terms, copyright, regional availability, and vehicle safety constraints.
