# DriveMedia — Browser and Media Source Compatibility

**Research/update date:** 2026-12-07  
**Target:** BMW G20 330i xDrive 2022 USA, MGU / iDrive 7  
**Product direction:** one integrated Chromium browser shell plus read-only local media sources

## 1. Product decision

All five requested services must run as complete websites **inside DriveMedia**. Each tile is a top-level navigation in one shared browser session. Their service-owned navigation, account/login, catalogue, search and player UI remain the website's own implementation.

| Service | DriveMedia route | Responsibility |
|---|---|---|
| YouTube | `https://www.youtube.com/` | Complete YouTube website in shared Chromium |
| Rutube | `https://rutube.ru/` | Complete Rutube website in shared Chromium |
| VK Видео | `https://vkvideo.ru/` | Complete VK Video website in shared Chromium |
| Media Station X | `https://msx.benzac.de/` | MSX web app in shared Chromium; user configures a Start Parameter / portal |
| ZONA | `https://w1.zona.im/` | Complete ZONA website in shared Chromium; MSX route `m.zona.ms` is an alternative portal hand-off |

The app must not launch separate provider applications or external browser windows as the primary route. It must not use a custom iframe video player or API result list as a substitute for the complete website.

## 2. Browser engine candidate

The public community project [pllanaio/mgu-browser](https://github.com/pllanaio/mgu-browser) is a relevant implementation candidate. Its native OAP frontend renders browser frames into the MGU HMI, while a separate browser backend controls a Chromium engine. The reviewed source commit is `fe5398a284e701a14a2cc2e13217e3c1a5467ee3`; its `apps/mgu_browser/app.json` declares version 0.16.1.

The project documents:
- native iDrive-oriented browser chrome and page interaction;
- a separate Chromium engine with HTML/CSS/JavaScript;
- tabs, browser profile/site data, cookies, navigation, input, video and fullscreen;
- local file transfer via a paired phone over the local WLAN (not USB file-system/MTP access);
- an experimental Store packaging path with additional runtime and renderer dependencies.

The project documentation distinguishes local/automated test results from exact headunit validation, and does not claim that every provider or protected stream works. It also documents that a Widevine CDM is not bundled/authorized with the browser engine. Therefore a site may load while a particular protected video cannot play.

### Critical integration boundary

The existing MGU Browser backend uses a private Unix socket and authenticates a particular registered frontend UID. Its source does not expose a documented public API that any arbitrary OAP app can call. Installing the standalone Browser app beside DriveMedia and attempting to access its private socket would not meet the product requirement and may be rejected by the backend's peer-UID check.

A real DriveMedia integration therefore requires:
1. a reviewed fork/port of the Browser native frontend and required runtime code, with DriveMedia identity and HMI; or
2. an explicit authenticated IPC contract added to the runtime, with a registered DriveMedia UID and a bounded operation set.

The first option is the current implementation direction. Do not copy proprietary BMW SDK files, prebuilt browser binaries or third-party components without their license/redistribution review. Upstream MIT project code, Chromium and each bundled library have separate license obligations.

The present DriveMedia OAP entry point still lacks the integrated Chromium service. The route registry in `apps/drivemedia/browser-platform.js` defines the expected navigation contract; it does not create a browser engine by itself.

## 3. Provider behavior and verification plan

Each provider is tested as a website, not as a separate media API.

| Test | YouTube | Rutube | VK Видео | MSX | ZONA |
|---|---|---|---|---|---|
| Home page loads in DriveMedia Chromium | Pending | Pending | Pending | Pending | Pending |
| Navigation, focus and forms via iDrive | Pending | Pending | Pending | Pending | Pending |
| User's own sign-in flow | Pending | Pending | Pending | N/A / portal-specific | Pending |
| Search on provider website | Pending | Pending | Pending | Portal-defined | Pending |
| Ordinary public video playback | Pending | Pending | Pending | Portal-defined | Pending |
| Audio focus / BMW output | Pending | Pending | Pending | Pending | Pending |
| Resume, fullscreen, sleep/wake | Pending | Pending | Pending | Pending | Pending |
| Protected/DRM content | Not assumed | Not assumed | Not assumed | Portal-defined | Not assumed |

A site home page opening is not a successful playback test. A video player being visible is not proof of working audio, codecs, account authentication or DRM support.

## 4. Local USB media sources

BMW G20 user documentation describes factory USB media and video playback. The documented video format examples include MP4, M4V, AVI, WMV, XVID and H.264. This is a fact about the factory media system and does not establish third-party OAP filesystem permissions or a supported app-level mount API.

DriveMedia defines two distinct read-only source adapters:

### USB Mass Storage
- Enumerate only storage volumes/files exposed through an authorized MGU/OAP or BMW media interface.
- Do not assume Linux mount paths such as `/media`, `/mnt/usb` or `/run/media`.
- Read-only enumeration and file streaming; no write, delete, rename or format operations.
- Identify codecs via file metadata/probing and the actual decoder capabilities.
- Validate insertion/removal, large directories, multiple USB ports, filesystem and unsupported-device behavior.

### USB-connected phone
A phone is not a USB mass-storage disk. Android MTP and iPhone/BMW media integration require a separate documented protocol adapter. The current source registry keeps phone MTP/PTP distinct from USB Mass Storage and returns a clear unsupported state when the adapter is absent.

A paired-phone transfer feature found in a browser project uses WLAN/QR pairing; it is not evidence of USB MTP support and does not satisfy the requested USB connection by itself.

## 5. Runtime and media verification order

1. Confirm the installed MGU Store, OAP/Node runtime, processor architecture, available storage, renderer and exact firmware on the user's G20.
2. Build the DriveMedia-integrated Chromium frontend/runtime with the correct OAP app identity; prove private IPC, process lifecycle, HMI rendering and iDrive input.
3. Prove plain HTTPS pages, cookies, forms, same-session navigation and tab state.
4. Test YouTube, Rutube, VK Видео, MSX and ZONA home sites; then verify the website's own login/search.
5. Test ordinary public HTML5 video, supported codec profiles, seek/fullscreen and BMW audio output.
6. Verify website behavior across sleep/wake, backend restart, network loss and provider session expiry.
7. Implement and validate read-only USB mass-storage enumeration; separately implement phone MTP/PTP/BMW media-provider support.
8. Verify motion-state shutdown. Never allow the browser engine to bypass the parked-only display policy.

## 6. Safety, privacy and non-goals

- No raw media-stream scraping, DRM decryption/circumvention, paywall bypass or credential harvesting.
- No disabling browser TLS checks, sandbox or same-origin policy to make a site work.
- No provider API keys required for ordinary website use. Provider accounts are authenticated through the provider's own site.
- No direct CAN writes or undocumented vehicle control.
- Video on driver-visible displays is blocked while moving. Missing/stale/contradictory signals fail closed.
- USB/phone sources are read-only unless a future explicitly reviewed use case establishes otherwise.
- Do not bundle or redistribute a proprietary BMW SDK or an unauthorized DRM/CDM component.

## 7. Source references

- [MGU Browser source](https://github.com/pllanaio/mgu-browser) — native Chromium browser candidate and implementation reference.
- [MGU Browser architecture](https://github.com/pllanaio/mgu-browser/blob/main/docs/ARCHITECTURE.md) — frontend/backend/Chromium division and runtime limitations.
- [MGU Browser headunit readiness](https://github.com/pllanaio/mgu-browser/blob/main/docs/HEADUNIT_READINESS.md) — separation of desktop/emulator checks from physical headunit validation.
- [MGU Browser Store installation](https://github.com/pllanaio/mgu-browser/blob/main/docs/MGU_STORE.md) — experimental ID7/x86_64 package dependencies and distribution notes.
- [BMW G20 USB connection](https://www.bmw3g20.com/usb_connection-2937.html) and [USB video playback](https://www.bmw3g20.com/general_information-3226.html) — factory USB media capabilities and format examples.
