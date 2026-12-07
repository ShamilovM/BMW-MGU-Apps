# DriveMedia Browser & Native Preview

This is a development-only browser harness. It is not part of the native MGU/OAP application bundle and does not embed a browser in the vehicle.

## Run on Windows

From the repository root:

```powershell
npm run preview
```

Open http://localhost:4173

Node.js 18+ is required. No third-party npm dependencies are used.

## Modes

- **Browser Preview** — responsive desktop/mobile layout for rapid UI iteration.
- **Native Preview** — MGU-style dark screen simulation. ID7 uses a 16:9 viewport; ID8 uses a wider simulated viewport. These are design profiles, not firmware or RHMI emulators.
- **Vehicle state** — parked, moving, or unavailable. The demo player is only enabled for the parked state and is stopped when the state changes to moving/unknown.

## Explicit limitations

The preview reads provider integration, authentication, catalogue and playback capability metadata directly from the native DriveMedia provider registry and experience models through its local `/api/config` endpoint. The browser harness runs the real `provider-view-model.js` and `provider-engine.js` against isolated mock provider adapters. The visible catalogue cards remain clearly labelled demo data; the model endpoint exercises sections, catalogue pages, search, details, collections, account pages, pagination and back navigation without network access. No provider API, login, OAuth callback, network media stream, codec, BMW audio route, RHMI resource, vehicle signal or native decoder is connected. The preview does not qualify compatibility with any car. Native DriveMedia remains a separate OAP/RHMI application.

The preview is intentionally dependency-free and does not load external scripts, fonts, images or media.
