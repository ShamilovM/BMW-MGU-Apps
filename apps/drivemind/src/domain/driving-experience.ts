import { z } from "zod";

export const TripQualitySchema = z.enum([
  "valid",
  "estimated",
  "stale",
  "invalid",
  "simulated",
]);

export const TripSourceTypeSchema = z.enum([
  "verified_vehicle_adapter",
  "simulated_fixture",
]);

export const TripSummarySchema = z.object({
  id: z.string().trim().min(1).max(100),
  vehicleId: z.string().trim().min(1).max(80),
  startedAt: z.string().datetime({ offset: true }),
  endedAt: z.string().datetime({ offset: true }),
  distanceKm: z.number().finite().nonnegative().max(100_000),
  sourceType: TripSourceTypeSchema,
  source: z.string().trim().min(1).max(100),
  quality: TripQualitySchema,
}).strict().superRefine((trip, context) => {
  if (Date.parse(trip.endedAt) < Date.parse(trip.startedAt)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["endedAt"], message: "Trip end must not precede trip start." });
  }
  if (trip.quality === "valid" && trip.sourceType !== "verified_vehicle_adapter") {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["sourceType"], message: "A valid trip requires a verified vehicle adapter." });
  }
  if (trip.quality === "simulated" && trip.sourceType !== "simulated_fixture") {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["sourceType"], message: "Simulated trips must be marked as simulated fixtures." });
  }
});

export type TripSummary = z.infer<typeof TripSummarySchema>;

export interface DrivingExperienceOverview {
  available: boolean;
  verifiedTripCount: number;
  totalDistanceKm: number | null;
  totalDurationMinutes: number | null;
  averageSpeedKmh: number | null;
  latestTripAt: string | null;
}

export function buildDrivingExperienceOverview(
  trips: TripSummary[],
  now = new Date(),
): DrivingExperienceOverview {
  const trusted = trips.filter((trip) =>
    trip.sourceType === "verified_vehicle_adapter" &&
    trip.quality === "valid" &&
    Number.isFinite(Date.parse(trip.startedAt)) &&
    Number.isFinite(Date.parse(trip.endedAt)) &&
    Date.parse(trip.endedAt) >= Date.parse(trip.startedAt) &&
    Date.parse(trip.endedAt) <= now.getTime(),
  );
  if (trusted.length === 0) {
    return {
      available: false,
      verifiedTripCount: 0,
      totalDistanceKm: null,
      totalDurationMinutes: null,
      averageSpeedKmh: null,
      latestTripAt: null,
    };
  }

  const totalDistanceKm = trusted.reduce((sum, trip) => sum + trip.distanceKm, 0);
  const totalDurationMs = trusted.reduce(
    (sum, trip) => sum + Date.parse(trip.endedAt) - Date.parse(trip.startedAt),
    0,
  );
  const totalDurationMinutes = totalDurationMs / 60_000;
  return {
    available: true,
    verifiedTripCount: trusted.length,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    totalDurationMinutes: Math.round(totalDurationMinutes * 10) / 10,
    averageSpeedKmh: totalDurationMs > 0
      ? Math.round((totalDistanceKm / (totalDurationMs / 3_600_000)) * 10) / 10
      : null,
    latestTripAt: trusted.reduce(
      (latest, trip) => Date.parse(trip.endedAt) > Date.parse(latest) ? trip.endedAt : latest,
      trusted[0]!.endedAt,
    ),
  };
}
