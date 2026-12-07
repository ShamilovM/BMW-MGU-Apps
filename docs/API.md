# API Contract — Initial Proposal

**Status:** Design only. No API server or endpoints are implemented.

## 1. API conventions

- Base path: `/v1`
- Transport: HTTPS only.
- Content type: `application/json`.
- Authentication: bearer access token for protected routes.
- Errors: stable machine-readable `code`, safe human-readable `message`, optional `requestId`.
- All requests have server-enforced timeouts and size limits.
- Never put credentials or tokens in URL query parameters.

Example error:

```json
{
  "error": {
    "code": "AUTH_REQUIRED",
    "message": "Authentication is required for this feature.",
    "requestId": "req_example"
  }
}
```

## 2. Proposed endpoint groups

| Method | Path | Purpose | Auth |
|---|---|---|---|
| POST | `/v1/devices/pairing-sessions` | Start device pairing | No user token; rate-limited |
| POST | `/v1/devices/token` | Exchange approved pairing grant | Pairing grant |
| POST | `/v1/auth/refresh` | Rotate refresh token | Refresh token |
| POST | `/v1/auth/revoke` | Revoke session/token family | Access or refresh token |
| GET | `/v1/me` | Current account profile (minimal) | Required |
| GET | `/v1/catalog/apps` | App catalog metadata | Optional/public subset |
| GET | `/v1/catalog/apps/{appId}/releases` | Compatible release metadata | Optional |
| GET | `/v1/devices/{deviceId}/settings` | Synced preferences | Required, device-bound |
| PUT | `/v1/devices/{deviceId}/settings` | Update preferences | Required, device-bound |

Endpoints are proposals, not live routes. Device pairing grant semantics must be designed with the selected identity provider.

## 3. Authorization rules

- Validate token signature, issuer, audience, expiry and not-before claims.
- Enforce scopes and device/account ownership on every protected request.
- Do not trust a device ID supplied by the client without checking token binding/ownership.
- Separate app-catalog read access from account settings and any future privileged operations.
- Never let account authentication imply permission to control vehicle functions.

## 4. Example authenticated request

```http
GET /v1/me HTTP/1.1
Host: api.example.invalid
Authorization: Bearer <short-lived-access-token>
Accept: application/json
```

The hostname above is intentionally non-routable documentation placeholder, not a configured service.

## 5. Versioning and compatibility

- Additive response fields are allowed; clients must ignore unknown fields.
- Breaking changes require a new API version or a documented migration.
- Catalog metadata must declare supported app version, platform/runtime and firmware range.
- Backend must reject unsupported device/app combinations where compatibility is security- or stability-critical.
