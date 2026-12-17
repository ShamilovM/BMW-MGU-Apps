import assert from "node:assert/strict";
import test from "node:test";
import { buildDrivingExperienceOverview, TripSummarySchema } from "./driving-experience.js";

const trustedTrip = {
  id: "trip-1", vehicleId: "g20-primary",
  startedAt: "2026-12-16T08:00:00.000Z", endedAt: "2026-12-16T09:00:00.000Z",
  distanceKm: 42.5, sourceType: "verified_vehicle_adapter" as const,
  source: "test-adapter", quality: "valid" as const,
};

test("calculates distance, duration and average speed from verified trips only", () => {
  const overview = buildDrivingExperienceOverview([
    trustedTrip,
    { ...trustedTrip, id: "demo-trip", distanceKm: 999, sourceType: "simulated_fixture", quality: "simulated" },
  ], new Date("2026-12-17T00:00:00.000Z"));
  assert.equal(overview.available, true);
  assert.equal(overview.verifiedTripCount, 1);
  assert.equal(overview.totalDistanceKm, 42.5);
  assert.equal(overview.totalDurationMinutes, 60);
  assert.equal(overview.averageSpeedKmh, 42.5);
});

test("does not produce metrics when only simulated data exists", () => {
  const overview = buildDrivingExperienceOverview([
    { ...trustedTrip, sourceType: "simulated_fixture", quality: "simulated" },
  ]);
  assert.equal(overview.available, false);
  assert.equal(overview.totalDistanceKm, null);
  assert.equal(overview.averageSpeedKmh, null);
});

test("rejects valid trip claims from an unverified source and reversed timestamps", () => {
  assert.equal(TripSummarySchema.safeParse({
    ...trustedTrip, sourceType: "simulated_fixture",
  }).success, false);
  assert.equal(TripSummarySchema.safeParse({
    ...trustedTrip, endedAt: "2026-12-16T07:00:00.000Z",
  }).success, false);
});

test("ignores future-dated trip summaries", () => {
  const overview = buildDrivingExperienceOverview([
    { ...trustedTrip, startedAt: "2026-12-18T08:00:00.000Z", endedAt: "2026-12-18T09:00:00.000Z" },
  ], new Date("2026-12-17T00:00:00.000Z"));
  assert.equal(overview.available, false);
});
