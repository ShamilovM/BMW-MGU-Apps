# DriveMind architecture

## Product objective

DriveMind is a personalized driver assistant for BMW MGU. It learns stable, non-sensitive preferences from repeated user choices and prepares contextual scenarios. The selected autonomy level is maximum automation, bounded by verified adapter capabilities and safety policy.

## Runtime components

| Component | Responsibility |
|---|---|
| Native MGU application | Compact driver-facing UI; separate install from DriveMedia |
| Vehicle Care | Owner-entered service history and future trusted read-only health signals |
| Driving Experience | Verified trip summaries and conservative derived metrics |
| DriveMind Core API | Profile, preferences, scenario and event endpoints |
| Driver Profile | Explicit owner settings and inferred preferences |
| Context Engine | Evaluates time windows, trip context and verified vehicle state |
| Learning Engine | Converts repeated consistent signals into explainable preferences |
| Scenario Engine | Selects actions and decides execute / suggest / block |
| Capability Registry | Records adapter-confirmed operations and their safety constraints |
| Vehicle Data Adapter | Reads only documented and permissioned signals |
| Action Adapter | Executes only allowlisted, confirmed comfort/media/navigation operations |
| Audit Log | Planned; records trigger, evidence, decision, action result and failure |

## Decision pipeline

1. Receive context and source observations.
2. Validate source identity, timestamp, freshness, quality and permission.
3. Match an enabled scenario to the current context.
4. Resolve scenario values against owner preferences; manual preferences override inferred ones.
5. Check every action against the capability registry and the automation policy.
6. Execute only if all required gates pass; otherwise return a suggestion or block reason.
7. Record the decision and adapter result. Never report success before the adapter confirms it.

## Preference learning

- A single action is not a habit.
- The initial inference threshold is at least three consistent observations in a rolling seven-day window.
- Confidence is the proportion of matching observations in that window; the initial minimum is 0.60.
- Explicit owner preferences always override inferred preferences.
- The owner can disable learning, edit a preference, or remove learned data.
- The initial learner uses deterministic rules, not an opaque model.
- Learning is skipped when the owner disables it; explicit signals are not treated as passive habit evidence.

## Automation boundary

Maximum automation is not unrestricted vehicle control. The engine requires all of the following before an action can execute:

- owner automation setting enabled;
- scenario enabled and trigger matched;
- capability explicitly verified by the active adapter;
- adapter permission for automatic execution;
- valid and sufficiently fresh context;
- known motion state where the action requires it;
- action belongs to the supported comfort/media/navigation allowlist.

Unknown motion state fails closed for stationary-only actions. Critical vehicle-control and ECU programming operations are out of scope. See [AUTOMATION_POLICY.md](AUTOMATION_POLICY.md).

The current scenario preview endpoint deliberately supplies an empty capability registry. It can therefore return suggestions, but cannot authorize or execute vehicle commands.

## Persistence and API

JsonStore format v6 persists vehicle observations, driver profiles, preference signals, scenarios, Vehicle DNA, Comfort DNA, owner-entered Vehicle Care records and trip summaries. Existing v1-v5 data is migrated on startup without discarding supported data.

Implemented endpoints include profile read/write, preference-signal ingestion, learned-data deletion, scenario read/write and scenario preview, Vehicle Care owner-history CRUD, per-vehicle data export, identity/provenance and compatibility reporting. See [API.md](API.md).

The Core API binds to loopback by default and supports an optional bearer token on every /api/* route. Non-loopback binding is rejected unless a token of at least 32 characters is configured. This is service-level authentication, not per-user authorization. The native MGU app is not connected yet because secure token storage, TLS permissions and runtime network lifecycle are not verified with the genuine BMW SDK.

## Data provenance and privacy

Every vehicle observation carries source, observed time, unit and quality. Every inferred preference records sample count, confidence and update time. Simulated data never authorizes real-world action.

Precise route traces are not required for initial habit learning; use coarse labels and time windows where possible. Retention and sync must be owner-configurable. The delete-learning endpoint removes stored preference signals and inferred preferences while retaining manual preferences.

## Known integration gaps

- No verified live Vehicle Data Adapter is connected to the target G20.
- Vehicle Care owner-history CRUD is available through Core API; its native MGU transport/editor is not connected.
- Driving Experience trip storage and verified-only aggregation exist; no real trip source is connected.
- No MGU-to-Core transport is verified.
- No climate, media, navigation or comfort write capability is confirmed.
- No capability registry is populated by a trusted adapter.
- No action adapter or automation audit log is connected.
- MGU package signing, Store submission and on-car validation remain outstanding.

## Multi-platform compatibility

The Store catalogue currently declares ID7 as its only eligible target. ID8 can be recognized by the conservative label parser but is explicitly not Store-eligible. Neither platform is vehicle-validated, and capability lists remain empty until a trusted adapter verifies each signal/action on a specific vehicle and software version. Vehicle model, chassis, model year and software version must be captured before a model-specific capability profile can be promoted. Unknown platforms fail closed.
