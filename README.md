# BMW MGU Apps

A modular application platform for **BMW MGU / iDrive 7**, initially targeting a **2022 BMW G20 330i xDrive (USA)**.

The repository is being developed around a hybrid architecture: shared domain logic, a replaceable UI layer, verified platform adapters, and optional companion services. The actual MGU runtime, supported package format, installation route, APIs, and provider compatibility must be established through testing before implementation choices are treated as confirmed.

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

The selected direction is a **hybrid architecture**:

1. Shared TypeScript domain/core contracts where compatible.
2. Web UI only if the target MGU runtime is proven to support it.
3. Thin adapters for verified MGU capabilities.
4. Optional companion/backend services only where required.

The project does not assume that MGU exposes a public WebView bridge, plugin API, native SDK, or arbitrary app runtime.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Authentication design](docs/AUTHENTICATION.md)
- [Security model](docs/SECURITY.md)
- [Proposed API](docs/API.md)
- [Roadmap](docs/ROADMAP.md)
- [DriveMedia product and settings specification](docs/DRIVEMEDIA_SPEC.md)

## Current status

**Planning and platform investigation.** The next major milestone is Phase 0: identify the exact head-unit firmware/runtime, establish the legitimate installation and packaging route, and test the requested providers individually.

All architecture and API details that have not been verified on the target vehicle are proposals, not implemented or guaranteed capabilities.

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
