# DriveMedia Browser Platform — Architecture Decision

**Decision date:** 2026-12-07  
**Target:** BMW G20 330i xDrive 2022 USA / MGU ID7  
**Status:** Architecture selected; native Chromium runtime integration not yet implemented

## 1. Decision

DriveMedia will be a **single integrated browser-and-media app**, not a launcher for five embedded players.

The five service tiles navigate the same Chromium engine and shared DriveMedia browser profile:

```text
DriveMedia native OAP / RHMI UI
  ├─ Home / service tiles
  ├─ Address bar / tabs / back / forward / reload
  ├─ History / bookmarks / browser settings
  ├─ Media library / USB source selection
  │
  └── Authenticated private IPC
        │
        ▼
   DriveMedia Browser Runtime
        │
        ├─ One Chromium browser process/session
        │     ├─ YouTube website
        │     ├─ Rutube website
        │     ├─ VK Video website
        │     ├─ Media Station X website / JSON portal
        │     └─ ZONA website / web player
        │
        ├─ Site cookies, profile, cache and navigation state
        ├─ iDrive input and browser-frame renderer
        ├─ Audio focus / media state adapter
        └─ Local media decoder / file stream adapter
               ├─ USB Mass Storage (read-only)
               └─ USB Phone MTP/PTP (read-only, separate adapter)
```

A tile changes the current browser URL (or opens a tab in the same profile when the user explicitly requests a new tab). It does not create an iframe, custom provider player, API result list or separate external browser window.

## 2. Current DriveMedia implementation boundary

The current native OAP foundation uses the community MGU App Kit and an OAP/RHMI shell. It has no integrated Chromium runtime. The native app must not call assumed methods such as `ctx.browser.openURL()` or `ctx.webview.loadUrl()` unless a verified SDK/runtime actually exposes them.

The new pure-domain module `apps/drivemedia/browser-platform.js` defines:
- five provider website entry points;
- HTTP(S)-only address normalization and search handling;
- a narrow host contract for top-level `navigate`, `back`, `forward`, `reload` and `stop`;
- an explicit `BROWSER_RUNTIME_UNAVAILABLE` error when the runtime is not injected.

This is a testable adapter contract, not the native Chromium renderer itself.

The native entry point currently reports the missing browser runtime honestly. It does not launch a standalone Browser app or pretend a website has opened inside DriveMedia.

## 3. MGU Browser candidate and why a normal app-to-app call is insufficient

The community project [pllanaio/mgu-browser](https://github.com/pllanaio/mgu-browser) is the strongest reviewed candidate for the native Chromium engine. The reviewed source commit is:

`fe5398a284e701a14a2cc2e13217e3c1a5467ee3`

Its architecture is broadly:
1. native OAP browser frontend for iDrive/HMI;
2. private Unix-socket IPC to a backend service;
3. Chromium controlled through the Chrome DevTools Protocol over inherited pipes;
4. rendered frames returned to the native HMI renderer.

The source client defaults to a private socket at `/var/opt/mgu-browser/data/backend.sock`. The backend accepts one registered frontend client and checks the peer UID against the configured app UID before attaching. This protects the browser service from arbitrary apps, but also means that DriveMedia cannot assume it may connect to an independently installed Browser backend.

### Integration choice

The selected route is a **reviewed DriveMedia fork/port of the browser frontend/runtime**, with:
- DriveMedia as the registered OAP app identity;
- a DriveMedia-controlled private IPC channel;
- the Chromium engine/runtime installed as a pinned, versioned dependency;
- the DriveMedia native shell and branding;
- no public/general-purpose backend socket;
- explicit lifecycle, focus and shutdown control.

An alternative is to upstream a documented authenticated IPC contract into the browser runtime that explicitly registers the DriveMedia app UID and allowed operations. No such public contract has yet been confirmed, so do not design against one speculatively.

### License and binary boundary

The upstream browser's own code declares MIT, but that does not make the entire package a single MIT artifact. Chromium, native libraries, codecs, fonts and other components have separate notices and redistribution terms. BMW's OAP SDK is proprietary and must be generated/injected from the owner's own head unit through the approved build flow; it must never be copied into this repository.

## 4. Browser runtime interface expected by DriveMedia

The internal adapter is deliberately narrower than a general remote debugging protocol:

| Operation | Purpose |
|---|---|
| `start(profileId)` | Start the bound DriveMedia browser session |
| `navigate(url)` | Top-level HTTP(S) navigation in the active tab |
| `newTab(url)` / `selectTab(id)` / `closeTab(id)` | Tab lifecycle |
| `back()` / `forward()` / `reload()` / `stop()` | Browser navigation |
| `input(event)` | Forward verified iDrive/touch/keyboard input |
| `getSnapshot()` | Active URL/title/loading/focus metadata |
| `getTabs()` | Bounded tab summaries |
| `getHistory()` / `getBookmarks()` | Browser state |
| `setPreferences(prefs)` | Safe UI/locale/zoom/privacy preferences |
| `clearSiteData(scope)` | Explicit user-initiated profile/site-data cleanup |
| `setVisibility(visible)` | Browser audio/focus lifecycle |
| `shutdown()` | Orderly stop and private state release |

The IPC layer must authenticate the calling UID, bind the session to the app lifecycle, bound message/frame sizes, apply timeouts, redact secrets and close on frontend/backend disconnect. Do not expose unrestricted CDP or shell commands to the RHMI app.

The full website/player stays inside Chromium. DriveMedia does not need YouTube Data API or VK oEmbed to make the five services usable as websites.

## 5. USB media adapter architecture

```text
Library UI
  ├─ USB Mass Storage adapter
  │     └─ authorized volume/media API → opaque read-only file handle
  └─ USB Phone adapter
        ├─ Android MTP/PTP adapter
        └─ documented BMW/iPhone media-provider adapter
              │
              ▼
        Media item model
              │
              ▼
      Capability/codec probe
              │
              ▼
      Shared DriveMedia player
```

No adapter is allowed to invent a mount path or open arbitrary files under a guessed directory. It must use an MGU/OEM-supported enumeration API or a validated least-privilege storage interface.

### USB Mass Storage
Use read-only listing, metadata, open-stream and close operations. Handle volume removal while playing, permission denial, large directories, filesystem variants and unsupported files. Never write to the disk.

### USB-connected phone
Treat as an independent protocol adapter. Android MTP is not block storage; iOS uses separate device/media protocols or a BMW-provided media interface. If the MGU does not expose a documented route to third-party apps, show the phone as connected-but-unavailable with a precise explanation. Do not gain root or bypass sandbox permissions.

The domain registry lives in `apps/drivemedia/media-sources.js`. It normalizes media metadata and requires opaque item handles. It does not expose a fake mount path or claim device discovery has been tested.

## 6. Media and safety boundaries

- Browser websites use their own HTML5/official players.
- Local videos use a verified DriveMedia decoder/render/audio pipeline.
- DRM-protected content only works when the provider and platform supply an authorized, compatible path. No DRM circumvention.
- Video on driver-visible displays is blocked while moving and on stale/unknown vehicle state.
- A browser fullscreen API cannot override the DriveMedia vehicle safety gate.
- USB/phone sources are read-only.

## 7. Implementation phases and exit gates

### Phase A — Domain and UI contract (started)
- Website routes as top-level URLs in `browser-platform.js`.
- One shared browser session contract.
- Separate USB mass-storage and phone-MTP source models.
- Tests for URL policy, service routing and media source failure states.

### Phase B — Browser source integration (not started)
- Pin upstream code to reviewed commit.
- Review upstream modules, dependencies, licenses and private socket/UID policy.
- Fork/port front-end and backend as DriveMedia, or implement an authenticated app UID contract.
- Build exact Store packages for ID7/x86_64.
- No BMW SDK or unreviewed binaries committed.

### Phase C — PC runtime parity
- Run the same browser runtime and IPC protocol on PC.
- Verify five top-level sites, tabs, iDrive input simulation, cookies, navigation and lifecycle.
- Validate browser engine version and native dependencies separately from ordinary desktop Chrome.

### Phase D — MGU integration
- Verify app identity/UID, HMI renderer, frame transport, audio manager, focus, sleep/wake and network on the exact G20 firmware.
- Test ordinary unprotected HTML5 video per service.
- Document services/qualities that do not work because of browser version, codec, DRM, authentication or provider policy.

### Phase E — Local storage
- Confirm data-capable USB ports, supported filesystems and factory media behavior.
- Validate a third-party read-only USB mass-storage API on MGU.
- Implement/validate phone MTP/PTP or OEM media provider separately.
- Test removal and interrupted playback.

## 8. Sources and implementation references

- [pllanaio/mgu-browser](https://github.com/pllanaio/mgu-browser) — candidate native Chromium browser codebase.
- [Browser architecture](https://github.com/pllanaio/mgu-browser/blob/main/docs/ARCHITECTURE.md).
- [Browser headunit readiness](https://github.com/pllanaio/mgu-browser/blob/main/docs/HEADUNIT_READINESS.md).
- [Browser Store package notes](https://github.com/pllanaio/mgu-browser/blob/main/docs/MGU_STORE.md).
- [BMW G20 USB connection overview](https://www.bmw3g20.com/usb_connection-2937.html).
- [BMW G20 USB video playback and formats](https://www.bmw3g20.com/general_information-3226.html).
