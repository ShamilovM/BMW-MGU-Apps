import { z } from "zod";

export const ObservationQualitySchema = z.enum([
  "valid",
  "estimated",
  "stale",
  "invalid",
  "simulated",
]);

export const ObservationSchema = z.object({
  vehicleId: z.string().trim().min(1).max(80),
  metric: z.string().trim().regex(/^[a-z][a-z0-9_]{1,63}$/),
  value: z.number().finite(),
  unit: z.string().trim().min(1).max(24),
  observedAt: z.string().datetime({ offset: true }),
  source: z.string().trim().min(1).max(80),
  quality: ObservationQualitySchema,
}).strict();

export type Observation = z.infer<typeof ObservationSchema>;

export const ObservationBatchSchema = z.object({
  observations: z.array(ObservationSchema).min(1).max(500),
}).strict();

export function isUsableForInsights(observation: Observation, now = new Date()): boolean {
  if (observation.quality !== "valid") return false;
  const observedAt = Date.parse(observation.observedAt);
  return Number.isFinite(observedAt) && observedAt <= now.getTime();
}
