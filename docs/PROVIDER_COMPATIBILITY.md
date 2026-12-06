# DriveMedia — Provider Integration Compatibility Matrix

**Research date:** 2026-12-06  
**Target:** BMW G20 330i xDrive 2022 USA, MGU / iDrive 7  
**Status:** Public provider integration methods researched; no provider has yet been validated on the target MGU runtime.

## Executive summary

A unified provider catalogue is feasible as an app concept. A single shared native player is not established for all five services. Public documentation describes iframe/embed or web-portal methods for several providers, which require an actual browser engine with JavaScript, frame support, media codecs and provider-required authentication/session behavior. The native BMW OAP/RHMI shell is not itself a browser.

DriveMedia must keep three separate capability states for each service:

1. **Open official service** — open the provider's own supported app/web experience using a verified MGU route.
2. **Official embedded playback** — use the provider's approved iframe/embed API inside a verified browser runtime.
3. **Unified native playback** — only where the provider supplies an allowed playback SDK/API and the car has a verified supported decoder/render path.

Never mark a provider working merely because its website or embed URL responds on a desktop browser.

## Provider matrix

| Provider | Documented integration route | What it could support | MGU-specific blocker / unknown | Initial disposition |
|---|---|---|---|---|
| YouTube | Official IFrame Player API / embedded player | Embedded video and permitted player controls; playlist or video selection through documented player parameters | Requires browser with HTML iframe, JavaScript and postMessage; provider account/device authorization and codec behavior on MGU are unverified | Browser/iframe feasibility test; no native stream extraction |
| Rutube | Official embed player at /play/embed/{video_id}; provider documents player parameters, quality q and a postMessage command interface | Official embedded public/link-only videos and some playback controls; available rendition quality can be requested | Requires browser iframe + JS; private video embed requires its access key; MGU browser support/session behavior unverified | Strong embed candidate, test browser first |
| VK Video | VK API schema documents video.getOembed, which returns an oEmbed player for a video URL | Official player embed URL for videos accessible to the authorized user | Requires browser iframe; access token scope, private-video access, regional availability and MGU support remain unverified | Embed candidate after API/app authorization review |
| Media Station X | Official MSX app is a cross-platform, JSON-driven white-label media-page application; it loads Start Parameter and JSON menu/content from an HTTP(S) host with CORS | Launch MSX as its own experience, or potentially load an approved DriveMedia-owned MSX start page if a supported route exists | MSX is not itself a video catalogue or universal stream API; no MGU app integration/deep link/browser handoff confirmed | Treat as a separate provider experience, not a native player backend |
| ZONA | ZONA help documents its HTML5 web version (w1.zona.im) and an MSX route using Start Parameter m.zona.ms for supported TV platforms | Open official web version in a supported browser or launch the MSX experience, where compatible | Browser HTML5/media support, content rights, codecs, auth and MGU browser route not yet verified | Web/MSX launch candidate only; do not extract streams |

## Official technical references

### YouTube
- IFrame Player API: https://developers.google.com/youtube/iframe_api_reference
- Embedded player parameters and requirements: https://developers.google.com/youtube/player_parameters

YouTube's embedded player requires a browser environment with the documented web features. DriveMedia must use the official embed/API rather than extracting raw playback URLs. The provider controls supported authentication and content rules.

### Rutube
- Official embedding FAQ: https://rutube.ru/info/embed/

RUTUBE documents:
- /play/embed/{video_id} iframe player route.
- Embed support for public and link-only horizontal videos and selected live/short-form cases.
- q quality parameter with the values currently documented by RUTUBE.
- A postMessage player command/event interface.
- A minimum embed viewport of 320 × 180 pixels.

These facts make Rutube the first candidate for an isolated browser iframe proof-of-concept after the MGU browser route is verified. They do not prove that the BMW OAP runtime can host it.

### VK Video
- VK API schema: https://github.com/VKCOM/vk-api-schema/blob/master/video/methods.json

The public schema documents video.getOembed, which returns an oEmbed player for a video URL and supports maxwidth/maxheight. The returned player still needs a compatible browser runtime.

### Media Station X
- Official overview: https://msx.benzac.de/
- Official Start Parameter Wiki: https://www.msx.benzac.de/wiki/index.php?title=Setup_Start_Parameter
- Official platform/API information: https://msx.benzac.de/info/

MSX is a white-label application, not a video provider by itself. It loads JSON-defined menus/content from an HTTP(S) location with CORS. A future DriveMedia integration may provide an MSX shortcut or an approved start-parameter landing page, but must not assume MSX can be embedded inside the OAP app.

### ZONA
- ZONA web/TV help: https://az1.zona.pub/faq
- ZONA user agreement / technical requirements: https://az1.zona.pub/useragreement
- ZONA web version: https://w1.zona.im/

ZONA's help describes its web version and an MSX setup route (m.zona.ms) for some TV platforms. Its terms describe a modern HTML5 browser requirement. This remains a browser/web route, not a native BMW OAP integration.

## Implementation order

1. **Browser capability gate:** identify an actual browser engine installed on the car and prove how DriveMedia can launch it or host content. Test controller focus, back navigation, TLS, cookies, audio focus, media decode, lifecycle and storage.
2. **First web playback proof:** Rutube public embed (documented embed URL and quality parameter) in a browser test shell. Keep the official player intact.
3. **YouTube proof:** official iframe player, permitted device/account authorization, player commands and content playback.
4. **VK Video proof:** obtain oEmbed metadata through the approved VK API and launch returned player URL in the browser test shell.
5. **MSX and ZONA:** verify their official launch/setup paths separately. Do not equate opening an MSX start page with universal compatibility.
6. Only after a provider works on the exact head unit, record its supported capability flags and expose corresponding DriveMedia settings.

## Explicit non-goals

- No scraping of provider pages to discover private stream URLs.
- No yt-dlp or equivalent extraction to bypass official player routes.
- No DRM decryption/circumvention, paywall bypass or credential harvesting.
- No false claim of offline/download support where providers do not offer an authorized mechanism.
- No sharing of provider passwords or cookies between apps.
- No user setting can bypass the parked-only rule on driver-visible displays or the cluster.

## Test record template

For each provider and each MGU firmware, record:
- exact provider/app/browser version and target firmware;
- route tested (official app, browser URL, embed);
- sign-in method and whether it survives app restart;
- video codec/profile, resolution, frame rate and DRM state;
- player controls, subtitles, audio language and seek behavior;
- iDrive controller/rotary navigation, back handling and focus;
- audio focus and sleep/wake recovery;
- result: verified, partially verified, unsupported, or not tested;
- redacted logs and reproducible steps.

## Implementation update — 2026-12-06

The DriveMedia source branch now contains `apps/drivemedia/provider-connectors.js` with tested URL/embed descriptor builders:

- **YouTube:** accepts a video ID or standard watch, short, shorts or embed URL and builds the official IFrame Player URL. Video catalogue search remains a separate integration and requires a restricted YouTube Data API key. The default `search.list` quota bucket is limited (currently 100 calls/day per project) and should be cached/proxied rather than called on every keystroke.
- **RUTUBE:** accepts a public or link-only video URL and builds the official `/play/embed/{id}/` URL. The optional `p` access key is preserved. These helpers do not claim a supported public catalogue/search API.
- **VK Video:** accepts a public `video-<owner>_<id>` URL or an official `video_ext.php` iframe code, preserving `hash` and `hd` when supplied. VK API oEmbed/catalog methods are authorization-dependent; user/service tokens must not be embedded in the app package or browser preview.
- **Media Station X:** represented as a separate JSON media-page application. It has no built-in content catalogue; a Start Parameter/hosted JSON portal is required.
- **ZONA:** exposes the official web version and documented MSX Start Parameter `m.zona.ms`. The app must not confuse this hand-off with verified BMW playback.

The standalone PC Browser Preview now has branded service cards, centered icons with the service name directly below, official iframe launch testing for YouTube/RUTUBE/VK Video, MSX/ZONA hand-off buttons, and the same simulated Park-only safety gate. This is a desktop-browser integration proof only. It does not confirm that the target G20 MGU has a usable browser/iframe renderer, provider cookies, required TLS/media codecs, or supported external-launch mechanism.

The next implementation milestone is a capability-checked browser/runtime adapter and provider-specific metadata/search. YouTube and VK catalogue/search need restricted credentials or a secure companion proxy. RUTUBE catalogue search remains blocked until a supported public API or partner interface is confirmed. Never use undocumented/private endpoints to fill this gap.


## Companion gateway implementation — 2026-12-06

A local Node.js 20 companion gateway has been added under `services/provider-gateway/`:

- `GET /v1/providers/youtube/search?q=...` calls the official YouTube Data API v3 `search.list` method. It requests video-only results with `videoEmbeddable=true`, normalizes metadata and returns official watch URLs. The API key is read from the gateway environment only. The default `search.list` quota bucket is 100 calls per day per Google Cloud project, so the gateway caches repeated searches and limits request frequency.
- `GET /v1/providers/vk/oembed?url=...` calls VK's official `video.getOembed` method, validates the returned iframe source and returns the official player URL. The VK access token stays on the companion server. The published VK schema lists user, open and service token types for this method; the appropriate token and video permissions must still be verified for the owner's account and selected videos.
- `/health` reports configuration presence only; it never returns secrets.
- The service binds to loopback by default, applies exact CORS allow-listing, per-IP rate limiting, a bounded in-memory cache, URL validation and upstream timeouts.

The companion gateway is source code only. It has not been deployed and is not yet called from the native BMW OAP app because the MGU network request adapter and in-car browser/render path remain unverified. It requires the owner's own restricted YouTube API key and VK access token in a local ignored `.env` file. Do not embed either credential in an app bundle or browser storage. CORS is not authentication; do not expose the port outside loopback without an authenticated reverse proxy and production-grade authorization/abuse controls.

The current CI run validated 29 native/core tests, 7 gateway tests, Node 8 syntax compatibility for the MGU JavaScript layer, Node 20 gateway syntax/tests, Python build helpers and JSON manifests. This is code-level validation only, not a successful live request to YouTube/VK or playback verification on the BMW head unit.


### Browser Preview v0.2.0

The standalone `DriveMedia-Browser-Preview.html` includes a configurable Companion Gateway URL in Settings, a Gateway health check, live YouTube catalogue-search UI and VK oEmbed metadata lookup UI. The web prototype can use the Node.js companion gateway when both are run locally over HTTP with the configured CORS origin. UI/API interaction tests were run using mocked gateway responses; no real user API key/token was available, so live YouTube/VK provider responses have not yet been verified. This HTML preview is currently a separate downloadable artifact and is not committed as a native MGU app or release package.
