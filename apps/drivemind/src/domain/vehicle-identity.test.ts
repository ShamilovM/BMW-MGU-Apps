import assert from "node:assert/strict";
import test from "node:test";
import { VehicleIdentitySchema, resolveReferenceVehicleIdentity, summarizeCapabilityStatuses } from "./vehicle-identity.js";
import { defaultVehicle } from "./vehicle.js";

test("owner profile is exposed as reference data, never as verified identity", () => {
  const identity = resolveReferenceVehicleIdentity(defaultVehicle);
  assert.equal(identity.status, "reference");
  assert.equal(identity.source, "owner_profile");
  assert.equal(identity.chassis, "G20");
  assert.equal(identity.hmiGeneration, "ID7");
  assert.equal(identity.vinPresent, false);
  assert.match(identity.evidence ?? "", /автоматическая идентификация автомобиля не выполнялась/i);
});

test("missing vehicle identity fails closed with unknown values", () => {
  const identity = resolveReferenceVehicleIdentity(null);
  assert.equal(identity.status, "unknown");
  assert.equal(identity.hmiGeneration, "unknown");
  assert.equal(identity.make, undefined);
  assert.equal(identity.source, undefined);
});

test("verified identity requires adapter evidence and observation time", () => {
  const invalid = {
    vehicleId: "g20-primary", status: "verified", source: "verified_adapter",
    make: "BMW", hmiGeneration: "ID7", vinPresent: false, conflicts: [],
  };
  assert.equal(VehicleIdentitySchema.safeParse(invalid).success, false);
  assert.equal(VehicleIdentitySchema.safeParse({
    ...invalid,
    evidence: "Identity returned by the connected and validated vehicle adapter.",
    observedAt: "2026-12-18T00:00:00.000Z",
  }).success, true);
});

test("conflicting fields cannot be marked verified and public identity cannot expose VIN", () => {
  const base = {
    vehicleId: "g20-primary", status: "verified", source: "verified_adapter",
    evidence: "Adapter evidence", observedAt: "2026-12-18T00:00:00.000Z",
    make: "BMW", hmiGeneration: "ID7", vinPresent: false,
  };
  assert.equal(VehicleIdentitySchema.safeParse({ ...base, conflicts: ["chassis"] }).success, false);
  assert.equal(VehicleIdentitySchema.safeParse({ ...base, vinPresent: true, conflicts: [] }).success, false);
});

test("capability summary preserves unknown and verified states independently", () => {
  assert.deepEqual(summarizeCapabilityStatuses([
    { status: "unknown" }, { status: "unknown" }, { status: "read_verified" },
    { status: "unsupported" }, { status: "requires_hardware" },
  ]), {
    unknown: 2, detected_equipment: 0, read_verified: 1,
    write_verified: 0, unsupported: 1, requires_hardware: 1,
  });
});
