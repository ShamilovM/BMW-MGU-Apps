# BMW MGU Apps Platform — Architecture

**Status:** Proposed architecture, v1.0  
**Target vehicle:** BMW G20 330i xDrive, model year 2022, USA  
**Target head unit:** BMW MGU / iDrive 7  
**Repository:** `ShamilovM/BMW-MGU-Apps`

> This document defines a modular application platform. It does not claim that every proposed integration is available on every MGU firmware. Head-unit APIs, package format, signing, permissions, storage limits and installation route must be verified against the actual vehicle/firmware before implementation.

## 1. Product goals

Build a family of independently testable BMW MGU applications that share conventions and reusable services:

- **RusVideo** — video playback and media UX, subject to platform and legal restrictions.
- **Diagnostics** — display diagnostic information from supported, authorized data sources.
- **Cluster** — auxiliary instrument-style views and widgets, only where supported.
- **Comfort** — convenience features and settings, limited to documented and authorized interfaces.
- **Platform Core** — shared configuration, logging, capability detection, UI primitives and optional connectivity.

Priorities: reliability, safe failure, low resource use, clear separation between read-only telemetry and vehicle-control operations, and reproducible builds.

## 2. Architectural principles

1. **Capability-driven, not assumption-driven.** Detect and document available MGU capabilities at runtime/build time. Do not call undocumented interfaces.
2. **Modular monolith first.** Keep shared code in a small core package; ship apps as separate packages when the target runtime requires it.
3. **Local-first.** Core UI and features should work without an account or network unless a feature explicitly needs remote services.
4. **Least privilege.** Each app receives only the permissions and data it needs.
5. **Read-only by default.** Vehicle data access is observational. Any write/control feature requires a separate safety review, verified API and explicit user action.
6. **No embedded secrets.** Never ship private API keys, signing keys, passwords or long-lived service credentials in client packages.
7. **Observable and recoverable.** Structured logs, bounded retries, timeouts, graceful degradation and safe defaults.

## 3. Logical component model

```text
+------------------------------------------------------------+
|                       BMW MGU Runtime                      |
|  +----------------+  +----------------+  +---------------+ |
|  | RusVideo App   |  | Diagnostics    |  | Cluster App   | |
|  |                |  | App            |  |               | |
|  +-------+--------+  +-------+--------+  +-------+-------+ |
|          |                   |                  |         |
|  +-------+-------------------+------------------+-------+ |
|  |                    Platform Core                    | |
|  | App lifecycle | Config | Logging | Capability registry| |
|  | UI primitives | Feature flags | Error handling       | |
|  +---------------------------+----------------------------+ |
|                              |                              |
|  +---------------------------+----------------------------+ |
|  |                 Adapter / Integration Layer            | |
|  | Media adapter | Vehicle-data adapter | Storage adapter  | |
|  | Network adapter | MGU-specific compatibility adapter   | |
|  +---------------------------+----------------------------+ |
+------------------------------|-----------------------------+
                               |
                 Optional companion / backend
                               |
  +----------------------------+-----------------------------+
  | API gateway | Auth service | App catalog | Update service |
  | Telemetry opt-in | Release metadata | Audit/security     |
  +----------------------------------------------------------+
```

The diagram is logical. It does not imply that the MGU exposes a public plugin API or that arbitrary apps can run as native processes. The deployment model must be confirmed first.

## 4. Component responsibilities

### Platform Core
- App lifecycle contracts and shared startup/shutdown behavior.
- Typed configuration with schema versioning and safe defaults.
- Structured logging with redaction of tokens, identifiers and personal data.
- Capability registry (available APIs, codecs, storage, network state, runtime version).
- Shared error taxonomy and user-facing error mapping.
- Feature flags to disable unsupported or unstable features.

### Application modules
Each app owns its UI, feature logic, tests and manifest/metadata. Apps must depend on Core interfaces, not on another app's internal implementation.

### Adapter layer
All platform-specific APIs are isolated behind interfaces. Example interfaces:
- `IMediaAdapter`
- `IVehicleDataAdapter`
- `IKeyValueStorage`
- `INetworkClient`
- `IPlatformCapabilities`

An adapter must report unsupported operations explicitly; it must not silently emulate unavailable vehicle functions.

### Optional backend
Only needed for features such as account-based sync, remote catalog, update metadata or cross-device preferences. The platform must remain useful without it.

## 5. Data flow

1. App starts and asks Core for runtime and capability information.
2. Core loads validated local configuration.
3. App requests only the adapter interfaces it needs.
4. Adapter checks capability and permission before performing an operation.
5. Data is normalized into app-domain models.
6. UI renders the result; errors are logged with secrets and sensitive values redacted.
7. If a cloud feature is enabled, the API client obtains a valid short-lived access token and calls the backend over TLS.

## 6. Vehicle integration boundaries

- Treat vehicle signals as untrusted, potentially stale observations; include timestamps and source metadata.
- Show unavailable/stale states rather than inventing values.
- Do not infer support for engine data, fault codes, cluster injection, coding or comfort controls from the vehicle model alone.
- No direct ECU writes, coding, safety-system changes, immobilizer/security bypasses or control of driving-critical systems in v1.
- Validate any proposed vehicle-data source, adapter, permissions and warranty/safety implications before implementation.

## 7. Runtime and technology decisions

The exact MGU application runtime is **TBD pending evidence**. Do not assume Android APK, web app, JavaScript runtime, native SDK or a particular package/signing format.

Recommended engineering baseline for tooling and any companion/backend:
- TypeScript for shared domain contracts and tooling where runtime-compatible.
- Strict typing, linting, formatting and unit tests.
- A small backend only if a real cloud requirement exists.
- Versioned JSON schemas for app metadata and configuration.

The implementation language and packaging format for an MGU-targeted app must be selected only after verifying the target runtime and installation mechanism.

## 8. Repository structure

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
│   ├── rusvideo/
│   ├── diagnostics/
│   ├── cluster/
│   └── comfort/
├── packages/
│   └── platform-core/
├── adapters/
│   └── mgu/
├── backend/                 # optional; add only when required
├── tests/
└── .github/
    └── workflows/
```

Folders are an intended target layout, not existing implementation.

## 9. Quality gates

A feature is not ready to ship until:
- Target firmware/runtime compatibility is recorded.
- Unsupported capability paths are tested.
- No secrets are present in source, build artifacts or logs.
- Network calls have timeouts and bounded retries.
- Data freshness and source are visible where relevant.
- Tests cover normal, offline, permission-denied and malformed-data cases.
- Installation, rollback and recovery instructions are documented.
