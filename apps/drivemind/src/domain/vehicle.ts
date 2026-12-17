import { z } from "zod";

export const VehicleSchema = z.object({
  id: z.string().trim().min(1).max(80),
  make: z.literal("BMW"),
  model: z.string().trim().min(1).max(80),
  chassis: z.string().trim().min(1).max(20),
  modelYear: z.number().int().min(1990).max(2100),
  engine: z.string().trim().min(1).max(40).optional(),
  headUnit: z.string().trim().min(1).max(40).optional(),
  displayName: z.string().trim().min(1).max(80),
}).strict();

export type Vehicle = z.infer<typeof VehicleSchema>;

export const defaultVehicle: Vehicle = {
  id: "g20-primary",
  make: "BMW",
  model: "330i xDrive",
  chassis: "G20",
  modelYear: 2022,
  engine: "B46D",
  headUnit: "MGU ID7",
  displayName: "Моя BMW G20",
};
