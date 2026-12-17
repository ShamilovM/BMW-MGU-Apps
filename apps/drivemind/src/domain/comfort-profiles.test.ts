import assert from "node:assert/strict";
import test from "node:test";
import { ComfortProfileBatchSchema, ComfortProfileSchema, createDefaultComfortProfiles } from "./comfort-profiles.js";

test("creates six named Comfort DNA starter profiles with one active profile", () => {
  const profiles = createDefaultComfortProfiles("g20-primary");
  assert.equal(profiles.length, 6);
  assert.equal(profiles.filter((profile) => profile.active).length, 1);
  assert.equal(profiles[0]?.id, "morning");
  assert.ok(profiles.every((profile) => profile.settings.length === 0));
});

test("rejects duplicate settings and multiple active profiles", () => {
  const base = createDefaultComfortProfiles("g20-primary");
  const invalidSetting = { ...base[0]!, settings: [
    { key: "climate.temperature", category: "climate", value: 21, availability: "manual_only" },
    { key: "climate.temperature", category: "climate", value: 22, availability: "manual_only" },
  ] };
  assert.equal(ComfortProfileSchema.safeParse(invalidSetting).success, false);
  const multipleActive = base.map((profile, index) => ({ ...profile, active: index < 2 }));
  assert.equal(ComfortProfileBatchSchema.safeParse({ profiles: multipleActive }).success, false);
});

test("disabled profile cannot be active", () => {
  const profile = createDefaultComfortProfiles("g20-primary")[0]!;
  assert.equal(ComfortProfileSchema.safeParse({ ...profile, enabled: false, active: true }).success, false);
});