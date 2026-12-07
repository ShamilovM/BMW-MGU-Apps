# DriveMedia — Native Multi-Provider Media Client

**Specification revision:** 4.0 — 2026-12-07  
**Product target:** BMW vehicles with a head unit that supports the MGU Store / OAP application runtime  
**Initial HMI profile:** MGU ID7; additional HMI families are selected by platform capability profiles, not by vehicle model/year/VIN  
**Product reference:** RideTube native YouTube client, extended to five provider modules

## 1. Product decision

DriveMedia is a **native multimedia application**, similar in structure and usage to RideTube. It is not a general-purpose browser, a website launcher, or a collection of iframe cards.

The user opens DriveMedia and sees five native service tiles:

1. YouTube
2. Rutube
3. VK Видео
4. Media Station X
5. ZONA

Selecting a tile opens a service-specific DriveMedia experience: its actual home/catalogue, search, categories, collections, content details, profile and account shelves. The common shell and playback session unify the experience; the playback backend is selected per provider and may use a provider-owned player surface when its integration terms require it.

DriveMedia supplies:
- native OAP/RHMI/canvas UI styled for MGU and controlled by iDrive;
- provider adapters for catalogue/search/details/account/resolution;
- a common catalogue-item model and common playback controls;
- one playback service/daemon with a shared playback session/controller and provider-qualified playback backends;
- a local media library, including USB sources when authorized access exists;
- history, favorites, continue watching and preferences;
- a fail-closed parked-only display-safety gate.

DriveMedia never becomes a generic browser: no address bar, tabs or provider website as the navigation shell. A dedicated provider-owned playback component is allowed only where required by that provider's official integration model; it remains inside the DriveMedia player screen.

## 2. RideTube reference architecture

The project [JustAnotherPU/ridetube](https://github.com/JustAnotherPU/ridetube) is the implementation reference for the overall shape of DriveMedia.

Its current public README and source show:
- a native custom OAP application with a TV-style home/feed/search/player UI;
- a separate car-side service/daemon controlled by a bounded local JSON-lines socket;
- provider-specific discovery/search/metadata and account logic running in the provider service;
- a shared video pipeline rather than a website being shown in a browser;
- audio routed through the BMW MediaPlayer and video frames decoded into the MGU renderer's video layer;
- a small, normalized app/service protocol for search, thumbnails, playback state, pause/resume/seek, quality and service health;
- a car-side fetch/cache lifecycle with bounded buffering and playback progress.

RideTube is documented as tested on one BMW X5 G05 MGU / ID7 firmware configuration. This supports an ID7 reference profile, not a blanket claim for every BMW model or every HMI family. Vehicle compatibility follows the installed app runtime, HMI resource set and probed playback capabilities.

The RideTube repository is GPL-3.0-or-later. If DriveMedia copies or adapts its code, the derivative must comply with GPL-3.0-or-later and preserve the required source/notices. The current DriveMedia work uses the architectural pattern as a reference and does not copy RideTube source files. A separate license decision and code-level review are required before porting any code.

## 3. Native DriveMedia architecture

```text
DriveMedia OAP / RHMI app
  ├─ Home (five service tiles)
  ├─ Native provider pages
  │    ├─ Home / catalogue / shelves
  │    ├─ Search and results
  │    ├─ Channel / collection / playlist
  │    ├─ Item details
  │    └─ Account / sign-in where supported
  ├─ Local media library
  │    ├─ USB Mass Storage
  │    └─ USB phone (MTP/PTP/OEM media provider)
  ├─ Player UI
  ├─ History / favorites / continue watching
  └─ Settings and diagnostics
           │
           │ bounded local IPC
           ▼
DriveMedia media service
  ├─ Provider registry and adapters
  │    ├─ YouTube
  │    ├─ Rutube
  │    ├─ VK Video
  │    ├─ MSX JSON page adapter
  │    └─ ZONA
  ├─ Normalized catalogue / metadata model
  ├─ Authorized media resolver / format selection
  ├─ Bounded fetch and playback buffer
  ├─ Shared media session / timeline / seek
  ├─ Audio route adapter → BMW MediaPlayer (if verified)
  └─ Video decoder → mgu-render video layer (if verified)
```

The app and the service exchange structured messages using a versioned, bounded JSON-lines envelope (`ipc-protocol.js`). The current wire codec validates message type/name/id, caps frames at 64 KiB and supports chunked reads; it does not yet create a socket or authenticate a peer. The HMI never receives provider passwords or long-lived private tokens. Short-lived media URLs, when a provider legitimately supplies them and their use is permitted, remain transient and are never written to normal app settings or logs.

The service should run with the minimum permissions required. Internet requests must use a dedicated least-privilege network identity. Avoid a root-running service when the required MGU deployment model permits an unprivileged daemon. IPC must be restricted to the registered DriveMedia app identity and enforce message size/time limits.

## 4. Provider modules and responsibilities

Every provider adapter implements the subset of the common contract that the service actually supports:

- `home({cursor})` — home feed / provider landing catalogue;
- `search({query, cursor})` — provider-native search;
- `details({id})` — item metadata and related collections;
- `collections({id, type})` — channel, playlist, shelf or category where available;
- `resolve({id, preferences})` — resolve an authorized playable rendition, only when permitted;
- `authenticationStatus()`, `authenticate()`, `signOut()` — only through a supported flow.

An adapter may omit methods. The UI hides unsupported actions or explains them. No fake catalogues, invented stream URLs or generic provider API key form should be shown.

### 4.1 YouTube

RideTube demonstrates a native YouTube home/feed/search/player experience, TV device sign-in, thumbnails, playlists/history and a car-side media pipeline.

Important boundary: RideTube uses unofficial YouTube integration components, including yt-dlp and YouTube internal interfaces. YouTube's Terms of Service restrict automated access/scraping and downloading except where specifically authorized. An official embeddable player is permitted, but that is not the same as a native custom decoder pipeline. YouTube's permitted native playback route, account flow, and terms must therefore be reviewed separately before copying or reimplementing RideTube's extractor approach. Do not bypass DRM, paid access, download restrictions or technical protections.

Initial status: **reference architecture reviewed; DriveMedia adapter not implemented; no G20 playback verified.**

### 4.2 Rutube

The current yt-dlp supported-extractor index lists Rutube video, channel, playlist, tags, movie and person routes. The yt-dlp project itself warns that listed sites are not guaranteed to work and must be tested against real content. This is a technical candidate, not an official Rutube native API contract.

DriveMedia should implement a separate Rutube adapter with explicit URL/ID validation, metadata normalization, supported-format reporting and provider-specific error mapping. Do not assume every age-gated, private, live or region-restricted item can be played.

Initial status: **extractor candidate; adapter and G20 playback not implemented.**

### 4.3 VK Видео

The current yt-dlp extractor index lists VK routes, including user videos and wall posts. However, extractor failures have been reported for VK Video URLs, including a Russia-region report dated 10 July 2026. A listed extractor must not be treated as a reliability guarantee.

The VK adapter must distinguish public video, collection/channel, live/replay and account-only items; authenticate only through a supported, secure user flow; and report inaccessible/unsupported content instead of retrying indefinitely. Validate individual video URLs and the exact account/region used by the vehicle.

Initial status: **extractor candidate with known instability; adapter and G20 playback not implemented.**

### 4.4 Media Station X

Media Station X is not a video catalogue or streaming service by itself. It is a cross-platform, JSON-based media-page platform. Its documented structures include start parameters, menus, content pages, content items and actions such as:
- `video:{URL}` and `audio:{URL}`;
- `content:{URL}` and `content:data`;
- `menu:data`;
- plugin/resolver actions such as `video:plugin:{URL}` and `video:resolve:{REQUEST_ACTION}`.

DriveMedia should implement an **MSX-compatible native JSON page adapter/renderer** for the relevant menu/content structures. It should translate supported media items into DriveMedia catalogue entries and hand permitted video/audio sources to the common player. Unsupported action types (especially plugin actions that require arbitrary JavaScript execution) must be reported, not silently run inside an embedded browser.

MSX Start Parameter is an MSX configuration value and must be stored as a portal setting, not confused with a video URL. Any configured portal must be validated and treated as untrusted input.

Initial status: **JSON model confirmed from official MSX documentation; native page renderer not implemented.**

### 4.5 ZONA

ZONA is a separate cinema/content provider, not an MSX JSON format. Its official help describes a web version for supported TV devices, but DriveMedia is not going to open that website in a browser.

A native ZONA adapter needs a documented and permitted source for catalogue/search metadata and playable media, or a provider-authorized SDK/API. The currently reviewed yt-dlp supported-sites index does not establish a ZONA extractor. Do not substitute unofficial mirrors, copy hidden endpoints, scrape protected pages or bypass account/payment/DRM controls.

Initial status: **provider-specific integration route unverified; native adapter not implemented.**

## 5. Shared native player

All providers and local media feed the same playback state model:

- idle;
- preparing;
- buffering;
- playing;
- paused;
- seeking;
- ended;
- error.

The `media-session.js` domain state machine now defines the common lifecycle and normalized snapshots. The `media-controller.js` layer sequences load/pause/resume/seek/stop against an injected player adapter and requires a positive safety-policy result before video playback. Both are hardware-agnostic and do not themselves decode or render media. The player service is responsible for:
- choosing a rendition supported by the actual decoder and display;
- short bounded read-ahead buffer (avoid downloading an entire video to flash);
- start, pause, resume, stop, seek and format/quality change;
- accurate timeline and recoverable playback errors;
- transient stream URL lifecycle and expiry;
- audio focus and release;
- rendering the video into the authorized MGU renderer layer;
- stopping on focus/process loss and vehicle motion safety events.

The user-visible player should expose only capabilities reported by the selected provider and the actual decoder. Quality, subtitles, language tracks, HDR, speed, resume and autoplay are never assumed. No stream is sent to the player until its protocol, codec, expiry and authorization state are validated. DRM-protected media is rejected unless a legitimate licensed/authorized platform component is available.

## 6. Local media library and USB

The local library is independent of the five online provider modules and uses the same common player.

### USB Mass Storage
- Detect the device through an authorized MGU/OEM storage interface.
- Enumerate media files read-only.
- Display folders, title, size, duration, type and supported/unsupported codec.
- Play files using the same media session and controls.
- Handle device removal during scanning or playback.
- Never write, delete, rename, format or alter the USB device.

BMW's factory USB player documentation lists video formats such as MP4, M4V, AVI, WMV, XVID and H.264. This is evidence for factory media playback only; it does not prove that a third-party OAP app can access the same mount or decoder.

### Phone connected by USB
A phone is not a USB flash drive. Android commonly exposes files using MTP/PTP; iPhone media/file access requires an Apple-specific or BMW-provided media interface. A data cable alone does not grant arbitrary file access to DriveMedia.

Implement phone access as a separate read-only adapter only if the MGU exposes a documented supported interface. Unsupported connection states must be explicit. No guessed mount paths or root filesystem browsing.

## 7. Native HMI design

- Main screen with five native tiles: icon above, provider name below.
- Selecting a provider opens its DriveMedia catalogue page, not its website.
- Shared visual design, card sizes, focus state and navigation behavior.
- Provider pages may expose native rows/shelves, search, category tabs, channels and playlists.
- A common search/results pattern, adapted to each provider's available search.
- A shared player screen with timeline, play/pause, seek, next/previous, quality only when supported, and error state.
- iDrive rotary/controller navigation is primary; touch is additive where available.
- Russian-first labels and typography.
- History, favorites and continue watching across providers, with provider ID retained for each item.

## 8. Vehicle safety

- Video on driver-visible displays is blocked while the vehicle is moving.
- Any unknown, stale, contradictory or lost vehicle state fails closed.
- Do not provide a user override for video while moving.
- Audio-only continuation is available only if the player can reliably suppress the video image and this has been verified per provider.
- No undocumented cluster injection, direct CAN writes, coding workaround or OEM safety interlock bypass.
- Cluster video remains unsupported until an authorized BMW interface is documented and verified.

## 9. Acceptance criteria

DriveMedia is accepted as the requested product only when:
1. The five provider tiles are part of the native DriveMedia UI; no web browser is launched.
2. Each provider has a native page/catalogue/search path using its own adapter.
3. Supported account flows are secure and provider-specific.
4. Supported videos play through the shared DriveMedia player, not a separate provider application.
5. The same player controls and timeline work across supported providers and local media.
6. Media decoder, audio route, MGU renderer and iDrive input are proven on the exact target G20 firmware.
7. USB Mass Storage is discovered/read-only and files play through the same player.
8. Phone-over-USB is separately validated via MTP/PTP/OEM provider, or clearly reported unsupported.
9. Vehicle-state loss/movement always blocks visual playback.
10. License obligations and provider Terms of Service are reviewed before distribution.

A PC UI preview or successful unit tests do not prove provider playback, BMW audio routing or USB access on the vehicle.
