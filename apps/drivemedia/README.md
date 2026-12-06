# DriveMedia — native MGU app scaffold

**Version:** 0.1.0  
**Target:** BMW MGU / iDrive 7  
**Runtime target:** BMW OAP app platform (Node.js 8-compatible JavaScript + RHMI UI), pending confirmation on the exact vehicle firmware.

## Current implementation

- Native MGU app manifest and settings schema.
- Home menu for YouTube, Rutube, VK Video, Media Station X, ZONA, media library, safety and settings.
- Provider capability registry. All provider integrations are explicitly marked unverified until tested on the target head unit.
- Provider route builders for official YouTube, RUTUBE and VK Video iframe embeds, including supported URL parsing and RUTUBE link-only access keys.
- Official hand-off metadata for Media Station X and ZONA (`m.zona.ms`); MSX is treated as a JSON media-page platform, not a content catalogue.
- Provider connection helpers never scrape private endpoints, resolve raw streams or handle DRM.
- Optional Node.js 20 companion gateway source for YouTube catalogue search and VK Video oEmbed metadata; API credentials remain server-side.
- Versioned settings model with safe defaults.
- Fail-closed parked-only gate for driver-visible video output.
- Read-only vehicle-state adapter subscribed to BMW speed and selector signals; stale or ambiguous signals fail closed.
- 29 Node-compatible unit tests at repository root; the latest GitHub Actions run passed Node.js 8 compatibility, syntax, core-test and source-manifest checks.

## Not implemented yet

- Runtime browser/iframe host and native provider launch adapter (the OAP shell does not yet have a verified browser API).
- Native MGU-to-gateway network client and a verified network/browser runtime route.
- Gateway credentials: a restricted YouTube Data API v3 key and a VK API token must be supplied by the owner at companion-service setup; neither is embedded in the app.
- Actual media rendering and on-car playback verification.
- Local-media filesystem adapter.
- On-car verification of vehicle signal decoding and MGU display/cluster renderer integration.
- Final Russian-language RHMI/canvas presentation.
- On-car packaging and compatibility validation.

## Build prerequisites

### Build through MGU Store
The source manifest uses the MGU Store's Python build, SDK injection and network-uplink fields. The Store/updater must support `build.sdk` (MGU Store changelog 0.5.2) and the matching deploy tool must support SDK injection (mgu-deploy 0.3.2 or newer). The head unit needs a working Store internet uplink because the build downloads the pinned MIT-licensed MGU App Kit.

### Local development build
For a build on a PC:
1. Copy `javascript/app.js` from a stock OAP app on the owner's own head unit to the development computer.
2. Run `python3 scripts/extract_mgu_sdk.py /path/to/app.js`. This creates a local `oap-sdk/` directory; it is git-ignored and must never be committed or redistributed.
3. Use Python 3, Node.js and network access to download the pinned MGU App Kit.

The local SDK extraction helper is not needed for a Store build when the installed Store/deploy versions correctly inject the donor SDK.

BMW's SDK is proprietary and must never be committed. Provider playback and cluster output are firmware- and capability-dependent.

## Safety

Video on driver-visible displays is blocked unless the vehicle is confirmed in Park, stationary, and an OEM-supported output route is verified. Missing, stale or contradictory vehicle-state signals fail closed. No setting can override this policy.
