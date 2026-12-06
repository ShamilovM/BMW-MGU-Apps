# DriveMedia — integrated browser and media platform

**Target:** BMW G20 330i xDrive, model year 2022, USA  
**Head unit:** MGU / iDrive 7  
**Runtime:** BMW OAP/RHMI shell plus an integrated Chromium browser runtime (not yet ported into this app)

## Product model

DriveMedia is one browser/media platform. It is not five custom players or a menu that opens separate browser windows.

The five service tiles navigate the complete official websites in one shared browser session:

- YouTube — `https://www.youtube.com/`
- Rutube — `https://rutube.ru/`
- VK Видео — `https://vkvideo.ru/`
- Media Station X — `https://msx.benzac.de/`
- ZONA — `https://w1.zona.im/`

The services provide their own search, login, account pages and video player. DriveMedia provides the browser shell, iDrive input/navigation, tabs, profile/session, history/bookmarks, media library, local playback and vehicle safety gate.

## Current source implementation

- Native MGU manifest with the five service shortcuts plus Browser and Library entries.
- `browser-platform.js`: top-level website route registry, HTTP(S)-only URL normalization, shared-browser navigation contract and an explicit error when no Chromium host is injected.
- `providers.js`: service tiles are now shared-browser site routes; provider-specific iframe/API integration has been removed from the core route.
- `media-sources.js`: separate read-only USB Mass Storage and USB Phone MTP/PTP source contracts. No guessed mount paths or file-system writes.
- Versioned settings model with safe defaults.
- Fail-closed parked-only gate and read-only vehicle-state adapter.
- Tests cover provider top-level URLs, address validation, shared browser navigation contract, USB/MTP source isolation and vehicle safety.
- Architecture and acceptance gates are in [DRIVEMEDIA_SPEC.md](../../docs/DRIVEMEDIA_SPEC.md) and [DRIVEMEDIA_BROWSER_PLATFORM.md](../../docs/DRIVEMEDIA_BROWSER_PLATFORM.md).

## Important integration status

**The actual Chromium engine is not yet integrated into this native DriveMedia app.** The current browser platform module is the domain/IPC contract; it does not draw web pages by itself.

The reviewed implementation candidate is [pllanaio/mgu-browser](https://github.com/pllanaio/mgu-browser). Its existing backend accepts a registered frontend app UID over a private Unix socket, so merely installing that separate Browser app would not provide an in-app DriveMedia browser. The browser frontend/runtime must be ported/forked for DriveMedia or a documented authenticated IPC contract must be added. See [browser platform decision](../../docs/DRIVEMEDIA_BROWSER_PLATFORM.md).

The native entry point currently reports this missing runtime honestly. It does not open a fake iframe, external browser or fabricated player.

## USB and phone media status

- USB Mass Storage: source contract and read-only item model are defined; actual MGU volume discovery/file opening remain unverified.
- Phone over USB: separate MTP/PTP/OEM media-provider source contract; no MGU phone adapter is implemented. A phone is not treated as a USB flash disk.
- Local PC file selection in the Browser Preview is only a desktop test harness. It does not prove BMW MGU filesystem access.

BMW factory USB media support and documented video formats do not automatically grant third-party OAP apps access to the same storage volume. Target adapter and codec tests are required.

## Tests and build

The repository test suite uses Node-compatible JavaScript for the OAP domain layer and runs in GitHub Actions. The MGU App Kit is pinned and BMW's proprietary SDK is supplied locally from the owner's own head unit; never commit or redistribute that SDK.

A successful CI run is a source/code check, not proof of Chromium rendering, USB access or playback in the target car.

## Safety

Video on driver-visible displays is blocked unless vehicle state is positively confirmed parked/stationary and an OEM-supported output route is verified. Missing, stale or contradictory signals fail closed. No setting can override this policy.
