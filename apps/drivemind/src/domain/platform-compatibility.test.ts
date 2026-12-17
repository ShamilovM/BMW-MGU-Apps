import assert from "node:assert/strict";
import test from "node:test";
import { detectHmiGeneration, resolvePlatformCompatibility } from "./platform-compatibility.js";

test("detects ID7 regardless of case and spacing", () => {
  assert.equal(detectHmiGeneration("BMW MGU ID7"), "ID7");
  assert.equal(detectHmiGeneration("mgu id 7"), "ID7");
});

test("detects ID8 without claiming vehicle validation", () => {
  const result = resolvePlatformCompatibility("BMW MGU ID8");
  assert.equal(result.platform, "ID8");
  assert.equal(result.storeEligible, false);
  assert.equal(result.validation, "not_vehicle_validated");
  assert.deepEqual(result.capabilities, []);
  assert.match(result.message, /не включена в текущий каталог MGU Store/i);
});

test("fails closed when the head unit is unknown", () => {
  const result = resolvePlatformCompatibility("Unknown BMW head unit");
  assert.equal(result.platform, "unknown");
  assert.equal(result.storeEligible, null);
  assert.equal(result.validation, "unknown_platform");
  assert.deepEqual(result.capabilities, []);
});
