# Native MGU ↔ DriveMind Core bridge contract

## Status

This is a design contract, not an implemented or BMW-approved transport. The native MGU application currently does not connect to Core. Do not infer connectivity from a running Core health endpoint or from successful offline UI previews.

## Trust boundaries

- Core is a local companion service and binds to loopback by default.
- A non-loopback bind requires a bearer token of at least 32 characters. The token is required on every `/api/*` route.
- The genuine BMW OAP SDK must be inspected to determine whether the MGU runtime can reach a companion process, which address forms are permitted, and how secrets may be stored.
- Never embed a long-lived Core token in `main.js`, `app.json`, a repository file, a URL, a log, or a Store package.
- Do not expose Core to a LAN or the public internet as a workaround for an MGU networking restriction.
- If the SDK cannot provide secure secret storage and a supported local transport, keep the bridge disabled.

## Required transport adapter interface

The future adapter should implement an application-owned interface with these operations:

1. `connect()`: establish the permitted transport and authenticate without logging credentials.
2. `getHealth()`: read Core service version and readiness; health is not vehicle identity.
3. `request(path, options)`: allow only the documented DriveMind API origin and an explicit path/method allowlist.
4. `disconnect()`: close sockets, subscriptions and pending work.
5. `getState()`: report `disconnected`, `connecting`, `connected_unverified`, `authenticated`, or `error` with a safe diagnostic code.

This interface is a future design target. It is not a claim that an OAP SDK class or method with these names exists.

## Connection lifecycle

- Start disconnected.
- Connect only after the owner enables the bridge and the SDK transport has been validated.
- Bound connection and request timeouts; do not retry indefinitely.
- Use bounded exponential backoff with jitter for transient failures.
- Cancel retries when the app is suspended, the owner disables the bridge, or the app is shutting down.
- On sleep/wake or network change, mark data stale until a new authenticated health check succeeds.
- Do not queue vehicle commands while disconnected. There is no vehicle command bridge in the current release.
- Never treat HTTP 200 from `/health` as authentication or vehicle-adapter verification.

## API request policy

- Use HTTPS if the actual supported transport crosses a network boundary; validate certificates and hostname. Do not disable certificate validation.
- For loopback-only transport, use only address/port combinations explicitly allowed by the genuine SDK and verified on the target head unit.
- Send bearer credentials only in the Authorization header.
- Do not put tokens in query strings or persist them in browser Local Storage.
- Restrict methods and routes to the features the native UI actually needs. Reject redirects to other origins.
- Parse and validate every response against a versioned schema. Treat unknown fields conservatively.
- Apply request-size limits and timeouts. Avoid sending VIN, precise route traces or unrelated personal data.
- Keep diagnostic logs free of credentials, VIN and raw personal data.

## Data quality and UI semantics

- A connected Core process is not a connected vehicle.
- A successful Core API response is not proof of a verified BMW signal.
- Show separate states for Core transport, Core authentication, vehicle identity and vehicle data adapter.
- Show observation source, unit, quality and timestamp. Expired or stale data must not be presented as live.
- If schema version or API version is unsupported, disable the affected panel and show a recoverable compatibility message.
- No bridge response may promote an owner profile to verified identity or self-register vehicle capabilities.

## Release acceptance tests

Before enabling the bridge in a Store build, test on the target MGU and record evidence for:

- supported local address and port access;
- secret storage and token rotation;
- authentication failure and expired token behavior;
- timeout, server unavailable, malformed response and incompatible API version;
- sleep/wake, app suspend/resume and network changes;
- bounded retries and clean disconnect;
- no token or personal data in logs;
- Core restart without stale UI showing live status;
- no unauthorized cross-origin request or redirect;
- user-visible disable switch and safe default-off behavior.

The native bridge remains disabled until all applicable tests pass with the genuine BMW SDK and the exact target vehicle.
