import type { Observation } from "../domain/observation.js";

export function createDemoObservations(
  vehicleId: string,
  now = new Date(),
): Observation[] {
  const observedAt = now.toISOString();
  const readings: Array<Pick<Observation, "metric" | "value" | "unit">> = [
    { metric: "battery_voltage", value: 12.4, unit: "V" },
    { metric: "coolant_temperature", value: 89, unit: "°C" },
    { metric: "engine_speed", value: 0, unit: "rpm" },
    { metric: "vehicle_speed", value: 0, unit: "km/h" },
  ];

  return readings.map((reading) => ({
    vehicleId,
    ...reading,
    observedAt,
    source: "demo",
    quality: "simulated",
  }));
}
