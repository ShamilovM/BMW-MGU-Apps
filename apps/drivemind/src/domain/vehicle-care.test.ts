import assert from "node:assert/strict";
import test from "node:test";
import { VehicleCareRecordInputSchema, VehicleCareRecordSchema } from "./vehicle-care.js";

test("accepts a user-entered service history record without asserting vehicle health", () => {
  const parsed = VehicleCareRecordSchema.parse({
    id: "care-1", vehicleId: "g20-primary", category: "scheduled_service",
    title: "Замена моторного масла", performedAt: "2026-12-01T10:00:00.000Z",
    odometerKm: 60000, source: "owner_entry", createdAt: "2026-12-17T10:00:00.000Z",
  });
  assert.equal(parsed.source, "owner_entry");
});

test("rejects impossible odometer values and unknown client fields", () => {
  assert.equal(VehicleCareRecordInputSchema.safeParse({
    category: "repair", title: "Ремонт", performedAt: "2026-12-01T10:00:00.000Z", odometerKm: -1,
  }).success, false);
  assert.equal(VehicleCareRecordInputSchema.safeParse({
    category: "repair", title: "Ремонт", performedAt: "2026-12-01T10:00:00.000Z", status: "healthy",
  }).success, false);
});
