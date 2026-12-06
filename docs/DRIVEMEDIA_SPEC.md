# DriveMedia — Product and Runtime Specification

**Target:** BMW G20 330i xDrive, model year 2022, USA  
**Head unit:** MGU / iDrive 7  
**Product model:** one integrated browser and media platform  
**Specification revision:** 2.0 — 2026-12-07

## 1. Product decision

DriveMedia is not a collection of five separately implemented video players. It is the **browser shell and media platform** that runs the five complete services inside one application.

DriveMedia must contain one shared Chromium browser engine, one browser session and one native iDrive-oriented interface. Tapping a service tile navigates that same browser to the service's complete official website:

| Tile | Top-level website |
|---|---|
| YouTube | https://www.youtube.com/ |
| Rutube | https://rutube.ru/ |
| VK Видео | https://vkvideo.ru/ |
| Media Station X | https://msx.benzac.de/ |
| ZONA | https://w1.zona.im/ |

The service's own website is responsible for its home screen, catalogue, search, login, account, player and playback controls. DriveMedia must not replace this with a provider-specific iframe, copied player, custom API search page or extracted stream URL.

**The product experience should feel like a smart TV's built-in browser:** the user opens DriveMedia, selects a service, and works with its ordinary full-screen web interface without being sent to a different app or a separate external browser window.

Media Station X is a web media-page platform, not a catalogue with its own films. It may show an empty/start screen until a Start Parameter or portal is configured. ZONA can be opened as its own web service; its documented MSX entry point is `m.zona.ms`. These are still opened inside DriveMedia's shared browser session.

## 2. Shared browser shell

The browser is one platform capability used by every service. There must not be a separate web engine or independent login/cookie store per provider.

### 2.1 Navigation surface

- Address/search field supporting HTTP(S) addresses and ordinary search terms.
- Back, Forward, Reload, Stop and Home controls.
- Tabs, with a clear active-tab focus state.
- Service shortcuts / home tiles.
- Bookmarks and favorites.
- Browsing history with clear-history controls.
- Download/file chooser integration only where the runtime provides a safe, supported implementation.
- Error pages for connection failures, unsupported site features, certificate failures and runtime shutdown.
- Browser profile/session controls: clear site data, sign out through the provider's own UI, and reset the profile.
- Russian-first native DriveMedia interface; the provider's web site retains its own language/account settings.

### 2.2 One web session

All service tiles navigate the same browser engine. Tabs use the same DriveMedia browser profile unless the browser/runtime explicitly isolates a site for security. This permits ordinary website authentication and session continuity where browser cookies and service policies allow it.

DriveMedia must not:
- collect provider passwords or impersonate provider login forms;
- copy session cookies between independent apps;
- bypass CAPTCHA, paywalls, DRM or regional controls;
- extract hidden/private media URLs or use scraping to reconstruct players;
- claim offline downloads for provider content without an official permitted route.

### 2.3 Provider-owned playback

When the provider site is open, its own player controls the video. DriveMedia supplies the browser, iDrive navigation, safe focus/input routing, window lifecycle, audio integration where supported, and the vehicle safety gate.

Do not expose DriveMedia settings such as manual resolution, subtitles, playback speed, quality or audio-track selection as if they controlled the provider. Those options are shown only when the website/player itself offers them or a verified browser API can operate them.

### 2.4 Browser/runtime dependency

A conventional BMW OAP/RHMI screen is not itself a general-purpose web browser. The shared Chromium runtime must be integrated into the DriveMedia app as its rendering and navigation engine. A standalone Browser app installed beside DriveMedia is not sufficient: the experience would still jump to another app, and its private backend does not expose a documented arbitrary cross-app browser API.

The current candidate is a reviewed/adapted browser implementation based on the community MGU Browser project. Integration means one of:
1. port/fork its native browser frontend and runtime as DriveMedia, or
2. obtain/implement an explicit, authenticated app-to-runtime IPC contract that safely binds the DriveMedia app UID to the browser backend.

A blind call to another app's private Unix socket is not acceptable. The exact MGU Store runtime, engine package, app UID, renderer, permissions and firmware compatibility must be verified before an on-car build is called functional. See [DRIVEMEDIA_BROWSER_PLATFORM.md](DRIVEMEDIA_BROWSER_PLATFORM.md).

## 3. Media library and external storage

The library combines DriveMedia-managed items and authorized read-only external sources. It uses the same DriveMedia player/rendering pipeline where the platform supports the file's codec and audio route.

### 3.1 USB flash drive / USB Mass Storage

Intended experience:
1. Insert a USB storage device into a data-capable vehicle USB port.
2. DriveMedia detects the volume through an authorized MGU storage/media interface.
3. The user opens USB Storage in the Library and sees supported video/audio files.
4. The user selects an item; DriveMedia opens it in the common player.
5. The source remains read-only. DriveMedia does not alter, move, rename or delete files on the USB device.

BMW's vehicle documentation describes USB media support and video formats such as MP4, M4V, AVI, WMV, XVID and H.264. That confirms the factory media system's intended USB playback capability, **not** that a third-party OAP application automatically has permission or an API to enumerate the same files. The app's mount access and decoder pipeline remain to be confirmed on the target MGU.

### 3.2 Phone connected through USB

A phone connected over USB is a different source from a flash drive:
- Android commonly exposes files using MTP rather than a raw USB mass-storage block device.
- iPhone media/file access uses Apple-specific device and media interfaces, or a BMW-provided media integration.
- The USB data connection alone does not grant arbitrary file-system access to a third-party OAP app.

DriveMedia must support phone media only through a verified MTP/PTP implementation or a documented BMW media-provider API. The adapter must request read-only access and present the files the phone explicitly exposes. It must not pretend that the phone is a normal USB disk, rely on guessed mount paths or require root access to browse the phone.

### 3.3 Source states

The UI distinguishes:
- **Ready** — a verified adapter found the source and can enumerate files.
- **Connected, scanning** — a device is visible but its file list is being read.
- **Unsupported protocol** — device connected but no supported MGU adapter is available.
- **No device** — nothing was detected.
- **Read error** — permissions, I/O or codec errors occurred.

USB Mass Storage and USB Phone/MTP are separate source adapters and capability flags. Both default to unavailable until a real MGU adapter passes tests.

### 3.4 Local media format and playback

The initial target formats follow the vehicle's documented media formats and the decoders available in the actual runtime. A file extension is not proof that the content codec is supported. DriveMedia reads metadata, checks the real decoder capabilities and reports unsupported codecs without freezing the UI.

The common player provides pause/play, seek, time, source name, media details, next/previous where a playlist exists, and history/resume where file identity can be stored safely.

No writes to USB or phone content. No filesystem path assumptions. No raw DRM circumvention.

## 4. Player and audio

- Provider website playback stays in the website's own HTML5/official player.
- Local file playback uses a DriveMedia-controlled player when a verified decoder/render/audio pipeline exists.
- Audio focus is acquired and released through the supported BMW/OAP audio interfaces only.
- Browser session and local media player must handle pause, route loss, sleep/resume and process shutdown cleanly.
- No fake capability toggles: audio tracks, subtitles, playback speed, quality and resume are offered only if actually supported.

## 5. iDrive input and HMI

- The native outer interface is optimized for rotary controller focus, press, back, and verified touch input.
- Web page input is forwarded to the browser engine as ordinary browser events, not reimplemented per provider.
- Focus cannot become lost behind the website viewport or hidden controls.
- Back should return through the active website navigation where appropriate; a separate DriveMedia action returns to the service launcher.
- Text fields use the browser runtime's keyboard/focus integration.
- The website view must preserve SSL/certificate checking, browser sandboxing and origin isolation.

## 6. Vehicle safety

The existing fail-closed video safety gate remains mandatory. The browser runtime does not make the safety restriction optional.

- No moving video on driver-visible displays while the vehicle is moving.
- Any unknown, stale, contradictory or lost vehicle state blocks visual playback.
- A zero speed sample alone is not enough; positive Park confirmation is required for parked-only modes.
- If an ordinary provider website or external hand-off cannot be paused/hidden reliably on motion, it must be stopped before motion.
- Cluster video remains unsupported until an OEM-authorized display route is documented and verified.
- No undocumented cluster injection, CAN writes, coding workaround or safety-interlock bypass.

## 7. Settings and personalization

DriveMedia Settings apply to the DriveMedia shell, browser preferences and local player. The provider's own page continues to own its own player settings.

### Browser
- Start page and default search engine.
- Tabs behavior, home page, text size/zoom where browser supports it.
- History on/off, clear history, clear site data.
- Browser profile privacy and cookie/site-data cleanup.
- Download handling and file-size limits.
- Safe content/certificate settings that cannot disable browser security.

### Appearance and accessibility
- Russian / English interface.
- BMW M dark and Graphite themes.
- Tile order, hide/show services, compact view.
- Font size, focus contrast, reduced motion and keyboard layout.

### Local media
- USB Mass Storage visibility and scanning.
- USB Phone/MTP visibility and scanning (only when adapter verified).
- Supported format filter, sorting, folders, history and favorites.
- Resume position, cache/storage use and safe eject status (if exposed by MGU).

### Safety
- Motion behavior: pause/stop, or audio-only only if tested and the video can be reliably suppressed.
- No setting to permit video while moving on a driver-visible display.

## 8. Acceptance criteria

DriveMedia is not accepted as a unified media platform until:

1. All five service tiles navigate to the complete websites inside one DriveMedia Chromium session.
2. No service launches a separate app/window or custom provider iframe as its primary path.
3. Sign-in, navigation, search and playback work on the site itself for each service, with account/session state retained as intended.
4. Tabs, back/forward, iDrive controller, keyboard, touch and full-screen behavior are verified on the target MGU firmware.
5. Browser audio focus and ordinary unprotected HTML5 video are tested on actual vehicle hardware.
6. USB Mass Storage discovery, read-only enumeration, playback and safe removal are tested.
7. Android MTP and iPhone/BMW media-provider behavior are separately verified; unsupported devices show a precise reason.
8. The player decodes actual target file codecs instead of inferring support from extensions.
9. Vehicle safety gate blocks/ends driver-visible video on unknown or moving state.
10. A release artifact uses a documented, reproducible runtime dependency with licenses and compatibility checks.

A working PC Browser Preview is only a UI/flow prototype. It is not proof that the DriveMedia native app has a Chromium engine, USB access or in-car website playback.
