# DriveMedia — native MGU app scaffold

**Version:** 0.1.0  
**Target:** BMW MGU / iDrive 7  
**Runtime target:** BMW OAP app platform (Node.js 8-compatible JavaScript + RHMI UI), pending confirmation on the exact vehicle firmware.

## Current implementation

- Native MGU app manifest and settings schema.
- Home menu for YouTube, Rutube, VK Video, Media Station X, ZONA, media library, safety and settings.
- Provider capability registry. All provider integrations are explicitly marked unverified; no playback is falsely advertised.
- Versioned settings model with safe defaults.
- Fail-closed parked-only gate for driver-visible video output.
- Read-only vehicle-state adapter subscribed to BMW speed and selector signals; stale or ambiguous signals fail closed.
- Node-compatible unit tests at repository root (17 development-harness tests).

## Not implemented yet

- Provider launch and authentication adapters.
- Actual video stream playback.
- Local-media filesystem adapter.
- On-car verification of vehicle signal decoding and MGU display/cluster renderer integration.
- Final Russian-language RHMI/canvas presentation.
- On-car packaging and compatibility validation.

## Build prerequisites

The MGU App Kit build wrapper requires:
1. Copy `javascript/app.js` from any stock OAP app on the owner's own head unit to the development computer.
2. Run `python3 scripts/extract_mgu_sdk.py /path/to/app.js` once. The result is a local `oap-sdk/` directory; it is git-ignored and must never be committed or redistributed.
3. Python 3, Node.js and network access to download the pinned MIT-licensed MGU App Kit.
4. A target MGU firmware supported by the generated RHMI package.

BMW's SDK is proprietary and must never be committed. Provider playback and cluster output are firmware- and capability-dependent.

## Safety

Video on driver-visible displays is blocked unless the vehicle is confirmed in Park, stationary, and an OEM-supported output route is verified. Missing, stale or contradictory vehicle-state signals fail closed. No setting can override this policy.
