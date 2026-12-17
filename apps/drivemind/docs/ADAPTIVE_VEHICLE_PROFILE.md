# DriveMind adaptive MGU and vehicle profile

## Product rule

DriveMind is one application with a per-vehicle presentation profile. The interface must never assume that two BMWs expose the same MGU generation, screen geometry, signals, optional equipment, or writable functions.

## Sources of truth

1. **MGU host context** — use the App Kit theme and host-provided settings. Native screens read `ctx.theme()` and `ctx.settings`; do not hardcode a global theme over the vehicle's MGU theme.
2. **Vehicle identity** — bind Core data to the selected vehicle ID. The web dashboard accepts an explicit `?vehicle=<id>` and remembers the last selected ID locally. `GET /api/v1/vehicles/:vehicleId/identity` returns a provenance-aware identity: current profile values are marked `reference` / `owner_profile`; missing profiles return `unknown`. No VIN is exposed. A future `verified` identity requires a verified adapter, explicit evidence and observation time.
3. **Compatibility registry** — show a feature as available only when the compatibility endpoint and a verified adapter provide evidence for that vehicle.
4. **Owner preferences** — language, units, and comfort preferences are scoped to the vehicle/app installation. They are not proof that the vehicle supports a corresponding control.

## Adaptive presentation contract

| Input | UI behavior |
|---|---|
| MGU theme | Native MGU canvas reads the host theme palette. |
| MGU language setting | Native screens resolve `ru`, `en`, or `system` before rendering. |
| Web language | The dashboard offers Russian, English, or automatic language and stores the choice under a vehicle-specific key. |
| Vehicle ID | Core requests are scoped to the selected vehicle ID. |
| Verified MGU / vehicle profile | Feature cards and actions are gated by the compatibility registry; unknown capabilities stay hidden or read-only. |
| Display geometry | Native rendering follows the App Kit canvas contract; web layout reflows for narrow screens. |
| Units | Web dashboard has a per-vehicle metric/imperial selector and converts odometer input to the Core API's km unit. Native MGU now has tested canonical-unit formatters for distance, speed, temperature and US fuel economy; the no-data Driving Experience state reflects the selected units. Live native values remain unavailable until verified vehicle signals are connected. |

## Vehicle identity and capability discovery\n\n- Identity states are `verified`, `reference` and `unknown`. Owner-entered profile values are always `reference`, never `verified`.\n- The current endpoint reports the profile fields, inferred HMI label from that profile, capability-status counts and adapter connection state. It does not claim that a vehicle is connected or recognized.\n- `verified` is reserved for a real, validated vehicle adapter and requires evidence plus an observation timestamp. Conflicting identity fields must not be marked verified.\n- Full VIN is deliberately excluded from the public identity response. Do not add VINs, credentials or tokens to Git or logs.\n- Capability counts are summaries of the existing per-vehicle catalogue; the initial catalogue remains `unknown` until evidence is recorded.\n- No BMW App Kit/OAP identity method is implemented because a documented runtime contract is not present in the repository.\n\n## Safety and fallback

- Unknown MGU generation, missing vehicle identity, missing adapter, or incomplete capability evidence must result in a conservative read-only UI.
- Do not infer equipment from model year, market, VIN fragments, or a marketing trim label.
- Never expose a control merely because a setting exists in the manifest.
- Never send commands to vehicle ECUs from a visual mockup or from owner preference data.
- Keep owner-entered service history clearly distinguished from live diagnostic data.

## Current implementation status

- Native MGU dashboard now follows the reference visual direction: restrained BMW-style dark panels, vehicle header, four primary feature tiles, and matching Vehicle DNA, Comfort DNA, Vehicle Care, and Driving Experience screens.
- Native MGU screens use the host theme and the app's per-installation language setting. The selected unit system is consumed by tested canonical-unit formatters; no-data placeholders use the selected unit labels.
- The current native home-screen vehicle label is the G20 330i xDrive reference profile; automatic replacement of this label from a verified per-vehicle identity source remains pending.
- Native language selection resolves `ru`, `en`, and `system`.
- Web dashboard supports per-vehicle metric/imperial display for odometer, trip distance, and average speed; odometer writes are normalized to km for the Core API.
- Native MGU formatters accept canonical km, km/h, Celsius and L/100 km values, and convert only at display time. Imperial fuel economy uses US mpg, matching the first target vehicle's US market. Do not pass an unverified CBS raw distance or temperature into these helpers until its source units are confirmed.
- Web dashboard now supports per-vehicle language persistence and a vehicle ID selected by URL or remembered locally.
- Web dashboard language translation is an initial RU/EN coverage layer. Unmapped content remains in its source language; it is not yet a complete professional translation catalogue.
- Real vehicle-specific layouts and capabilities still depend on verified SDK context and adapter data. The concept mockup is not a claim that every shown tile is already supported on every BMW.\n- Core now exposes a provenance-aware identity endpoint. The current G20 values are returned as `reference` from `owner_profile`; adapter state remains disconnected/unverified, and capabilities remain unconfirmed.

## Acceptance checks before a vehicle-specific release

1. Test on each supported MGU generation and screen geometry.
2. Verify host theme propagation in light and dark MGU modes.
3. Verify RU/EN/system language on every screen, including dynamic status and error messages.
4. Verify unit formatting against the vehicle-specific setting.
5. Verify unsupported features are absent or explicitly read-only.
6. Verify all vehicle API calls use the selected vehicle ID.
7. Run preview tests and validate on real hardware with the genuine BMW OAP SDK.
