# DriveMedia — Provider Integration Matrix

**Research date:** 2026-12-07  
**Product target:** BMW head units with a compatible MGU Store / OAP application runtime  
**Initial native UI profile:** MGU ID7; additional HMI families require their own RHMI resources and capability qualification  
**UI model:** native RideTube-style service client; no general-purpose browser or provider website as the app shell

## 1. Product and compatibility rule

DriveMedia is not a featureless five-link launcher. Each tile opens a service-specific experience with that service's real catalogue concepts, account state, navigation, metadata, playback behavior and supported controls.

The platform is vehicle-model agnostic: no vehicle model, VIN, market or firmware version is hard-coded into provider logic. At runtime it resolves an HMI/resource profile and probes native HMI/input, internet, audio route, video surface/decoder, vehicle-state signals, secure storage and USB protocols. ID7 is the reference profile because RideTube documents an ID7/MGU deployment. ID8 and other HMI families can use the same domain/provider core when a matching RHMI resource profile is supplied and qualified. An installable app runtime alone does not prove that a particular renderer, audio route or decoder is compatible.

## 2. Service capability overview\n\nProvider capability is reported from the actual adapter operations available at runtime. A loaded adapter does not mean that login, catalogue access, playback or target-HMI output has been verified. Unsupported controls are hidden rather than simulated.

| Service | Native DriveMedia experience | Account model | Content discovery | Playback route | Current boundary |
|---|---|---|---|---|---|
| YouTube | Home, Explore, Subscriptions, Library, channels, playlists, Shorts, live, search | Google TV/limited-input device authorization | Official YouTube Data API for permitted metadata/account resources | Official YouTube player route unless a separately approved native route is established | Data API does not provide video media streams; unofficial extraction is not treated as an approved default |
| RUTUBE | Home/showcases, topics, TV shows, movies, live, user channels, playlists | Partner/provider authorization; no general native consumer OAuth flow confirmed | Official Showcase API: feed tabs/resources and paginated result cards | Official RUTUBE player/integration; preserve its controls and ads | Public Showcase API is partner-facing and not a complete consumer-account API |
| VK Видео | User/community video library, albums, clips, comments, video details | VK ID OAuth / user token where granted | VK API video methods; exact search access is verified per current API schema | VK-authorized player/route; custom extraction unverified | video.get, video.getAlbums, video.getComments are documented; do not assume undocumented video search |
| Media Station X | Native JSON portal: start parameter, menus, nested content pages, grids/lists, media actions | Per-portal; MSX itself has no central user account | Portal-defined JSON structures and actions | Common player for supported HTTPS media actions; resolver/plugin actions run only in a constrained runtime | Arbitrary portal JavaScript is not executed with host privileges |
| ZONA | Named native Zona portal profile, launched through MSX start parameter m.zona.ms | Zona account handled by the portal's own login flow | Zona portal's MSX menu/content data | Portal-defined MSX playback actions | No separate public native Zona API is assumed |

## 3. YouTube

### Native sections

- Home and Explore/trending shelves.
- Subscriptions and channel pages.
- Search, video details, related videos and playlists.
- Library: supported portions of History, Watch later, Liked videos and user playlists.
- Shorts and live video where the provider API and playback path expose them.
- Account state, sign-in/out and profile.

### Authentication and data

Google documents OAuth 2.0 for TV and limited-input devices. This is the preferred sign-in model for an automotive HMI: show the verification URL and user code on the car, complete consent on a phone, poll the device flow, and never ask for the Google password inside DriveMedia. This flow supports a limited set of scopes, including youtube and youtube.readonly.

YouTube Data API public search/details and authenticated channel/playlist resources are catalogue APIs. They do not return an authorized raw video stream for a custom decoder. The account flow and the playback route are separate capabilities.

### Playback boundary

RideTube is a useful implementation reference, but its unofficial yt-dlp / internal-interface route is not an official YouTube native SDK. Its GPL-3.0-or-later license also does not grant permission to ignore YouTube terms. DriveMedia must not scrape, bypass DRM, bypass paid access, defeat restrictions or falsely present an extractor as an official API. For a release, use a playback route permitted by YouTube's current terms and supported by the HMI; otherwise show content metadata and clearly report that playback is unavailable in the current profile.

Sources:
- [YouTube Data API — authorization](https://developers.google.com/youtube/data/guides/authentication)
- [OAuth 2.0 for TV and limited-input devices](https://developers.google.com/identity/protocols/oauth2/limited-input-device)
- [RideTube README and tested ID7 requirements](https://github.com/JustAnotherPU/ridetube)

## 4. RUTUBE

### Native sections and data model

RUTUBE's official ShowcaseTutorial describes editorial showcases built from tabs and one or more card sources. A showcase feed at /api/feeds/{slug} supplies the showcase metadata and tabs; each tab can contain multiple resources, and each resource supplies a URL for its card list. Source responses are paginated (next, previous, has_next, results) and can represent TV shows, latest episodes, people, tags, user channels and card groups. DriveMedia therefore needs native shelves/tabs with deferred loading, merged/sorted cards and pagination—not a generic flat video search.

### Account and playback

The Showcase API is useful for partner-approved catalogue presentation, but it does not constitute a complete documented consumer account API. Subscriptions, history, Watch later, playlists and private items must be enabled only through a provider-approved account contract.

RUTUBE's custom-integration guidance says a platform integrating its player must not interfere with its operation beyond the public player API. Ad delivery must not be hidden or removed. The shared DriveMedia player controller can coordinate lifecycle, focus and timeline, but a RUTUBE-owned player surface is required where the official integration contract requires it. Do not fetch hidden media URLs and decode them with a private player as an assumed substitute.

Sources:
- [Official RUTUBE ShowcaseTutorial](https://github.com/rutube/ShowcaseTutorial)
- [RUTUBE custom player integration requirements](https://rutube.ru/info/platforma/)
- [RUTUBE embed FAQ](https://rutube.ru/info/embed/)

## 5. VK Видео

### Native sections and data model

The VK API schema documents user-token video methods including video.get for video details/lists, video.getAlbums for albums, and video.getComments for comments. These support native profile/library, community/user collections, album pages, details and comments where the granted user token and item permissions allow them.

Do not infer that every VK Video feature exists in the documented API. In particular, implement search only through a currently documented and permitted endpoint; do not invent or silently depend on a hidden video.search method. Map clips, live streams, replays and ordinary videos as separate content types when the provider exposes them.

### Authentication and playback

Use a VK ID OAuth flow with anti-CSRF state, PKCE where supported, bounded token lifetime and secure token storage. A user token is not to be treated as a permanent API key. The public API schema identifies user-token requirements for video.get and related methods.

Video metadata access does not automatically grant the right to extract a direct media URL. The player adapter must use the route permitted by VK for the content and the client type. If playback cannot be authorized, do not claim that a visible catalogue card is playable.

Sources:
- [VK official API method schema — video.get and related methods](https://github.com/VKCOM/vk-api-schema/blob/master/video/methods.json)
- [VK API documentation](https://dev.vk.com/)

## 6. Media Station X (MSX)

MSX is a JSON-described media-page runtime rather than a single video catalogue. The native DriveMedia MSX renderer must support:

- start parameters and portal setup;
- menu root objects and menu items;
- content root objects, pages, grids and lists;
- images, text, links, audio and video items;
- nested menu/content navigation and back stack;
- pagination/request actions and supported resolver actions;
- portal-defined sign-in screens and session state.

The app must render these objects in DriveMedia's native RHMI UI. It is not to open the MSX website or run an unrestricted browser. Plugin actions require an explicit compatibility layer with a restricted API, host isolation and domain/action allowlists. Unsupported plugin features must be visible as unsupported instead of executing arbitrary code with application or service privileges.

Sources:
- [MSX Wiki — Welcome and API overview](https://www.msx.benzac.de/wiki/index.php?title=Welcome)
- [MSX official information](https://msx.benzac.de/info/)

## 7. ZONA

ZONA is a named service tile, but its integration path is the documented MSX portal rather than an invented direct API. The official Zona help page describes configuring Media Station X with the Start Parameter m.zona.ms. DriveMedia should therefore ship a zona portal preset that opens this MSX configuration in the native MSX renderer.

The portal owns its catalogue model, categories, films/series, episode details, account prompts and supported playback actions. The ZONA user agreement describes its own account/login system and content rights; DriveMedia must not capture raw user passwords or bypass its portal's authorization and licensing checks. The Zona web version is not a substitute for native portal support.

Sources:
- [Zona official help — Media Station X setup and m.zona.ms](https://az1.zona.pub/faq)
- [Zona user agreement](https://az1.zona.pub/useragreement)

## 8. Shared account/security model

account-manager.js defines a common sign-in lifecycle but delegates actual authorization to each service adapter:

- device-code and QR flows for services that support them;
- authorization-code flows with state validation and PKCE where supported;
- pending/expired/denied/authorized states;
- token refresh and provider revocation;
- credential storage only through a platform secure-vault adapter;
- sanitized profile data returned to HMI; access/refresh tokens never returned to the UI or written to logs/settings.

The account coordinator is implemented as a contract and testable flow manager. A persistent MGU secure-vault implementation and real service OAuth clients are not yet connected. Providers with no documented native login flow remain explicitly unavailable until an approved method is established.

## 9. Native content model and HMI

content-model.js preserves service semantics rather than reducing everything to a generic video tile: videos, shorts, live items, films, series, episodes, channels, playlists, albums, collections, people, tags, and MSX text/image/link/audio items. It also retains poster/landscape art, year, age rating, genre, season/episode, views, progress, live state and sign-in requirement.

The UI renders these entities as provider-specific tabs, shelves, grids, details and account/library pages. Unsupported fields are omitted; no placeholder or fabricated catalogue data is displayed.

## 10. HMI/runtime compatibility matrix

| Profile | Status | Notes |
|---|---|---|
| BMW MGU ID7 | Initial implementation profile | RideTube documents a working OAP/RHMI app path on one G05/ID7 configuration. Each renderer/audio/decoder capability still requires detection and qualification. |
| BMW MGU ID8 | Recognized, not yet DriveMedia-qualified | MGU Store deployment metadata can distinguish ID8, but DriveMedia needs its own ID8 RHMI resource set and player/input test profile. |
| Other head-unit/app runtime | Unsupported until added | A car model name or ability to install an unrelated app is not sufficient. Add an explicit HMI profile and adapters first. |

Each profile independently reports native UI, network, rotary/touch input, audio route, video surface, decoder, vehicle signals, USB and secure-storage features. A vehicle model is never used as a proxy for these features.

## 11. Release gates

A service/profile combination is supported only after all of the following pass:

1. Native catalogue and account pages render from real provider data.
2. Search, pagination, categories, collections, channels, series/episodes and account shelves behave according to provider capabilities.
3. Authentication can be completed, refreshed, signed out and revoked without exposing secrets.
4. Playback uses the provider-authorized route, keeps required branding/ads, reports errors correctly and works with the shared playback session.
5. Codec, audio focus, pause/resume/seek, renderer, HMI input and sleep/wake are tested on that HMI profile.
6. Unsupported/private/region-locked/DRM items fail explicitly; no access restriction is bypassed.
7. PC unit tests are supplemented by real device qualification evidence.

A successful API response is not proof of playback. A successful install is not proof that all MGU features are available.


## 9. DriveMedia sign-in UX and credential policy

DriveMedia supports a provider-neutral authorization presentation contract with provider-specific flows:

- **QR sign-in:** when a provider returns a HTTPS verification URL or QR payload, the HMI may render it using the platform-injected `qrCodeRenderer`. The renderer contract is `render(payload, { width, height, margin })` and returns an image/canvas accepted by the native HMI image API. The payload is restricted to HTTPS and bounded in length. If the target runtime has no QR renderer, DriveMedia falls back to the provider's verification URL and user code; it never sends the authorization URL to a third-party QR-generation website.
- **Phone confirmation:** the phone opens the provider-owned authorization page and the user approves access there. Device-code flows are polled according to the provider's interval and expiry rules.
- **OAuth callback:** authorization-code providers must return the callback to a registered HTTPS redirect/companion bridge. State and PKCE are checked before exchanging the code. The current VK ID adapter has this OAuth/PKCE exchange contract; the callback relay to an automotive HMI remains a platform integration requirement.
- **Username/password:** DriveMedia does not provide a generic credential form and does not ask users to type Google, VK, RUTUBE or Zona passwords into DriveMedia. A provider may expose an embedded/native password form only if its official integration contract explicitly permits direct credential collection and authentication. No current provider adapter advertises that permission. For OAuth providers, credentials are entered only on the provider's own HTTPS sign-in page.
- **MSX/ZONA/RUTUBE:** authentication remains portal- or partner-managed until the portal/provider exposes a documented supported flow. No fake local login form is shown.

Tokens and refresh credentials are kept in the injected encrypted vault. Public HMI state contains only the provider, challenge mode, verification URL/code, expiry and sanitized profile. Secrets, passwords, device codes and OAuth callback values must be redacted from logs. A missing secure vault disables sign-in rather than falling back to plaintext storage.

The QR-renderer hook is implemented and unit-tested with an injected renderer; it does not mean every MGU runtime already ships a QR encoder. Each RHMI profile must supply and qualify a local QR renderer before the in-car QR tile can be marked available.
