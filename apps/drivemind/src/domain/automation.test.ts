import assert from "node:assert/strict";
import test from "node:test";
import type { DriverPreference, PreferenceSignal } from "./driver-profile.js";
import { inferPreferences } from "./preference-learning.js";
import { applyPreferencesToScenario, evaluateScenario, type ScenarioDefinition } from "./scenario-engine.js";

const now = new Date("2026-12-17T12:00:00.000Z");
const signals: PreferenceSignal[] = [
  { vehicleId: "g20-primary", key: "cabin_temperature", category: "climate", value: 21, observedAt: "2026-12-15T08:00:00.000Z", context: "climate_change", explicit: false },
  { vehicleId: "g20-primary", key: "cabin_temperature", category: "climate", value: 21, observedAt: "2026-12-16T08:00:00.000Z", context: "climate_change", explicit: false },
  { vehicleId: "g20-primary", key: "cabin_temperature", category: "climate", value: 21, observedAt: "2026-12-17T08:00:00.000Z", context: "climate_change", explicit: false },
];

const scenario: ScenarioDefinition = {
  id: "morning-comfort",
  title: "Утренний комфорт",
  description: "Подготовить привычные настройки салона.",
  trigger: "usual_departure",
  enabled: true,
  actions: [{
    capability: "climate.set_target_temperature",
    operation: "set",
    preferenceKey: "cabin_temperature",
    value: 20,
    category: "climate",
    safeWhileMoving: false,
  }],
};

test("learns a repeated preference only after the minimum sample count", () => {
  assert.equal(inferPreferences(signals.slice(0, 2), [], { now }).length, 0);
});

test("infers a consistent preference from repeated choices", () => {
  const result = inferPreferences(signals, [], { now });
  assert.equal(result[0]?.value, 21);
  assert.equal(result[0]?.confidence, 1);
  assert.equal(result[0]?.source, "inferred");
});

test("does not learn when the owner disables learning", () => {
  assert.deepEqual(inferPreferences(signals, [], { now, learningEnabled: false }), []);
});

test("never overwrites an explicit manual preference", () => {
  const manual: DriverPreference = {
    key: "cabin_temperature", category: "climate", value: 19,
    source: "manual", confidence: 1, sampleCount: 0,
    updatedAt: now.toISOString(), enabled: true,
  };
  assert.deepEqual(inferPreferences(signals, [manual], { now }), []);
});

test("blocks automation when vehicle motion state is unknown", () => {
  const decision = evaluateScenario(scenario, {
    trigger: "usual_departure", vehicleMotion: "unknown", automaticExecutionEnabled: true,
    capabilities: [{ id: "climate.set_target_temperature", verified: true, automaticExecutionAllowed: true }],
  });
  assert.equal(decision.status, "suggestion_only");
  assert.equal(decision.executableActions.length, 0);
});

test("executes only a verified action allowed by the adapter while stationary", () => {
  const decision = evaluateScenario(scenario, {
    trigger: "usual_departure", vehicleMotion: "stationary", automaticExecutionEnabled: true,
    capabilities: [{ id: "climate.set_target_temperature", verified: true, automaticExecutionAllowed: true }],
  });
  assert.equal(decision.status, "ready");
  assert.equal(decision.executableActions.length, 1);
});

test("keeps actions as suggestions when the capability is not verified", () => {
  const decision = evaluateScenario(scenario, {
    trigger: "usual_departure", vehicleMotion: "stationary", automaticExecutionEnabled: true,
    capabilities: [],
  });
  assert.equal(decision.status, "suggestion_only");
  assert.equal(decision.executableActions.length, 0);
});

test("applies only the matching preference key to a scenario action", () => {
  const preferences: DriverPreference[] = [{
    key: "cabin_temperature", category: "climate", value: 21, source: "inferred",
    confidence: 1, sampleCount: 3, updatedAt: now.toISOString(), enabled: true,
  }];
  assert.equal(applyPreferencesToScenario(scenario, preferences).actions[0]?.value, 21);
});
