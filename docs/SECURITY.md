# Security Baseline

**Status:** Proposed controls for BMW MGU Apps Platform v1.

## 1. Assets to protect

- User identity and account/session tokens.
- Vehicle telemetry and diagnostic information.
- App packages, update metadata and signing material.
- Device/app configuration and local media metadata.
- Backend credentials, release pipeline and repository access.

## 2. Trust boundaries

1. MGU app runtime ↔ MGU operating system and vehicle interfaces.
2. MGU ↔ companion device.
3. MGU/companion ↔ backend over the network.
4. Backend ↔ identity provider and data stores.
5. Developer workstation/CI ↔ GitHub repository and release artifacts.

Treat data crossing every boundary as untrusted until validated.

## 3. Main threats and controls

| Threat | Required control |
|---|---|
| Token theft | Short expiry, secure storage, rotation, revocation, redaction |
| Embedded API secret extraction | No private secrets in client apps; backend mediation |
| Pairing-code interception | Single-use, short expiry, user confirmation, rate limits |
| Malicious update/package | Verified provenance, checksum/signature validation where supported, protected release process |
| Malformed vehicle/network data | Strict parsing, bounds checks, timestamps, safe fallback |
| Excessive vehicle privileges | Read-only default, capability checks, explicit safety review for writes |
| Dependency compromise | Lockfiles, dependency review, automated vulnerability scanning |
| Sensitive logs | Structured logging with allowlisted fields and redaction |
| Unauthorized API access | Server-side authorization, audience/scope validation, rate limits |
| Repository compromise | MFA/passkeys, least-privilege tokens, protected main branch |

## 4. Data classification

- **Public:** documentation and public release notes.
- **Internal:** architecture notes, non-sensitive diagnostics metadata.
- **Sensitive:** vehicle identifiers, diagnostic history, user settings tied to an account.
- **Secret:** passwords, access/refresh tokens, signing private keys, backend credentials.

Secret values must never be committed. Sensitive data should be minimized, retained only as long as needed and excluded from telemetry by default.

## 5. Secure development rules

- Keep `.env*`, keystores, certificates, private keys, token dumps and local device exports out of Git.
- Commit a sanitized `.env.example` only if configuration is later introduced.
- Pin dependencies and review changes.
- Validate all external input and API responses.
- Use TLS with normal certificate validation.
- Use bounded timeouts and retries.
- Avoid collecting analytics unless opt-in, documented and necessary.
- Do not bypass BMW security controls, signatures, access controls or safety interlocks.
- Any optional instrument-cluster video feature must be parked-only, fail closed when vehicle-state signals are missing/stale, and immediately yield to the OEM cluster when Park is exited or movement is detected.
- No preference, profile, hidden option or provider setting may override the restriction on driver-visible video while the vehicle is moving. Audio-only continuation is allowed only if image suppression is positively verified; otherwise playback must pause/stop.
- Never obscure or replace OEM speed, warning, telltale, or driver-assistance information; do not use undocumented cluster/CAN injection.
- Do not expose debug endpoints or verbose logs in release builds.

## 6. Release integrity

Before publishing:
1. Build from a reviewed commit.
2. Record source commit, toolchain and artifact checksum.
3. Sign artifacts only with protected signing material, if the target platform requires signing.
4. Verify package compatibility against the exact target firmware.
5. Publish release notes, known limitations and rollback instructions.
6. Keep signing keys outside GitHub source and rotate/revoke them under an incident plan.

## 7. Incident response

If a token or secret is exposed:
1. Revoke/rotate it immediately at the issuer.
2. Remove it from active deployment/configuration.
3. Review access logs and affected sessions.
4. Remove the secret from repository history where appropriate; a new commit alone does not invalidate leaked credentials.
5. Notify affected users if personal data or accounts may be impacted.
6. Document root cause and preventive action.

## 8. Open security questions

- Does the actual MGU runtime provide hardware-backed or OS-level secure storage?
- Can the app validate TLS certificates using the platform trust store?
- What package signature and update verification mechanisms are enforced?
- What vehicle interfaces are officially/documentedly available?
- What data can leave the vehicle, and what consent/retention rules apply?
