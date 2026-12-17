# DriveMind automation and safety policy

## Default autonomy mode

The owner selected maximum automation. This enables automatic execution only for individually verified and explicitly permitted capabilities. It does not grant blanket access to vehicle systems.

## Action classes

| Class | Initial policy |
|---|---|
| Cabin comfort (for example, target climate setting) | Automatic only after adapter verification, owner enablement and context safety checks |
| Media selection and playback preferences | Automatic only through a verified MGU interface and applicable driving restrictions |
| Navigation preference selection | Automatic only when the navigation API is confirmed and the action does not distract the driver |
| Route suggestions | May be prepared automatically; route changes require a verified navigation interface and safe interaction policy |
| Driving dynamics, steering, braking, propulsion, ECU coding/programming | Prohibited |

## Mandatory execution gates

An action is executable only when all gates pass:

1. The owner has enabled global automatic execution.
2. The scenario and action are enabled.
3. The active adapter advertises the exact capability as verified.
4. The adapter explicitly allows automatic execution for that operation.
5. Inputs are fresh, valid and not simulated.
6. Required vehicle state is known.
7. The action is in the approved low-risk allowlist.
8. The adapter returns a confirmed result before the UI records success.

If a gate fails, the engine must return suggestion-only or blocked with a reason. It must not attempt a fallback command.

## Fail-closed conditions

- Unknown vehicle motion blocks stationary-only actions.
- Unknown or stale signals cannot authorize actions.
- Adapter disconnect, timeout or malformed response stops the action.
- Conflicting preferences defer to explicit owner settings; unresolved conflicts become suggestions.
- A failed or partial action is recorded as failed/unknown, never as successful.

## Driver control

The owner must be able to pause all automation, disable an individual scenario, override a preference, disable learning, inspect the audit log, export profile data and delete learned data. Manual overrides take precedence over future inferred preferences.

## Learning limits

The initial deterministic learner requires at least three consistent observations in seven days and confidence of at least 0.60. It must not infer sensitive traits or retain precise route traces for initial preference learning. The driver can inspect and remove each inferred preference.

## Current implementation status

The domain layer contains preference schemas, a deterministic inference function and a scenario decision evaluator. There is no live vehicle adapter or confirmed action API connected. Therefore no real vehicle action can currently execute. The domain evaluator is not a substitute for hardware integration, security review or on-car validation.
