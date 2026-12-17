# DriveMind 0.6.0 — localization foundation

## Added
- RU/EN native MGU localization catalogue.
- Native canvas text resolves `ru`, `en`, and `system` through the existing language setting.
- Locale-aware number and date formatting helpers.
- Regression tests for locale selection, translation lookup, formatting and Unicode preservation.
- App and package version updated to 0.6.0.

## Scope and limitations
This is an incremental localization foundation, not completion of all multilingual surfaces. The Core web dashboard still has Russian-only copy and needs a language selector plus full RU/EN coverage. The MGU App Kit renderer still uses a limited Cyrillic bitmap fallback; this is not a full Unicode font engine. The current native English catalogue covers the primary native screen copy, but dynamically composed diagnostic/provider errors and native RHMI labels require further audit.

Do not claim broad multilingual support until:
1. every visible native and Core dashboard string is externalized;
2. the same locale preference is applied consistently across MGU and Core;
3. supported glyph coverage is tested for every shipped locale;
4. preview tests assert there are no missing-glyph placeholders;
5. the package is verified on genuine MGU hardware.
