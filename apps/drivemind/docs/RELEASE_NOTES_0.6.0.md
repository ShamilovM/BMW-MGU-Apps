# DriveMind 0.6.0 — localization and adaptive profile foundation

## Added
- Provenance-aware vehicle identity endpoint with verified/reference/unknown states and conservative adapter status.
- Per-vehicle JSON export for owner data, including observations, preferences, scenarios, Vehicle DNA, Comfort DNA, service history and trip summaries.
- Evidence requirements for unsupported and hardware-required capability statuses; read/write verification requires a verified adapter.
- Initial security/privacy threat model and data-handling guidance.
- RU/EN native MGU localization catalogue; native screens resolve `ru`, `en`, and `system`.
- Native canvas uses the host MGU theme rather than forcing a separate global palette.
- Locale-aware number and date formatting helpers in the native localization module.
- Core web dashboard language selector (RU / EN / system) with a preference stored per selected vehicle.
- Core web dashboard vehicle selection through `?vehicle=<id>`, with the last selected ID remembered locally.
- Per-vehicle metric / imperial display in the web dashboard. Odometer values are converted to and from the Core API's canonical km unit; trip distance and average speed follow the selected unit.
- Reworked native MGU home and detail screens to follow the supplied BMW-style reference: explicitly unverified reference-vehicle header, four primary tiles, and matching Vehicle DNA, Comfort DNA, Vehicle Care, Driving Experience, and Settings layouts.
- Adaptive vehicle profile contract documenting MGU theme, locale, vehicle identity, verified capabilities, responsive geometry, units, and conservative fallback behavior.
- Canonical-unit native MGU formatters for km, km/h, Celsius, and L/100 km; US customary display converts to mi, mph, Fahrenheit, and US mpg.
- Native Driving Experience empty-state fuel-economy label now follows the selected unit system; no live values are converted until verified source units are known.
- Regression tests for native locale selection, translation, formatting, measurement conversion, invalid values, and preservation of unknown Unicode strings.

## Scope and limitations
This is an incremental foundation, not a finished multilingual or universally adaptive release.

- Web RU/EN translation currently covers common interface copy. Unmapped strings, dynamic server content, and some combined status messages may remain in their source language.
- Native MGU measurement conversion helpers are implemented and tested, but live vehicle measurements are not yet connected. Only the empty-state unit label currently reflects the selected unit setting; no unverified CBS values are converted.
- The MGU App Kit renderer still uses a limited Cyrillic bitmap fallback; this is not a full Unicode font engine. Preserving Unicode strings in JavaScript does not guarantee that all glyphs render on screen.
- Vehicle ID selection in the dashboard selects a Core profile; it does not verify VIN or hardware identity.
- The current native hero uses the G20 330i xDrive reference vehicle label and explicitly marks it as an unverified reference profile. It is not populated from an automatic verified vehicle-identity provider.
- Feature visibility depends on verified compatibility evidence and a real vehicle adapter. The mockup must not be interpreted as proof that every tile is available on every BMW.
- Genuine BMW OAP SDK and target-vehicle testing remain release gates.

## Required before declaring full multilingual / vehicle-adaptive support
1. Externalize and audit every visible native and Core dashboard string, including dynamic errors and server-provided values.
2. Share a stable locale catalogue across MGU and Core.
3. Connect verified native vehicle signals, confirm each source unit, and then apply the tested native unit formatters end-to-end.
4. Verify glyph coverage and preview screenshots for every shipped locale.
5. Test each supported MGU generation, theme, screen geometry, and capability profile on genuine hardware.
