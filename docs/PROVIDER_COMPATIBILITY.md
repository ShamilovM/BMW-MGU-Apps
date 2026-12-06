# DriveMedia — Native Provider Compatibility

**Research date:** 2026-12-07  
**Target:** BMW G20 330i xDrive 2022 USA / MGU ID7  
**Product model:** native OAP client and shared media pipeline; no in-app browser

## 1. Provider status overview

| Provider | Native integration model | Evidence / candidate | Current DriveMedia status |
|---|---|---|---|
| YouTube | Native catalogue/search/account adapter + common player | RideTube demonstrates a native YouTube client; it uses unofficial extraction/internal interfaces | Architecture reference reviewed; adapter not implemented; ToS/security review required |
| Rutube | Provider adapter + common player | Current yt-dlp supported-extractor list includes Rutube videos, channels, playlists, tags and movies | Extractor candidate; no DriveMedia adapter or target-car playback test |
| VK Видео | Provider adapter + common player | Current yt-dlp list includes VK; recent issue reports show extraction failures | Candidate with known instability; no DriveMedia adapter or target-car playback test |
| Media Station X | Native JSON menu/content renderer + action resolver | Official MSX API documents menus, content pages/items and video/audio actions | Initial safe JSON parser added; full UI renderer and playback action resolver not implemented |
| ZONA | Provider-specific native adapter + common player | Official help describes a ZONA web experience for TV; no public native catalogue/playback API established here | Integration route unverified; adapter not implemented |

## 2. YouTube

RideTube's README describes a feature-rich native YouTube client: home feeds, Subscriptions, Watch later, playlists, history, search, channels, chapters, device-code sign-in, SponsorBlock and a shared car-side player.

Its implementation uses unofficial mechanisms including yt-dlp and YouTube internal interfaces. This is a technical example, not an official YouTube native SDK. YouTube's Terms of Service permit viewing and the embeddable YouTube player but restrict automated access/scraping and downloading except where specifically authorized. An official embeddable player is not equivalent to extracting media URLs and decoding the stream in a custom player.

Decision for DriveMedia:
- Keep the provider adapter and common-player boundary.
- Do not copy RideTube source or blindly implement an unofficial extractor as a release feature.
- Review current YouTube terms, authentication policy and any applicable API permissions before choosing a native playback path.
- Never bypass DRM, paid access, download restrictions or technical protections.

Source references:
- [RideTube README](https://github.com/JustAnotherPU/ridetube)
- [YouTube Terms of Service — permissions and restrictions](https://www.youtube.com/t/terms)

## 3. Rutube

The current yt-dlp supported extractor index lists:
- Rutube video;
- Rutube channel;
- Rutube embedded videos;
- Rutube movies;
- Rutube person videos;
- Rutube playlists;
- Rutube tags.

The yt-dlp project explicitly warns that supported-site entries are not guaranteed and may break when websites change. Every URL class, region, account requirement and output format must be tested. The first adapter can use a pinned, audited extraction helper only after its use is reviewed for provider terms and security.

Source:
- [yt-dlp supported sites](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md)

## 4. VK Видео

The current yt-dlp extractor index lists VK routes (including user videos and wall posts). However, a Russia-region issue opened on 10 July 2026 records a VK Video extractor error caused by a missing \`params\` key. This shows why an extractor list is not a guarantee of working playback.

DriveMedia must test:
- public video URLs;
- clips and wall-post videos where supported;
- creator/user video lists;
- playlists/collections if available;
- login-required, age-restricted, live and replay content separately;
- token/cookie refresh and regional failures.

The adapter should return specific provider errors and avoid infinite retries. It must not store passwords in the HMI or normal preferences.

Sources:
- [yt-dlp supported sites](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md)
- [VK extractor issue #17194](https://github.com/yt-dlp/yt-dlp/issues/17194)

## 5. Media Station X

Official documentation describes Media Station X as a cross-platform, JSON-based media-page application. It contains no content catalogue by itself; the owner configures or opens JSON media pages.

The official API documents:
- Menu Root Object, Menu Item Object;
- Content Root Object, Content Page Object, Content Item Object;
- basic media actions such as \`video:{URL}\` and \`audio:{URL}\`;
- navigation actions such as \`menu:data\`, \`content:{URL}\`, and \`content:data\`;
- plugin/resolver actions such as \`video:plugin:{URL}\` and \`video:resolve:{REQUEST_ACTION}\`.

DriveMedia's first safe subset lives in \`apps/drivemedia/msx-json.js\`. It parses native menu/content JSON and classifies basic HTTPS video/audio actions. It deliberately refuses arbitrary plugin execution and rejects HTTP media URLs. The full MSX UI renderer, nested-content loading, request actions and permitted resolver integration remain to be implemented.

Sources:
- [MSX overview](https://msx.benzac.de/info/index.html)
- [MSX Wiki](https://www.msx.benzac.de/wiki/index.php?title=Welcome)
- [MSX Content Root Object](https://www.msx.benzac.de/wiki/index.php?title=Content_Root_Object)
- [MSX Content Item Object](https://www.msx.benzac.de/wiki/index.php?title=Content_Item_Object)
- [MSX Actions](https://www.msx.benzac.de/wiki/index.php?title=Actions)

## 6. ZONA

ZONA is treated as its own content provider, not an MSX parser and not a generic website in a browser. Its official help page identifies the TV web experience at \`w1.zona.im\` for newer models and \`w1.zona.plus\` for older TV models. That demonstrates a supported browser experience on some TV devices, but does not publish a native DriveMedia catalogue/search/playback API.

Until an authorized, documented native integration route is established:
- do not claim a native catalogue works;
- do not use a third-party mirror as the provider API;
- do not scrape hidden endpoints or protected playback URLs;
- do not bypass DRM, account/payment checks or technical restrictions.

Source:
- [ZONA official help — web version for TV](https://az1.zona.pub/faq)

## 7. Common player compatibility

Every adapter should return a normalized media descriptor only when it has a legitimate playable source:

- provider and media identifiers;
- title, duration, artwork and metadata;
- short-lived media URL/manifest;
- MIME type, container, codecs and resolution;
- URL expiry and supported tracks;
- DRM/authorization state.

The shared player then checks the target decoder's actual capabilities. A file extension or format label is not sufficient proof. DRM-protected media is rejected unless a licensed/authorized platform component is available. Stream URLs are volatile and must not be persisted in history/settings or copied into logs.

## 8. Target G20 qualification

RideTube's currently documented hardware test is one BMW X5 G05 MGU / ID7 firmware configuration. It is not a qualification of the user's G20. Before any provider is marked verified, record:
- exact MGU hardware and firmware identifiers;
- MGU Store/deploy/App Kit versions;
- OAP Node version and app UID;
- renderer version and video-layer interface;
- audio MediaPlayer/SOME-IP service availability;
- decoder hardware/codec capabilities;
- provider URL, region, account state and observed result;
- Park/movement/audio-focus and sleep/wake test results.

A successful PC unit test or a provider extractor working on Windows does not prove that the same provider plays on the G20 MGU.
