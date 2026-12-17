import assert from "node:assert/strict";
import test from "node:test";
import { evaluateVehicleInsights } from "./insights.js";
import type { Observation } from "./observation.js";

const now = new Date("2026-12-17T10:00:00.000Z");

function observation(overrides: Partial<Observation> = {}): Observation {
  return {
    vehicleId: "g20-primary",
    metric: "battery_voltage",
    value: 12.5,
    unit: "V",
    observedAt: "2026-12-17T09:59:00.000Z",
    source: "test-adapter",
    quality: "valid",
    ...overrides,
  };
}

test("reports missing vehicle data", () => {
  const result = evaluateVehicleInsights([], { now });
  assert.equal(result[0]?.id, "no-data");
});

test("marks simulated readings as demo data", () => {
  const result = evaluateVehicleInsights(
    [observation({ quality: "simulated", source: "demo" })],
    { now },
  );
  assert.ok(result.some((item) => item.id === "simulated-data"));
});

test("reports stale observations", () => {
  const result = evaluateVehicleInsights(
    [observation({ observedAt: "2026-12-17T09:00:00.000Z" })],
    { now, staleAfterMs: 15 * 60 * 1000 },
  );
  assert.ok(result.some((item) => item.id === "stale-battery_voltage"));
});

test("does not mark old simulated readings as live telemetry failures", () => {
  const result = evaluateVehicleInsights(
    [observation({ quality: "simulated", source: "demo", observedAt: "2026-12-17T08:00:00.000Z" })],
    { now, staleAfterMs: 15 * 60 * 1000 },
  );
  assert.ok(result.some((item) => item.id === "simulated-data"));
  assert.ok(!result.some((item) => item.id === "stale-battery_voltage"));
});

test("does not describe fresh valid readings as a diagnosis", () => {
  const result = evaluateVehicleInsights([observation()], { now });
  assert.equal(result[0]?.id, "data-current");
  assert.match(result[0]?.message ?? "", /не является полной диагностикой/);
});

test("flags timestamps in the future", () => {
  const result = evaluateVehicleInsights(
    [observation({ observedAt: "2026-12-17T10:05:00.000Z" })],
    { now },
  );
  assert.ok(result.some((item) => item.id === "invalid-time-battery_voltage"));
});
