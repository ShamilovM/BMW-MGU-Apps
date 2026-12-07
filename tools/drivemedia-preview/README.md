# DriveMedia Browser Preview

Development-only browser harness. It is not part of the native MGU/OAP bundle and does not embed a browser in the vehicle.

## Run on Windows

```powershell
npm.cmd run preview:check
npm.cmd run preview
```

Open http://localhost:4173. Keep the terminal open while testing.

Node.js 18+ is required. No third-party npm dependencies are used.

## UI

The launcher opens directly on the five service tiles: YouTube, Rutube, VK Видео, Media Station X and ZONA. Select a service to enter its own sections, catalogue and search view. Use arrow keys, Enter and Escape, or click/tap.

The browser harness is a UI and provider-model test surface, not an RHMI emulator or in-car compatibility test.

## Demo mode (default)

Without environment configuration, the preview uses isolated mock adapters and DEMO catalogue data. It does not contact provider services, authenticate users or play media.

## Live catalogue mode (opt-in)

The preview can use the native provider runtime instead of mock adapters. Set environment variables in the same PowerShell window before starting the server:

```powershell
$env:DRIVEMEDIA_LIVE_PREVIEW = "1"
$env:DRIVEMEDIA_YOUTUBE_API_KEY = "YOUR_RESTRICTED_YOUTUBE_DATA_API_KEY"
$env:DRIVEMEDIA_RUTUBE_SHOWCASE_SLUG = "YOUR_PARTNER_APPROVED_SHOWCASE_SLUG"
$env:DRIVEMEDIA_REGION_CODE = "RU"
npm.cmd run preview
```

Only set a YouTube API key restricted to the YouTube Data API v3 and to the appropriate development environment. Never commit keys, tokens, client secrets or .env files. Do not paste credentials into chat.

Live-mode coverage and prerequisites:

- YouTube: public catalogue and search use the official YouTube Data API v3 and require a Google Cloud API key with the API enabled. Private account data needs the official TV/limited-input OAuth client and the production secure-vault/callback integration. The Data API does not provide raw media streams; playback is not enabled by this catalogue connection.
- RUTUBE: live showcase tabs and cards require a valid partner-approved Showcase slug. This does not grant consumer login or a native playback entitlement; those require a provider-approved player/partner integration.
- VK Видео: the catalogue adapter requires an authorized VK user token and owner identity. The browser preview does not provide the production encrypted vault or registered VK ID callback bridge, so authenticated VK library access is not available merely by enabling live mode.
- Media Station X / ZONA: the native MSX JSON runtime can load HTTPS Start Objects. ZONA uses the documented m.zona.ms portal start parameter. Portal-specific authentication, actions and media playback remain defined by the portal and are not guaranteed by loading its JSON catalogue.

Live mode is not proof of playback, provider approval, or BMW compatibility. It must not be used to bypass DRM, provider restrictions or the parked-only video safety policy. A real BMW player/audio/video route and secure credential vault still require separate native integration and hardware qualification.
