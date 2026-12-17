# DriveMind security, privacy and data handling

## Scope and current security posture

This document describes the current software boundary. It is not a security certification, penetration-test report, BMW approval or guarantee of secure behavior on a vehicle.

- Core binds to `127.0.0.1:3100` by default.
- Non-loopback binding is rejected unless `DRIVEMIND_API_TOKEN` is configured with at least 32 characters.
- When configured, the bearer token is required for every `/api/*` route and compared using a constant-time byte comparison.
- `/health` is intentionally unauthenticated and returns service status/version only.
- The web dashboard keeps the token in page memory; it does not persist it in Local Storage.
- Native MGU-to-Core transport is not enabled. Secure secret storage, TLS permissions and network lifecycle have not been verified against the genuine BMW SDK.
- No vehicle command adapter is connected. Scenario preview remains suggestion-only while the capability registry is empty.
- The experimental CBS probe is opt-in, read/subscribe only, and disabled by default.

## Data classification

| Data | Examples | Handling |
|---|---|---|
| Vehicle profile | Model label, chassis, year, head-unit label | Owner-provided reference data until independently verified |
| Driver preferences | Climate/media/navigation preferences | Local Core JSON store; manual preferences take priority |
| Learning signals | Preference changes and observation context | Stored only while learning is enabled; owner can delete learning data |
| Vehicle observations | Metric, value, unit, source, timestamp, quality | Must preserve provenance and quality; simulated data never authorizes action |
| Vehicle Care history | Owner-entered service records | Historical notes, not diagnostic conclusions |
| Trip summaries | Aggregated trip timing/distance and source quality | Only valid trusted-adapter trips contribute to overview; precise routes are not modeled |
| Authentication secret | Core bearer token | Environment variable only; never commit or embed in the MGU manifest |

## Threat model

| Threat | Existing mitigation | Remaining work |
|---|---|---|
| Remote access to local Core | Loopback default; strong token required for non-loopback bind | TLS reverse proxy, firewall and deployment hardening |
| Token disclosure in browser storage | Dashboard keeps token in page memory | Review browser threat model and secure deployment origin |
| Client fabricates vehicle capability | No public client capability-registration route; evidence-gated schemas | Trusted adapter identity and signed/provenance-bound evidence |
| Stale or simulated data triggers action | Quality/freshness checks and fail-closed scenario evaluation | Adapter health monitoring and action audit trail |
| Accidental vehicle actuation | No action adapter connected; preview-only | Independent safety review before any write capability |
| Personal data loss | Atomic local JSON persistence and owner data export | Backup/restore procedure and configurable retention |
| Export file disclosure | Explicit owner-initiated download and `Cache-Control: no-store` | User-managed secure storage; optional encrypted export |
| Malformed stored data | Zod validation and versioned migrations | Fuzzing and corruption-recovery tests |

## Owner controls currently available

- Disable preference learning.
- Delete learning signals and inferred preferences while retaining manual preferences.
- Export one vehicle's profile, observations, scenarios, features, Comfort DNA, service history and trip summaries as JSON.
- Delete or edit individual owner-entered Vehicle Care records.
- Disable the experimental CBS probe in MGU app settings.

## Retention and deletion

The current Core store is a local JSON file. It does not yet implement per-category retention periods, automatic expiry, or a full account-level deletion workflow. Deleting learning data removes preference signals and inferred preferences, but intentionally retains manual preferences. Vehicle Care records, observations, scenarios and exports require separate owner actions or local file management. Do not describe this as automatic data minimization or a complete GDPR workflow.

## Operational requirements before vehicle-connected release

1. Obtain and inspect the genuine BMW OAP SDK locally; do not commit proprietary SDK files.
2. Verify secure credential storage, permissions, TLS behavior and network lifecycle.
3. Keep Core loopback-only unless remote access is explicitly configured behind TLS and firewall controls.
4. Verify every adapter signal's identity, source, units, range, update interval and stale behavior.
5. Keep all write operations disabled until a separately reviewed, allowlisted action adapter exists.
6. Add structured audit records, correlation IDs, idempotency and unknown-result handling before enabling actions.
7. Test install/update, restart, sleep/wake, disconnection and rollback on the exact target vehicle.

## Incident and recovery guidance

If a token may have been disclosed, stop the Core process, replace `DRIVEMIND_API_TOKEN`, restart Core and invalidate the old token. If local data is corrupted, stop Core and preserve a copy of the JSON file before attempting recovery. Never repair production data by silently replacing it with demo data. Restore only from a known-good owner backup and verify the resulting store version.
