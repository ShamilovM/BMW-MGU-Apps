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