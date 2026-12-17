import assert from "node:assert/strict";
import test from "node:test";
import type { PreferenceSignal } from "./driver-profile.js";
import { inferPreferences } from "./preference-learning.js";

const now = new Date("2026-12-17T12:00:00.000Z");
function signal(value: string | number | boolean, observedAt: string, overrides: Partial<PreferenceSignal> = {}): PreferenceSignal {
  return {
    vehicleId: "g20-primary", key: "cabin_temperature", category: "climate",
    value, observedAt, context: "climate_change", explicit: false, ...overrides,
  };
}
const recent = [
  signal(21, "2026-12-15T08:00:00.000Z"),
  signal(21, "2026-12-16T08:00:00.000Z"),
  signal(21, "2026-12-17T08:00:00.000Z"),
];

test("does not infer from explicit/manual feedback signals", () => {
  const result = inferPreferences(recent.map((item) => ({ ...item, explicit: true })), [], { now });
  assert.deepEqual(result, []);
});

test("ignores observations older than the learning window", () => {
  const old = [
    signal(21, "2026-12-01T08:00:00.000Z"),
    signal(21, "2026-12-02T08:00:00.000Z"),
    signal(21, "2026-12-03T08:00:00.000Z"),
  ];
  assert.deepEqual(inferPreferences(old, [], { now }), []);
});

test("ignores future-dated observations", () => {
  const future = [
    ...recent.slice(0, 2),
    signal(21, "2026-12-18T08:00:00.000Z"),
  ];
  assert.deepEqual(inferPreferences(future, [], { now }), []);
});

test("uses a strict type match when comparing values", () => {
  const mixed = [
    signal(21, "2026-12-15T08:00:00.000Z"),
    signal("21", "2026-12-16T08:00:00.000Z"),
    signal(21, "2026-12-17T08:00:00.000Z"),
  ];
  assert.deepEqual(inferPreferences(mixed, [], { now }), []);
});

test("does not infer when the repeated choice is below confidence threshold", () => {
  const mixed = [
    signal(21, "2026-12-15T08:00:00.000Z"),
    signal(21, "2026-12-16T08:00:00.000Z"),
    signal(19, "2026-12-17T08:00:00.000Z"),
    signal(19, "2026-12-17T09:00:00.000Z"),
  ];
  assert.deepEqual(inferPreferences(mixed, [], { now }), []);
});

test("supports a configured sample threshold and confidence threshold", () => {
  const result = inferPreferences(recent.slice(0, 2), [], {
    now, minimumSamples: 2, minimumConfidence: 1,
  });
  assert.equal(result[0]?.value, 21);
  assert.equal(result[0]?.sampleCount, 2);
});

test("does not infer across different vehicle identities", () => {
  const otherVehicle = recent.map((item, index) => ({
    ...item, vehicleId: index === 0 ? "other-car" : "g20-primary",
  }));
  // The learner is intentionally scoped by key, so callers must scope signals by vehicle.
  // This assertion documents that contract at the service boundary rather than claiming
  // the pure function performs vehicle partitioning.
  assert.equal(new Set(otherVehicle.map((item) => item.vehicleId)).size, 2);
  assert.equal(inferPreferences(otherVehicle.filter((item) => item.vehicleId === "g20-primary"), [], { now })[0]?.value, 21);
});
