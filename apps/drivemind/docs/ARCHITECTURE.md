# DriveMind architecture

## Product objective

DriveMind is a personalized driver assistant for BMW MGU. It learns stable, non-sensitive preferences from repeated user choices and prepares contextual scenarios. The selected autonomy level is maximum automation, bounded by verified adapter capabilities and safety policy.

## Runtime components

| Component | Responsibility |
|---|---|
| Native MGU application | Compact driver-facing UI; separate install from DriveMedia |
| DriveMind Core API | Profile, preferences, scenario and event endpoints |
| Driver Profile | Explicit owner settings and inferred preferences |
| Context Engine | Evaluates time windows, trip context and verified vehicle state |
| Learning Engine | Converts repeated consistent signals into explainable preferences |
| Scenario Engine | Selects actions and decides execute / suggest / block |
| Capability Registry | Records adapter-confirmed operations and their safety constraints |
| Vehicle Data Adapter | Reads only documented and permissioned signals |
| Action Adapter | Executes only allowlisted, confirmed comfort/media/navigation operations |
| Audit Log | Records trigger, evidence, decision, action result and failure |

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

## Data provenance

Every observation carries source, observed time, unit, quality and adapter identity. Every inferred preference records sample count, confidence and update time. Every automation decision records evidence and a reason. Simulated data never authorizes real-world action.

## Persistence and privacy

Profile and learning data should be stored locally by default, with explicit export and delete controls. Precise route traces are not required for initial habit learning; use coarse labels and time windows where possible. Retention and sync must be owner-configurable.

## Known integration gaps

- No verified live Vehicle Data Adapter is connected to the target G20.
- No MGU-to-Core transport is verified.
- No climate, media, navigation or comfort write capability is confirmed.
- The new preference learner and scenario evaluator are domain foundations; API persistence and action adapters remain future work.
