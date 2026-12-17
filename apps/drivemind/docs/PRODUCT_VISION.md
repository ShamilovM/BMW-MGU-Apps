# DriveMind — Product Vision & Feature Blueprint

**Product:** BMW DriveMind  
**Target vehicle for the first validated release:** BMW G20 330i xDrive, model year 2022, US market, MGU / iDrive 7.  
**Distribution:** independent native MGU application; separate from DriveMedia.  
**Principle:** make the driver feel that the car understands their preferences, while keeping the driver in control.

This document defines the intended product. A feature listed here is a target until its data source, vehicle compatibility, safety policy and on-car behavior are verified.

## 1. Product promise

DriveMind should help the owner:
- understand the vehicle's available equipment and supported functions;
- discover factory-installed but unused comfort and convenience capabilities;
- create a personal comfort profile;
- understand vehicle status and trends using reliable read-only data;
- learn stable preferences from repeated choices;
- receive useful, explainable recommendations at the right time;
- automate only explicitly supported, low-risk functions after permission and validation.

DriveMind is not an ECU coding tool, diagnostic programming suite, driving-control system or replacement for BMW safety systems.

## 2. Experience pillars

### A. Vehicle DNA — know your BMW
A vehicle-specific capability and equipment explorer:
- identify chassis, model year, market, head unit and software/I-Step where available;
- decode factory equipment and option codes from an owner-provided vehicle order/build sheet or a trusted source;
- show each feature as: factory equipped, software/region dependent, requires hardware, requires verified interface, unavailable or unknown;
- explain what each option does, dependencies, limitations and safe ways to verify availability;
- distinguish factory-installed features from retrofit possibilities;
- maintain a compatibility record tied to this exact vehicle configuration.

No feature is labelled "activatable" solely because it appears in a generic G20 list. No automatic ECU coding or programming.

### B. Comfort DNA — make the cabin yours
Owner-controlled profiles and presets:
- climate temperature and fan preferences, if readable/writable interfaces exist;
- seat heating/ventilation and steering-wheel heating only where equipped and supported;
- ambient lighting preferences, if supported;
- media source, volume preference and playback context;
- navigation display and route preferences where APIs permit;
- drive-mode preference as a recommendation only unless a verified supported interface exists;
- seasonal, morning, evening, commute and long-trip profiles.

Manual preferences always outrank inferred preferences. Profiles can be edited, paused, exported and deleted.

### C. Smart Context — understand the moment
Use only permissioned, fresh, vehicle-specific inputs:
- time window and day pattern;
- trip phase and duration;
- known stationary/moving state;
- cabin/outside temperature if available;
- media context;
- coarse trip category (commute, short trip, long trip) without retaining precise route history by default.

When context is missing or stale, show "not available" and do not infer.

### D. Learning Engine — learn, explain, ask
- learn repeated non-sensitive choices, not one-off actions;
- show evidence, sample count, confidence and last update;
- ask the driver before turning a new inference into a manual preference;
- allow "not my preference", "don't learn this", per-category learning controls and deletion;
- detect conflicting habits and ask instead of guessing;
- keep the initial deterministic learner transparent; consider ML only after enough consented, quality data exists.

### E. Comfort Automation — assist, never surprise
Three explicit modes:
1. **Observe:** read-only, no recommendations or actions.
2. **Recommend:** explain a suggestion; driver confirms manually.
3. **Automate approved actions:** only individually verified, low-risk capabilities.

Each action requires a capability allowlist entry, owner permission, fresh inputs, safe vehicle state where relevant, adapter confirmation, timeout handling and an audit record. Provide global pause, per-scenario disable, undo/restore where technically possible, and clear failure reporting.

### F. Vehicle Care — understand condition
A read-only vehicle health and ownership panel, only for signals actually exposed by a verified source:
- battery/charging and voltage trends if supported;
- service and maintenance reminders;
- warning indicators and fault summaries from an authorized read-only diagnostic source;
- tire pressure/status if exposed;
- temperature and other operating trends if exposed;
- data freshness and source quality.

DriveMind must not clear faults, reset service counters, write ECU data or replace ISTA/BMW diagnostics. Any health interpretation is informational and links to professional diagnosis when needed.

### G. Driving Experience — feel the car
- explain available drive modes and their documented behavior;
- let the owner save preferred modes and comfort setups;
- present trip summaries and smoothness/efficiency trends only where valid signals exist;
- avoid scoring or coaching that encourages unsafe driving;
- never control steering, brakes, propulsion or safety systems.

### H. One coherent cockpit
- clean, low-glare, glanceable MGU UI;
- no dense charts or typing while driving;
- high-priority controls and summaries; details available while parked;
- Russian-first language with English fallback;
- clear unavailable / stale / simulated states;
- accessible rotary-controller navigation and touch behavior where supported.

## 3. Feature catalogue and target status

| Feature group | Intended result | Current baseline |
|---|---|---|
| Native MGU shell | Separate app, navigation, settings | Basic screens and manifest exist; hardware verification pending |
| Driver profile | Manual preferences and owner controls | Core schema/API implemented |
| Preference learning | Explainable repeated-choice learning | Deterministic engine implemented; live signals not connected |
| Scenario engine | Contextual suggestion and guarded decision | Domain logic and preview implemented; no live execution |
| History | Observations and decisions timeline | Observation storage exists; full action audit is planned |
| Vehicle DNA | Vehicle-specific options/capability explorer | Not implemented |
| Comfort profiles | Cabin/media/seasonal profiles | Schema foundation exists; real interfaces unverified |
| Vehicle data | Trusted read-only telemetry | No live G20 adapter |
| Vehicle Care | Service history and verified read-only health insight | Owner-entry record schema/API and MGU overview exist; live health is not connected |
| Driving Experience | Verified trip summaries and owner-selected mode preferences | Trip model/storage/summary logic and MGU empty state exist; live trip source is not connected |
| Automation | Confirmed low-risk actions | Deliberately disabled pending adapter verification |
| Vehicle compatibility | Per-vehicle feature matrix | Basic ID7/ID8 classification only; no vehicle validation |
| Export/privacy | Owner export, retention, delete | Partial deletion; export and full privacy controls pending |

## 4. Hidden features and configuration discovery — safe workflow

DriveMind should have a **Vehicle Features** section with four separate layers:

1. **Discover:** identify factory equipment and possible features from verified vehicle-specific data.
2. **Explain:** describe purpose, hardware/software prerequisites, market restrictions and side effects.
3. **Verify:** compare against exact chassis, production date, market, head-unit version, I-Step and installed modules.
4. **Guide:** provide a human-readable checklist and backup/rollback requirements for owner-led work using appropriate BMW tools.

The app must not:
- promise hidden features based on generic internet lists;
- write FDL/VO/ECU coding values or flash modules;
- bypass security, emissions, immobilizer or safety restrictions;
- suggest a coding change without a vehicle-specific compatibility basis and rollback plan;
- present a retrofit as software activation when hardware is required.

Any future coding helper is informational and read-only by default. Coding/programming remains outside the DriveMind automation engine.

## 5. Data and integration contracts

Every signal must carry:
- vehicle identity and configuration binding;
- source and permission;
- timestamp, unit and freshness;
- quality state: valid, estimated, stale, invalid or simulated;
- supported range and capability version where applicable.

Every action must carry:
- exact capability ID and adapter version;
- owner permission and selected autonomy mode;
- preconditions and safety classification;
- request ID / idempotency key;
- result: confirmed, failed, timed out or unknown;
- audit record and recovery guidance.

No simulated, stale, invalid or unverified signal can authorize an action.

## 6. Release strategy

### Release A — dependable companion
Polished MGU UI, profile, manual comfort presets, learning controls, explainable insights, local history, and first-release Vehicle Care and Driving Experience modules. Vehicle Care includes owner-entered service history; both modules show clear unavailable states until reliable vehicle sources are connected. Privacy/export and reliable offline behavior are release requirements. No vehicle writes.

### Release B — verified vehicle awareness
Vehicle-specific compatibility profile and read-only G20 data adapter. Vehicle Care receives only supported service/health signals; Driving Experience receives only verified trip metrics. Every displayed live value has a verified source and freshness indicator.

### Release C — Vehicle DNA
Factory equipment and hidden-feature explorer, dependencies, market/version compatibility and safe owner-facing guides. No automatic coding.

### Release D — controlled comfort automation
One capability at a time: test on the exact vehicle, document constraints, add permission and audit, then enable recommendation/confirmation before optional automation.

### Release E — mature product
Reliability, recovery, update/rollback, ID7 validation and separate ID8 validation, privacy review, performance and release packaging.

## 7. Definition of done

DriveMind is not "100% complete" merely because the build succeeds. Completion requires:
- all advertised features have a real implementation or are explicitly marked unavailable;
- exact target-car compatibility has been verified;
- no placeholder SDK or simulated data is used as proof of BMW integration;
- all automated tests and static checks pass;
- MGU lifecycle, navigation, persistence and recovery pass on hardware;
- each read signal has verified provenance;
- each write capability is individually validated and permissioned;
- safety, privacy, audit, export and deletion checks pass;
- release package installs, updates and rolls back correctly;
- user-facing documentation accurately describes limitations.

## 8. First implementation priorities

1. Stabilize CI and Fastify API integration tests.
2. Complete product UI states for unavailable data, confidence, recommendations, pause and history.
3. Add capability/equipment data model and Vehicle DNA read-only catalogue.
4. Add privacy/export and decision audit foundations.
5. Obtain the actual BMW SDK and inspect only documented app-facing APIs.
6. Build a verified G20 ID7 read-only adapter before any vehicle commands.
7. Validate one comfort capability at a time; keep everything else recommendation-only.
