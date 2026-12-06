# DriveMedia — Product and Settings Specification

**Document status:** Proposed product specification, v1.0  
**Target vehicle:** BMW G20 330i xDrive, model year 2022, USA  
**Target head unit:** BMW MGU / iDrive 7  
**Implementation status:** Not implemented; runtime and provider support remain subject to Phase 0 verification.

## 1. Product objective

DriveMedia is a customizable multimedia center for the target BMW platform. It brings supported video providers, local media, playback preferences and user-specific settings into one coherent interface.

Requested providers:
- YouTube
- Rutube
- VK Video
- Media Station X
- ZONA

The product must clearly distinguish:
- **Open service:** launch the provider's own supported interface.
- **Play in DriveMedia:** playback through the common player, only where the provider and platform permit it.
- **Unavailable:** the target runtime, provider, authentication, codec, DRM, regional policy or installation route does not support the requested mode.

A unified tile/catalog does not imply a unified stream/player or confirmed compatibility.

## 2. Personalization and settings center

The application must have a dedicated **Settings** area accessible from the home screen and during parked playback. Settings should be grouped, searchable where practical, and navigable with the MGU's verified rotary/controller, steering-wheel controls where supported, and touch input where available. Do not design around touch-only interaction.

### 2.1 Language and region
- Interface language: System default, Russian, English; additional languages can be added as translations become available.
- Preferred audio language, in priority order (for example: Russian, English, original).
- Preferred subtitle language and optional secondary subtitle language.
- Region/locale for date, time, metadata and provider defaults.
- Provider language may override the app preference where the provider controls its own interface.

### 2.2 Subtitles and captions
- Default subtitles: Off / On / Forced only.
- Preferred subtitle language and fallback language.
- Auto-select subtitles when the audio language differs from the preferred language, where supported.
- Subtitle appearance: text size, font, text color, background color/opacity, outline/shadow and vertical position, where supported.
- Closed captions / SDH preference, when supplied by the provider.
- Subtitle synchronization offset, where the playback engine supports it.
- Indicate when subtitle settings are controlled by the provider and cannot be changed by DriveMedia.

### 2.3 Video quality and picture
- Quality selection: Auto or a manual cap such as 360p, 480p, 720p, 1080p, 1440p or 2160p, but only when the provider offers that rendition and the display/runtime supports it.
- Frame-rate preference: Auto / available supported rates.
- HDR: Auto / Off, only if the display, decoder, provider and runtime report support.
- Data saver / quality cap for constrained connections.
- Aspect ratio: Original / Fit / Fill, where supported.
- Brightness and picture adjustments only where the platform exposes safe controls.
- Explain that resolution is a maximum preference, not a guarantee; actual quality depends on provider rendition, network, codec, DRM, display and device load.

### 2.4 Audio
- Preferred audio language and track selection, when exposed by the provider/player.
- Audio-only playback behavior for supported content.
- Resume audio after an interruption, where supported.
- Volume normalization or other processing only if available through a supported player; do not override OEM sound settings.

### 2.5 Playback behavior
- Autoplay next item: On / Off.
- Resume from last position: On / Off.
- Remember playback position per provider/content item, where permitted.
- Default playback speed: Normal or provider-supported speed.
- Seek-button intervals, such as 10 / 15 / 30 seconds, if supported by the player and input device.
- Skip intro / recap / credits only when the provider exposes those controls.
- Start page: Home / Last provider / Library.
- Confirm before leaving a video or clearing playback state, where appropriate.

### 2.6 Home screen and appearance
- Reorder, show or hide provider tiles.
- Pin favorite providers and library categories.
- Theme: BMW M dark (default), light, or system, if the display/runtime supports them.
- Accent color presets, including restrained M-inspired accents.
- Tile density and information layout.
- Text size and interface scaling within readable platform limits.
- Reduce animations / motion effects.
- High-contrast focus state and clear selected-item outline for rotary navigation.

### 2.7 Library, favorites and history
- Enable/disable playback history.
- Clear individual history entries or clear all history.
- Clear or retain favorites.
- Organize local media into categories, only if supported storage access exists.
- Optional metadata refresh, thumbnails and sorting preferences.
- Local file access must use authorized platform APIs; no bypass of filesystem sandboxing or DRM.

### 2.8 Network, cache and storage
- Network quality profile: Auto / Data saver / High quality.
- Set cache size limits within available storage.
- Clear temporary cache.
- Show storage use and available capacity if the runtime exposes it.
- Wi-Fi/hotspot preference only where the platform provides the relevant network information.
- Offline downloads only when explicitly permitted by the provider and supported by its official API/app. No stream extraction or DRM circumvention.

### 2.9 Accounts and privacy
- Provider sign-in status and official sign-out action.
- Do not ask users to enter provider passwords into DriveMedia unless an official documented authorization flow requires it.
- Clear cached account/session data where the provider and platform permit.
- Optional local profile settings and child/safe-content filters only where supported by the provider.
- Privacy controls for history, diagnostics and optional sync.
- Do not store provider passwords or private API secrets in application settings.

### 2.10 Accessibility and input
- Larger text and high-contrast mode.
- Reduce motion and minimize animation.
- Clear focus order and controller-friendly navigation.
- Configurable seek shortcuts only when input APIs support them.
- Screen-reader or spoken feedback only if the MGU runtime provides an accessible supported API.

## 3. Provider-specific capability model

Settings must reflect real provider capabilities, not show controls that cannot work.

For each provider and playback route, expose capability flags such as:
- supportsInAppPlayback
- supportsExternalLaunch
- supportsAudioTrackSelection
- supportsSubtitleSelection
- supportsSubtitleStyling
- supportsManualResolution
- supportsPlaybackSpeed
- supportsResume
- supportsAutoplay
- supportsOfflineMode

If a capability is unavailable, hide or disable its control and explain why. Provider-owned web experiences may have their own settings; DriveMedia must not pretend its preferences control those settings.

## 4. Driving and display safety policy

This policy is mandatory and cannot be overridden by a user preference.

### 4.1 While the vehicle is moving
- Do **not** display moving video on the center display or digital instrument cluster where the image is visible to the driver.
- Do not add a user switch that bypasses this restriction.
- Settings may let the user choose the behavior when movement is detected:
  - **Pause playback**; or
  - **Continue audio only**, with the video image hidden/stopped, but only if the provider/player and MGU runtime support a reliable audio-only mode.
- If DriveMedia cannot reliably suppress the video image for a provider or external web handoff, it must pause/exit that playback route before the vehicle is driven. Do not claim a safe audio-only mode unless it is verified.
- Passenger video may be considered only on a separate, independently verified passenger display that is not visible to or distracting for the driver, and only after platform, OEM and applicable legal requirements are reviewed. This is not assumed to exist on the target G20.

### 4.2 Digital instrument cluster
- Cluster video is a parked-only feature, if an OEM-supported and authorized display interface exists at all.
- Starting requires confirmed Park (P) and confirmed zero speed from reliable, current vehicle-state signals.
- If gear/speed/state data is missing, stale, contradictory or lost, do not start; if already playing, stop/blank app video immediately and return the display to the OEM cluster.
- Leaving Park, movement, or loss of the safety-state signal immediately stops cluster video.
- OEM speed, warnings, telltales, driver-assistance alerts and other safety information must never be covered, replaced or imitated.
- No undocumented cluster injection, direct CAN manipulation, coding workaround or safety-interlock bypass.
- No override switch for video on the cluster while moving. The setting is fixed and visibly marked as safety-protected.

### 4.3 Safety settings presented to the user
The Settings screen may include:
- **When motion is detected:** Pause / Continue audio only (if verified).
- **Cluster video:** Parked only — always enforced.
- **Video while moving on driver-visible displays:** Blocked by safety policy; not user-configurable.
- A status indicator showing whether vehicle-state monitoring is available and whether cluster mode is currently permitted.

## 5. Settings persistence and profiles

- Store preferences locally by default using a platform-supported storage mechanism.
- Use a versioned settings schema and safe defaults after upgrades or invalid configuration.
- Allow reset of all settings to defaults.
- Optional settings sync may be added later through a companion/backend, with explicit opt-in.
- Do not sync provider credentials or session tokens as ordinary preference data.
- Settings unsupported on a provider/runtime must degrade gracefully and remain clearly identified.

## 6. Proposed navigation structure

1. **General** — language, region, startup page.
2. **Appearance** — theme, accent, tiles, text size, animation.
3. **Video** — quality, frame rate, aspect ratio, HDR, data saver.
4. **Subtitles** — language, default state, style, synchronization.
5. **Audio** — preferred track, audio-only behavior.
6. **Playback** — autoplay, resume, speed, seek intervals.
7. **Providers and accounts** — service status, official sign-in/out, provider-specific options.
8. **Library** — sources, sorting, history, favorites.
9. **Network and storage** — cache, usage and cleanup.
10. **Driving safety** — motion response, fixed cluster restrictions and capability status.
11. **Accessibility** — text, contrast, focus and reduced motion.
12. **About** — app version, compatibility, licenses, privacy and diagnostics.

## 7. Acceptance criteria

- Settings are grouped, understandable and usable with the verified MGU input methods.
- Preferences persist across normal app restarts and are migrated safely between schema versions.
- Language, subtitles, resolution and all other provider-dependent controls reflect actual provider/player capabilities.
- Manual quality settings never claim a resolution that the provider or decoder cannot deliver.
- Unsupported features are hidden/disabled with a reason, not simulated.
- Motion detection follows the mandatory safety policy, and failure of safety-state monitoring blocks visual playback on driver-visible displays.
- Cluster video cannot be enabled while moving under any user setting.
- Park-to-Drive, movement detection, stale/missing signals and player handoff are tested before any cluster-video release.
- The feature is not considered implemented until it has been tested on the exact MGU hardware/firmware and all target providers have been individually validated.
