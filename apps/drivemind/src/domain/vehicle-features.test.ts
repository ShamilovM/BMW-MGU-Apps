import assert from "node:assert/strict";
import test from "node:test";
import { VehicleFeatureSchema, VehicleFeatureBatchSchema } from "./vehicle-features.js";

const base = {
  id: "climate-controls", title: "Climate controls", description: "Verify climate feature availability.",
  category: "climate" as const, status: "unknown" as const, requiresHardware: [],
  marketRestrictions: [], softwareRestrictions: [], updatedAt: "2026-12-17T10:00:00.000Z",
};

test("unknown Vehicle DNA entries do not require or imply evidence", () => {
  assert.equal(VehicleFeatureSchema.parse(base).status, "unknown");
});

test("confirmed equipment requires explicit evidence and provenance", () => {
  assert.equal(VehicleFeatureSchema.safeParse({ ...base, status: "detected_equipment" }).success, false);
  assert.equal(VehicleFeatureSchema.safeParse({ ...base, status: "detected_equipment", source: "owner_build_sheet", evidence: "Option listed on supplied build sheet" }).success, true);
});

test("write verification requires a verified adapter source", () => {
  assert.equal(VehicleFeatureSchema.safeParse({ ...base, status: "write_verified", source: "manual_review", evidence: "Reviewed manually" }).success, false);
  assert.equal(VehicleFeatureSchema.safeParse({ ...base, status: "write_verified", source: "verified_adapter", evidence: "Confirmed on target vehicle" }).success, true);
});

test("feature batches reject duplicate IDs", () => {
  assert.equal(VehicleFeatureBatchSchema.safeParse({ features: [base, base] }).success, false);
});