import assert from "node:assert/strict";
import test from "node:test";
import type { DriverPreference } from "./driver-profile.js";
import { evaluateScenario, type ScenarioDefinition } from "./scenario-engine.js";

const scenario: ScenarioDefinition = {
  id: "stationary-climate", title: "Комфорт на стоянке",
  description: "Тестовый сценарий климат-контроля.",
  trigger: "usual_departure", enabled: true,
  actions: [{
    capability: "climate.set_target_temperature", operation: "set",
    preferenceKey: "cabin_temperature", value: 20, category: "climate",
    safeWhileMoving: false,
  }],
};
const verified = [{ id: "climate.set_target_temperature", verified: true, automaticExecutionAllowed: true }];
const base = {
  trigger: "usual_departure" as const, vehicleMotion: "stationary" as const,
  automaticExecutionEnabled: true, capabilities: verified,
};

test("blocks a disabled scenario", () => {
  const result = evaluateScenario({ ...scenario, enabled: false }, base);
  assert.equal(result.status, "blocked");
  assert.equal(result.executableActions.length, 0);
});

test("blocks a scenario when the trigger does not match", () => {
  const result = evaluateScenario(scenario, { ...base, trigger: "long_trip" });
  assert.equal(result.status, "blocked");
  assert.equal(result.executableActions.length, 0);
});

test("keeps a stationary-only action as suggestion while moving", () => {
  const result = evaluateScenario(scenario, { ...base, vehicleMotion: "moving" });
  assert.equal(result.status, "suggestion_only");
  assert.equal(result.suggestedActions.length, 1);
});

test("allows a verified action explicitly marked safe while moving", () => {
  const movingSafe = {
    ...scenario,
    actions: scenario.actions.map((action) => ({ ...action, safeWhileMoving: true })),
  };
  const result = evaluateScenario(movingSafe, { ...base, vehicleMotion: "moving" });
  assert.equal(result.status, "ready");
  assert.equal(result.executableActions.length, 1);
});

test("turns ready actions into suggestions when owner disables automation", () => {
  const result = evaluateScenario(scenario, { ...base, automaticExecutionEnabled: false });
  assert.equal(result.status, "suggestion_only");
  assert.equal(result.executableActions.length, 0);
  assert.equal(result.suggestedActions.length, 1);
});

test("keeps low-confidence inferred preferences from authorizing actions", () => {
  const preference: DriverPreference = {
    key: "cabin_temperature", category: "climate", value: 21,
    source: "inferred", confidence: 0.59, sampleCount: 3,
    updatedAt: "2026-12-17T10:00:00.000Z", enabled: true,
  };
  const result = evaluateScenario(scenario, base, [preference]);
  assert.equal(result.status, "suggestion_only");
  assert.equal(result.executableActions.length, 0);
});

test("does not use disabled preferences to authorize or modify actions", () => {
  const preference: DriverPreference = {
    key: "cabin_temperature", category: "climate", value: 25,
    source: "manual", confidence: 1, sampleCount: 0,
    updatedAt: "2026-12-17T10:00:00.000Z", enabled: false,
  };
  const result = evaluateScenario(scenario, base, [preference]);
  assert.equal(result.executableActions[0]?.value, 20);
});
