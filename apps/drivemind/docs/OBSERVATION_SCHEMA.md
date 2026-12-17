# Telemetry observation schema (v1)

Example:

```json
{
  "vehicleId": "g20-primary",
  "metric": "battery_voltage",
  "value": 12.4,
  "unit": "V",
  "observedAt": "2026-12-17T10:00:00.000Z",
  "source": "demo",
  "quality": "simulated"
}
```

## Fields

| Field | Type | Required | Notes |
|---|---|---|---|
| vehicleId | string | yes | Owner-defined identifier; never a VIN in demo fixtures |
| metric | string | yes | Stable snake_case key |
| value | finite number | yes | Must not be NaN or Infinity |
| unit | string | yes | Explicit engineering unit |
| observedAt | ISO 8601 string | yes | Timestamp at source |
| source | enum/string | yes | `demo`, `obd`, `manual`, or named adapter |
| quality | enum | yes | `valid`, `estimated`, `stale`, `invalid`, `simulated` |

## Initial metric keys

The initial list is illustrative; availability depends on the adapter and vehicle configuration.

- `battery_voltage` — volts (V)
- `coolant_temperature` — degrees Celsius (°C)
- `engine_speed` — revolutions per minute (rpm)
- `vehicle_speed` — kilometres per hour (km/h)
- `intake_air_temperature` — degrees Celsius (°C)

A metric must not be shown as supported for a vehicle until a real adapter can read it and its meaning/unit have been verified.
