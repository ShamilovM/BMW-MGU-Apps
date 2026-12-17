# DriveMind 0.6.0 — localization and adaptive profile foundation

## Added
- RU/EN native MGU localization catalogue; native screens resolve `ru`, `en`, and `system`.
- Native canvas uses the host MGU theme rather than forcing a separate global palette.
- Locale-aware number and date formatting helpers in the native localization module.
- Core web dashboard language selector (RU / EN / system) with a preference stored per selected vehicle.
- Core web dashboard vehicle selection through `?vehicle=<id>`, with the last selected ID remembered locally.
- Per-vehicle metric / imperial display in the web dashboard. Odometer values are converted to and from the Core API's canonical km unit; trip distance and average speed follow the selected unit.
- Reworked native MGU home and detail screens to follow the supplied BMW-style reference: vehicle identity header, four primary tiles, and matching Vehicle DNA, Comfort DNA, Vehicle Care, and Driving Experience layouts.
- Adaptive vehicle profile contract documenting MGU theme, locale, vehicle identity, verified capabilities, responsive geometry, units, and conservative fallback behavior.
- Regression tests for native locale selection, translation, formatting, and preservation of unknown Unicode strings.

## Scope and limitations
This is an incremental foundation, not a finished multilingual or universally adaptive release.

- Web RU/EN translation currently covers common interface copy. Unmapped strings, dynamic server content, and some combined status messages may remain in their source language.
- Native MGU unit-aware measurement rendering is not yet wired to the manifest's unit preference.
- The MGU App Kit renderer still uses a limited Cyrillic bitmap fallback; this is not a full Unicode font engine. Preserving Unicode strings in JavaScript does not guarantee that all glyphs render on screen.
- Vehicle ID selection in the dashboard selects a Core profile; it does not verify VIN or hardware identity.
- The current native hero uses the G20 330i xDrive reference vehicle label. It is not yet populated from an automatic verified vehicle-identity provider.
- Feature visibility depends on verified compatibility evidence and a real vehicle adapter. The mockup must not be interpreted as proof that every tile is available on every BMW.
- Genuine BMW OAP SDK and target-vehicle testing remain release gates.

## Required before declaring full multilingual / vehicle-adaptive support
1. Externalize and audit every visible native and Core dashboard string, including dynamic errors and server-provided values.
2. Share a stable locale catalogue across MGU and Core.
3. Complete native unit conversion and verify unit settings end-to-end.
4. Verify glyph coverage and preview screenshots for every shipped locale.
5. Test each supported MGU generation, theme, screen geometry, and capability profile on genuine hardware.
