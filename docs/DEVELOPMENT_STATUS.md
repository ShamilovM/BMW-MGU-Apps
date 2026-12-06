# DriveMedia Development Status

**Branch:** `feature/drivemedia-runtime-foundation`  
**Milestone:** M2 — Integrated browser platform foundation  
**Status:** Domain contract and PC UI prototype updated; native Chromium runtime integration pending

## Completed

- [x] Reframed the product as one integrated browser/media platform, not five custom players.
- [x] Replaced provider iframe/API connector assumptions with full-site top-level URLs in one shared browser session.
- [x] Added `apps/drivemedia/browser-platform.js`: provider routes, HTTP(S)-only address policy, search normalization and a strict shared-browser host contract.
- [x] The host contract throws an explicit `BROWSER_RUNTIME_UNAVAILABLE` error if Chromium is not injected. It does not pretend a browser engine exists.
- [x] Added `apps/drivemedia/media-sources.js`: separate read-only USB Mass Storage and USB Phone MTP/PTP source contracts, opaque file handles and media extension classification.
- [x] Updated the native OAP manifest with a Browser entry point and USB/phone media Library entry point.
- [x] Updated native provider actions so the app describes the integrated browser requirement instead of presenting separate iframe players.
- [x] Rewrote product specification, provider compatibility matrix, architecture and roadmap around the shared Chromium runtime and external media.
- [x] Removed the provider-specific YouTube/VK Companion Gateway and embed connector from the core product path.
- [x] Added tests for five full-site routes, address policy, shared navigation contract, unavailability without Chromium, read-only media source boundaries and missing USB adapter errors.
- [x] Rebuilt the PC Preview around one shared browser screen: address bar, Back/Forward/Reload/Home, tabs, site shortcuts and local media source entry points.
- [x] Tested preview navigation, service shortcuts, address normalization/search, tabs, local file import, player selection, simulated motion block and responsive layout with no JavaScript page errors.

## Not complete / not claimed

- Chromium is **not yet integrated into the native DriveMedia OAP app**. `browser-platform.js` is the domain/host contract, not the rendering engine.
- The MGU Browser candidate uses private IPC and a frontend UID check; DriveMedia needs a reviewed fork/port or an explicit authenticated IPC contract. A standalone Browser app beside DriveMedia does not meet the product requirement.
- The PC preview uses an iframe as a visual/navigation mock. Sites may block iframe embedding; this is not the final MGU rendering architecture.
- No live website sign-in or actual streaming playback has been proven on the target G20.
- USB Mass Storage device discovery and MGU file streaming are not yet implemented; no OAP mount paths are assumed.
- Phone USB MTP/PTP is a separate adapter and is not implemented. PC preview only uses the Windows file chooser if it exposes the selected device/files.
- BMW factory USB video playback documentation does not establish third-party OAP access.
- Actual codec, audio focus, sleep/wake, renderer and parked-only behavior require tests on the exact headunit firmware.

## Next milestone — native browser runtime

1. Confirm the user's installed MGU Store/deploy versions, headunit firmware, OAP Node version, architecture and storage.
2. Pin/audit the upstream Browser runtime, required packages and license obligations.
3. Port/fork the native frontend/runtime under the DriveMedia app identity, or agree an authenticated IPC contract that authorizes the DriveMedia UID.
4. Rebuild the same browser session in the MGU HMI, including Chromium rendering, iDrive input, address bar, tabs, cookie/session storage and lifecycle.
5. Test the five provider websites as ordinary top-level sites, including login/search/public playback and audio.
6. Implement and qualify USB Mass Storage read-only enumeration; implement phone MTP/PTP separately only if a supported protocol/API is available.

## Release gate

No DriveMedia release is described as fully functional until all five full websites run inside the same DriveMedia app, USB storage is read-only and tested, phone USB protocol behavior is verified, and safety/lifecycle tests pass on the target BMW G20 MGU firmware.
