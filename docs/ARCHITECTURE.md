# BMW MGU Apps Platform — Architecture

**Status:** Native-first hybrid architecture, implementation baseline started (v1.2)  
**Target vehicle:** BMW G20 330i xDrive, model year 2022, USA  
**Target head unit:** BMW MGU / iDrive 7  
**Repository:** `ShamilovM/BMW-MGU-Apps`

> Community MGU App Kit and MGU Store projects document a native BMW OAP/RHMI application path using a Node.js 8-compatible runtime and generated ID7 HMI resources. This is now the working implementation baseline. It is not an official BMW developer specification; the exact vehicle firmware, SDK, available interfaces, codecs, output targets and provider compatibility still require on-car verification.

## 1. Product vision

Build a family of modular applications that share a common platform:

- **DriveMedia:** unified media hub for video services, media library and playback. Requested services: YouTube, Rutube, VK Video, Media Station X and ZONA.
- **Diagnostics:** read-only diagnostic information from supported, authorized sources.
- **Cluster:** auxiliary instrument-style views and widgets, only where supported.
- **Comfort:** convenience features limited to documented and authorized interfaces.
- **Platform Core:** shared application contracts, configuration, logging, capability detection, UI primitives and optional connectivity.

Priorities: reliability, responsive UI, low resource use, clear integration boundaries, safe failure and reproducible builds.

## 2. Selected approach: hybrid architecture

The project will use a **hybrid architecture**:

1. **Shared CommonJS JavaScript domain/core layer**, kept compatible with the legacy Node.js runtime documented by the community MGU App Kit. PC-side tests and build tooling may use a modern Node.js version.
2. **Native RHMI shell plus integrated browser runtime.** RHMI supplies DriveMedia's native home, navigation and settings; a separately packaged Chromium engine is integrated as the in-app website renderer. A standalone Browser app or arbitrary WebView call is not a substitute for this runtime.
3. **Platform adapters** isolate the BMW OAP SDK, media playback, storage, network, lifecycle, vehicle signals and optional cluster renderer.
4. **Optional companion/backend services** handle provider-specific services or media processing only when permitted and technically required.

The native MGU shell is now the first implementation target. The BMW OAP SDK is proprietary and is not stored in this repository; build tooling must use an SDK extracted locally from the owner's own head unit. Exact SDK and firmware compatibility remains unverified until tested on the target G20.

## 3. Architectural principles

1. **Capability-driven, not assumption-driven.** Detect and document available capabilities; never call undocumented interfaces.
2. **Hybrid, with replaceable presentation.** Keep domain logic separate from the MGU-specific UI/runtime.
3. **Local-first.** Local media/library and core UI should work without an account or network where feasible.
4. **Least privilege.** Each app receives only permissions and data it needs.
5. **Read-only by default.** Vehicle data access is observational. Any write/control feature requires a separate safety review, verified API and explicit user action.
6. **No embedded secrets.** Never ship private API keys, signing keys, passwords or long-lived service credentials in client packages.
7. **Observable and recoverable.** Structured logs, bounded retries, timeouts, graceful degradation and safe defaults.

## 4. Logical component model

```text
+--------------------------------------------------------------+
|                       BMW MGU Runtime                        |
|  +-------------------+ +----------------+ +----------------+ |
|  | DriveMedia         | | Diagnostics    | | Cluster        | |
|  | (DriveMedia)        | | App            | | App            | |
|  +---------+---------+ +-------+--------+ +--------+-------+ |
|            |                   |                   |         |
|  +---------+-------------------+-------------------+-------+ |
|  |                 Shared Platform Core                    | |
|  | Domain models | App lifecycle | Config | Logging         | |
|  | Capability registry | UI contracts | Error handling     | |
|  +-----------------------------+----------------------------+ |
|                                |                              |
|  +-----------------------------+----------------------------+ |
|  |                 Presentation / Runtime Layer             | |
|  | Native RHMI screens/widgets   | MGU-specific OAP shell    | |
|  +-----------------------------+----------------------------+ |
|                                |                              |
|  +-----------------------------+----------------------------+ |
|  |                    Adapter Layer                          | |
|  | Media | Browser/Web content | Storage | Network | Vehicle  | |
|  +-----------------------------+----------------------------+ |
+--------------------------------|-----------------------------+
                                 |
                    Optional companion/backend
                                 |
  +------------------------------+-----------------------------+
  | API gateway | Auth | Catalog | Update metadata | Sync       |
  +------------------------------------------------------------+
```

The diagram is logical. It does not imply that arbitrary apps can run as native processes or that every adapter exists today.

## 5. Component responsibilities

### Platform Core
- App lifecycle contracts and shared startup/shutdown behavior.
- Typed configuration with schema versioning and safe defaults.
- Structured logging with redaction of tokens, identifiers and personal data.
- Capability registry: runtime, codecs, storage, network, browser features and vehicle data interfaces.
- Shared error taxonomy and user-facing error mapping.
- Feature flags to disable unsupported or unstable features.

### Presentation layer
- Shared design system, navigation, focus handling and remote-control/rotary-input behavior where supported.
- UI components must remain usable on the MGU display and must not depend on touch-only gestures.
- Keep presentation separate from service-specific integration logic.

### Adapter layer
All platform-specific APIs are isolated behind interfaces:
- `IMediaPlaybackAdapter`
- `IWebContentAdapter`
- `IMediaLibraryAdapter`
- `IVehicleDataAdapter`
- `IClusterDisplayAdapter` (optional; OEM-supported interface only, parked-only video mode)
- `IUserPreferencesRepository` (versioned DriveMedia settings, local persistence and optional opt-in sync)
- `IPlaybackPolicy` (provider capabilities and mandatory driving-safety rules)
- `IKeyValueStorage`
- `INetworkClient`
- `IPlatformCapabilities`

An adapter must report unsupported operations explicitly; it must not silently emulate unavailable vehicle or platform functions.

### Optional backend
Only needed for account-based sync, remote catalog, update metadata or cross-device preferences. The platform must remain useful without it.

## 6. DriveMedia product scope

DriveMedia is the first application vertical slice. Its intended scope:

- One integrated Chromium browser shell with address bar, tabs, back/forward/reload, bookmarks, history and one shared profile/session.
- Full top-level websites for **YouTube, Rutube, VK Video, Media Station X and ZONA**, all rendered inside DriveMedia; provider sites own their login, catalogue/search UI and players.
- A local media library with separate read-only USB Mass Storage and USB-connected phone MTP/PTP/OEM media-provider adapters.
- A common local-media playback path, where a verified decoder, renderer and BMW audio route exist.
- **Optional video output to the digital instrument cluster**, subject to a verified, OEM-supported display interface and strict parked-only operation.
- Favorites, recent items and user preferences, stored locally by default.
- A comprehensive Settings center for language, subtitles, video quality/resolution, audio, playback, appearance, library, network/cache, accounts, accessibility and driving-safety behavior.
- Provider-aware settings: display only controls supported by the active provider and playback route.
- Clear service availability and error states.

### Provider integration strategy

All five services use **the same browser runtime and top-level website navigation**. A provider tile calls the DriveMedia Browser Platform's `navigate(url)` operation; it does not call a service API, create an iframe or launch another app.

- YouTube: `https://www.youtube.com/`
- Rutube: `https://rutube.ru/`
- VK Video: `https://vkvideo.ru/`
- Media Station X: `https://msx.benzac.de/`
- ZONA: `https://w1.zona.im/`

The provider's own website controls its home, search, authentication and playback. MSX may require a configured Start Parameter/JSON portal; its blank start page is not a DriveMedia malfunction. ZONA's MSX route `m.zona.ms` is an alternative web hand-off.

The current candidate browser runtime is based on the community MGU Browser project. Its private backend accepts a registered frontend UID and private IPC client; it is not an arbitrary app-to-app WebView service. DriveMedia must port/fork the frontend/runtime or implement a documented authenticated IPC contract explicitly granting DriveMedia access. The details and candidate source revision are in [DRIVEMEDIA_BROWSER_PLATFORM.md](DRIVEMEDIA_BROWSER_PLATFORM.md).

No per-provider API key or custom embed implementation is required for ordinary website use. Provider API/iframe prototypes have been removed from the core product path. No DRM circumvention, paywall bypass, credential harvesting or stream scraping is allowed.

### Local USB media sources

DriveMedia has two separate read-only sources:
- **USB Mass Storage:** enumerate only through an authorized MGU/OEM storage or media API; do not assume any mount directory.
- **USB Phone:** use a separately verified Android MTP/PTP adapter or documented BMW/iPhone media-provider interface. A phone is not a USB flash disk.

The initial source/metadata contract is implemented in [media-sources.js](../apps/drivemedia/media-sources.js); actual device discovery, file opening and playback require a tested MGU adapter. See [DRIVEMEDIA_SPEC.md](DRIVEMEDIA_SPEC.md) and [DRIVEMEDIA_BROWSER_PLATFORM.md](DRIVEMEDIA_BROWSER_PLATFORM.md).

### Settings and personalization

DriveMedia has a dedicated settings center described in [DRIVEMEDIA_SPEC.md](DRIVEMEDIA_SPEC.md). Settings are versioned, stored locally by default and exposed through a preferences repository. Provider-specific controls are capability-driven: resolution, audio tracks, subtitles, playback speed and similar options appear only when the active provider/player supports them. Optional cross-device preference sync requires explicit opt-in and must not copy provider credentials as ordinary settings.

### Parked-only instrument-cluster video — safety and feasibility boundary

This is an optional DriveMedia feature request, **not a confirmed MGU capability**. It may be implemented only if an official/documented BMW interface or another explicitly authorized platform route supports rendering app content on the instrument cluster.

Mandatory constraints:
- Video output is permitted only while the vehicle is confirmed stationary and the transmission is in **Park (P)**. A zero-speed reading alone is insufficient.
- The app must fail closed: if gear, speed, or vehicle-state signals are unavailable, stale, contradictory, or lost, cluster video must not start or must stop immediately.
- Any transition out of Park, detected movement, or loss of the safety-state signal must immediately stop/blank app video and return control to the OEM cluster presentation.
- Never cover, replace, imitate, or interfere with speed, warnings, telltales, driver-assistance alerts, or other safety-critical OEM information.
- No direct CAN injection, undocumented cluster memory access, coding, safety-interlock bypass, or modification of OEM safety logic.
- If a supported cluster display route or reliable safety-state source cannot be established, mark this feature **unsupported on that firmware**. Do not substitute an unsafe workaround.

The cluster video mode is separate from ordinary center-display playback. Its feasibility, regional/legal constraints, platform permissions, thermal load, and OEM restrictions require validation on the exact vehicle and firmware before implementation. **No setting may enable driver-visible video while the vehicle is moving.** On movement, the user may choose pause or audio-only continuation only when the runtime/provider can reliably suppress the image; otherwise playback must stop.

## 7. Data flow

1. App starts and asks Core for runtime and capability information.
2. Core loads validated local configuration.
3. App requests only the adapter interfaces it needs.
4. Adapter checks capability and permission before performing an operation.
5. Data is normalized into app-domain models.
6. UI renders the result; errors are logged with secrets and sensitive values redacted.
7. If a cloud feature is enabled, API Client obtains a valid short-lived access token and calls the backend over TLS.

## 8. Vehicle integration boundaries

- Treat vehicle signals as untrusted, potentially stale observations; include timestamps and source metadata.
- Show unavailable/stale states rather than inventing values.
- Do not infer support for engine data, fault codes, cluster injection, coding or comfort controls from the vehicle model alone.
- No direct ECU writes, coding, safety-system changes, immobilizer/security bypasses or control of driving-critical systems in v1.
- Validate any proposed vehicle-data source, adapter, permissions and warranty/safety implications before implementation.

## 9. Runtime and technology decisions

The exact MGU application runtime is **TBD pending evidence**. Do not assume Android APK, WebView, JavaScript runtime, native SDK or a particular package/signing format.

Proposed engineering baseline:
- TypeScript for domain contracts, shared logic and tooling where runtime-compatible.
- HTML/CSS/JavaScript for presentation only if MGU runtime testing confirms compatibility.
- Thin runtime-specific shell/adapters.
- Strict typing, linting, formatting and unit tests.
- Versioned JSON schemas for app metadata and configuration.
- Backend only if a verified requirement exists.

The final framework and packaging format must be selected after verifying the actual runtime and installation mechanism.

## 10. Repository structure

```text
.
├── README.md
├── docs/
│   ├── ARCHITECTURE.md
│   ├── AUTHENTICATION.md
│   ├── SECURITY.md
│   ├── API.md
│   └── ROADMAP.md
├── apps/
│   ├── drivemedia/             # DriveMedia application
│   ├── diagnostics/
│   ├── cluster/
│   └── comfort/
├── packages/
│   ├── platform-core/
│   ├── domain/
│   └── ui-kit/
├── adapters/
│   ├── mgu/
│   └── media-providers/
├── backend/                   # optional; add only when required
├── tests/
└── .github/
    └── workflows/
```

Folders are target structure. The first native app scaffold now exists under `apps/drivemedia/`; provider playback and target-car runtime validation are still pending.

## 11. Quality gates

A feature is not ready to ship until:
- Target firmware/runtime compatibility is recorded.
- Provider/platform support is verified individually.
- Unsupported capability paths are tested.
- No secrets are present in source, build artifacts or logs.
- Network calls have timeouts and bounded retries.
- Data freshness and source are visible where relevant.
- Tests cover normal, offline, permission-denied and malformed-data cases.
- Any cluster-video implementation passes parked-only interlock tests, including Park-to-Drive transition, movement detection, stale/missing signals, and immediate OEM-display handback.
- Installation, rollback and recovery instructions are documented.
