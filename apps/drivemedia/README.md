# DriveMedia — native multi-provider multimedia client

**Target:** BMW G20 330i xDrive, model year 2022, USA  
**Head unit:** MGU / iDrive 7  
**Product reference:** RideTube native YouTube client, extended to five providers  
**Runtime:** BMW OAP/RHMI native app + car-side media service (target components to be verified)

## Product model

DriveMedia is a native TV-style multimedia application. It is not a browser and does not open provider websites.

The home screen contains five service cards:
- YouTube
- Rutube
- VK Видео
- Media Station X
- ZONA

Each service opens a purpose-built native DriveMedia section. Provider modules own their catalogue, search, content types, account/session behavior and permitted playback route; one common HMI and playback-session/controller model unifies them. An approved service-owned player surface may be used where an integration contract requires it, without opening the provider website as the app's navigation shell. ZONA is a named MSX portal profile (`m.zona.ms`); MSX portal authentication and navigation remain portal-defined.

## Implemented source foundation

- Native MGU manifest with five provider tiles, media library, safety and settings.
- Native provider registry in `providers.js` and per-service UX/auth/catalogue matrix in `provider-experience.js`.
- Capability-driven HMI/runtime detection in `platform-profile.js`; vehicle make/model/year/VIN are not compatibility selectors.
- Rich normalized catalogue model in `content-model.js` for videos, shorts, live items, films, series, episodes, channels, playlists, albums and portal media.
- Provider orchestration contract in `provider-engine.js`: home/sections/catalogue/collections/search/details/resolve/playback/auth operations, normalized catalogue items and short-lived HTTPS playback descriptors.
- Service-specific connectors: YouTube Data API + device authorization; RUTUBE official Showcase catalogue + official player route; documented VK Video API + VK ID PKCE + oEmbed player route; native MSX/ZONA portal runtime.
- Shared player lifecycle state machine in `media-session.js`: prepare/buffer/play/pause/resume/seek/end/error/stop and transient playback request handling.
- Provider-owned player surface contract in `provider-player-surface.js`: strict provider host/path allowlists, no address bar/popups/downloads/external navigation, service branding/ad preservation and a verified native HMI surface injection point.
- Russian HMI glyph renderer includes a small built-in Cyrillic bitmap set; the standard MGU label atlas is ASCII-only.
- Hardware-agnostic controller in `media-controller.js`: sequences load/pause/resume/seek/stop against an injected native player adapter, rejects video unless a positive safety-policy callback is supplied, and ignores stale asynchronous completions. No BMW hardware adapter is connected.
- Bounded JSON-lines IPC envelope in `ipc-protocol.js`: versioned request/response/event frames, strict envelope validation, UTF-8 frame-size limits and chunk-safe decoding. Socket binding remains platform-specific and is not yet connected.
- Provider account coordinator in `account-manager.js`: device-code, QR and authorization-code flows; state validation; refresh/revoke lifecycle; credentials remain inside an injected secure vault and HMI receives only a sanitized profile.
- Playback descriptor validation rejects DRM-marked content and insecure HTTP URLs.
- Initial native Media Station X parser in `msx-json.js`: JSON menu/content normalization and basic HTTPS video/audio actions; arbitrary plugin execution is intentionally not supported.
- Local media source contract in `media-sources.js`: separate USB Mass Storage and USB Phone MTP/PTP sources with read-only handles.
- Versioned settings model, fail-closed vehicle-state adapter and parked-only video safety gate.
- Tests for provider registry, native provider engine, common playback descriptor validation, MSX JSON parsing, USB source isolation and vehicle-state handling.

## Current limitations

- The five service profiles and their feature differences are defined; their production network adapters and native HMI pages are not yet integrated.
- No native media service/daemon, secure credential vault or BMW player adapter is connected yet.
- YouTube catalogue/account data is available through the official Data API; video playback uses the official embedded-player route and still requires a compatible native player surface. RideTube uses an unofficial extraction approach and is GPL-3.0-or-later.
- RUTUBE Showcase needs a partner-approved feed slug. VK sign-in needs a registered VK ID app, redirect callback and the platform vault; VK playback requires a valid oEmbed player route.
- MSX full JSON page rendering, nested JSON loading and resolver actions remain to be implemented.
- A native ZONA catalogue/playback API has not been established.
- USB Mass Storage discovery/file streaming and phone MTP/PTP adapters are not implemented.
- BMW audio route, provider-player surface, MGU video renderer, decoder ABI and codecs have not yet been qualified across the declared HMI profiles.

## RideTube reference and licensing

The architecture reference is [JustAnotherPU/ridetube](https://github.com/JustAnotherPU/ridetube). It demonstrates a native HMI, provider/service IPC, a car-side media service, bounded buffering and a common player pipeline that uses BMW audio and MGU video rendering.

The upstream project declares GPL-3.0-or-later. DriveMedia currently uses the architectural pattern and separate provider interfaces; no RideTube source files have been copied. Any direct port/adaptation requires a license decision and full third-party license review. See [RIDETUBE_REFERENCE_ANALYSIS.md](../../docs/RIDETUBE_REFERENCE_ANALYSIS.md).

## Build and verification

The MGU App Kit is pinned. BMW's proprietary SDK is supplied locally from the owner's own head unit and must never be committed or redistributed. Node 8 compatibility checks cover the native JavaScript modules; PC tests do not prove on-car rendering or playback.

Provider registration, OAuth and runtime configuration are described in [Provider Setup](../../docs/PROVIDER_SETUP.md). Use `config/drivemedia.runtime.example.json` as the non-secret configuration template.

See:
- [Product specification](../../docs/DRIVEMEDIA_SPEC.md)
- [Provider compatibility](../../docs/PROVIDER_COMPATIBILITY.md)
- [Development status](../../docs/DEVELOPMENT_STATUS.md)
- [Platform roadmap](../../docs/ROADMAP.md)

## Safety

Video on driver-visible displays is blocked unless vehicle state is positively confirmed parked/stationary and an OEM-supported output route is verified. Missing, stale or contradictory signals fail closed. No setting can override this policy.
