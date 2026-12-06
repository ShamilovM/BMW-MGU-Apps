# Authentication and Session Design

**Status:** Proposed design. No authentication code currently exists in this repository.

## 1. Scope and decision

Authentication is optional for the core MGU experience. Local features must not require sign-in. Authentication is introduced only for cloud-backed capabilities such as account sync, remote app catalog, update entitlement or user-specific settings.

**Preferred model:** authenticate on a trusted companion device or browser, then authorize the MGU client through a short-lived, narrowly scoped session. Do not ask users to type or store a primary account password on the head unit.

The exact hand-off mechanism (device authorization flow, QR/deep link, companion app) depends on capabilities that must be verified. Do not implement a flow until the MGU network and UI constraints are known.

## 2. Components

| Component | Responsibility |
|---|---|
| Sign-in UI / pairing UI | Starts pairing; displays status and a one-time code/QR only if supported |
| Auth Coordinator | Orchestrates sign-in, refresh, logout and error states |
| API Client | Adds bearer access token, applies timeout and retry policy |
| Token Store | Stores only tokens required by the client, using platform-provided secure storage where available |
| Backend Auth Service | Validates identity, issues scoped tokens, rotates refresh tokens and revokes sessions |
| Authorization Middleware | Validates token signature/issuer/audience/expiry/scopes on protected API routes |
| Audit Logger | Records security events without logging secrets |

## 3. Request and pairing flow

### Initial authorization (preferred companion-device pattern)

1. MGU app requests a pairing session from the backend over TLS.
2. Backend returns a short-lived, single-use pairing code and verification URL, if the runtime can display/use them.
3. User completes authentication on a trusted companion device through the identity provider.
4. Backend binds the approved account to the pending device session after validating the one-time code and user confirmation.
5. MGU client exchanges the pairing grant for a short-lived access token and, only if necessary, a rotating refresh token.
6. Client stores tokens in secure storage. If secure storage is unavailable, persistent sign-in is disabled; use an in-memory session or companion-mediated requests instead.

### Authenticated API request

1. Feature asks API Client for a request.
2. API Client checks token expiry with a clock-skew margin.
3. If valid, it sends `Authorization: Bearer <access_token>` over TLS.
4. Backend validates signature, issuer, audience, expiry, revocation status and required scopes.
5. Backend returns only the data authorized for that device/account.
6. On 401, client may attempt one refresh. It must not loop indefinitely.
7. On 403, client does not retry; it reports insufficient permission.

### Refresh flow

- Refresh token is single-use/rotating where supported.
- Client submits it over TLS to the refresh endpoint.
- Backend invalidates the previous refresh token and issues a new token pair.
- Reuse of an already-rotated token revokes the token family/session and requires re-pairing.
- If refresh fails, clear local tokens and return to an unauthenticated state.

### Logout / revocation

1. Client calls server-side revoke endpoint when online.
2. Client clears local access and refresh tokens regardless of network outcome.
3. Backend invalidates the session/token family.
4. UI confirms local sign-out. If revocation could not be confirmed, explain that the server-side session will expire according to policy.

## 4. Token policy

Initial policy values are recommendations and must be reviewed before production:

| Item | Policy |
|---|---|
| Access token | Short-lived; target 5–15 minutes |
| Refresh token | Rotating; target 30-day inactivity limit, with absolute session limit |
| Pairing code | Single-use, short expiry (e.g. 5–10 minutes), high entropy |
| Scope | Minimum required per app/feature |
| Audience | Exact API audience; reject tokens for other services |
| Transport | TLS only |
| Clock handling | Refresh before expiry with a small skew allowance |
| Revocation | Server-side session/token-family revocation |

Use an established OAuth 2.0 / OpenID Connect implementation where possible. For public clients, use Authorization Code with PKCE or an appropriate device authorization flow. Never embed a client secret in a public MGU app.

## 5. Credentials and secrets

- Never store a user's primary password on the MGU.
- Never commit credentials, private keys, signing certificates, refresh tokens or production API secrets.
- Client IDs are identifiers, not secrets; still configure redirect URIs and scopes narrowly.
- Backend secrets belong in a managed secret store or deployment environment, never in the repository.
- Store tokens only in OS/platform secure storage if its security properties are verified.
- Do not write tokens to logs, crash reports, analytics, URLs, query strings or screenshots.
- Do not use a plain text configuration file as a substitute for secure storage.
- If the target runtime has no trustworthy secure storage, do not persist refresh tokens.

## 6. Error behavior

| Condition | Client behavior |
|---|---|
| No session | Continue in local/offline mode; cloud features request sign-in |
| Access token expired | Attempt one refresh |
| Refresh rejected/reused | Clear tokens; require re-pairing |
| 401 after refresh | Clear session; show sign-in required |
| 403 | Show access denied; do not retry |
| Network unavailable | Keep local features available; queue only safe idempotent work |
| Backend unavailable | Bounded retry with backoff; no busy loop |
| Secure storage unavailable | Do not persist tokens |

## 7. Security invariants

1. No password collection on the head unit.
2. No client-side secret.
3. Access tokens are short-lived and scoped.
4. Refresh tokens rotate and can be revoked.
5. TLS certificate validation is never disabled.
6. Token values are redacted from all logs.
7. Authentication is not treated as vehicle authorization. A valid app account must never grant undocumented vehicle-control privileges.
8. Cloud authentication failure must not block safety-related vehicle operation or basic local app startup.

## 8. Implementation checklist

- [ ] Confirm MGU runtime, network access and secure-storage capabilities.
- [ ] Select identity provider and supported OAuth/OIDC flow.
- [ ] Define device registration and revocation semantics.
- [ ] Implement backend auth endpoints and authorization middleware.
- [ ] Implement client Auth Coordinator and secure Token Store.
- [ ] Add tests for expiry, refresh rotation, replay, logout, offline and 401/403.
- [ ] Threat-model pairing-code interception and device theft.
- [ ] Review privacy notice, retention and account deletion requirements.
