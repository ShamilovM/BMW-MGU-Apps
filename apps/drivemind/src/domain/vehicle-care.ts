import { z } from "zod";

export const VehicleCareCategorySchema = z.enum([
  "scheduled_service",
  "repair",
  "inspection",
  "tires",
  "battery",
  "other",
]);

export const VehicleCareRecordInputSchema = z.object({
  category: VehicleCareCategorySchema,
  title: z.string().trim().min(1).max(100),
  performedAt: z.string().datetime({ offset: true }),
  odometerKm: z.number().finite().nonnegative().max(2_000_000).optional(),
  provider: z.string().trim().min(1).max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
}).strict();

export const VehicleCareRecordSchema = VehicleCareRecordInputSchema.extend({
  id: z.string().trim().min(1).max(100),
  vehicleId: z.string().trim().min(1).max(80),
  source: z.literal("owner_entry"),
  createdAt: z.string().datetime({ offset: true }),
}).strict();

export type VehicleCareRecordInput = z.infer<typeof VehicleCareRecordInputSchema>;
export type VehicleCareRecord = z.infer<typeof VehicleCareRecordSchema>;

export const VehicleCareRecordBatchSchema = z.object({
  records: z.array(VehicleCareRecordSchema).max(500),
}).strict();
