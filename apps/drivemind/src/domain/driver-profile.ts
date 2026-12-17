import { z } from "zod";

export const PreferenceCategorySchema = z.enum(["climate", "media", "route", "comfort"]);
export const PreferenceSourceSchema = z.enum(["manual", "inferred"]);

export const DriverPreferenceSchema = z.object({
  key: z.string().trim().min(1).max(80),
  category: PreferenceCategorySchema,
  value: z.union([z.string().max(160), z.number().finite(), z.boolean()]),
  source: PreferenceSourceSchema,
  confidence: z.number().min(0).max(1),
  sampleCount: z.number().int().min(0),
  updatedAt: z.string().datetime({ offset: true }),
  enabled: z.boolean().default(true),
}).strict();

export type DriverPreference = z.infer<typeof DriverPreferenceSchema>;

export const DriverProfileSchema = z.object({
  id: z.string().trim().min(1).max(80),
  vehicleId: z.string().trim().min(1).max(80),
  learningEnabled: z.boolean(),
  automaticExecutionEnabled: z.boolean(),
  preferences: z.array(DriverPreferenceSchema).max(250),
  updatedAt: z.string().datetime({ offset: true }),
}).strict();

export type DriverProfile = z.infer<typeof DriverProfileSchema>;

export const PreferenceSignalSchema = z.object({
  vehicleId: z.string().trim().min(1).max(80),
  key: z.string().trim().min(1).max(80),
  category: PreferenceCategorySchema,
  value: z.union([z.string().max(160), z.number().finite(), z.boolean()]),
  observedAt: z.string().datetime({ offset: true }),
  context: z.enum(["departure", "arrival", "media_change", "climate_change", "manual_feedback"]),
  explicit: z.boolean().default(false),
}).strict();

export type PreferenceSignal = z.infer<typeof PreferenceSignalSchema>;

export const PreferenceSignalBatchSchema = z.object({
  signals: z.array(PreferenceSignalSchema).min(1).max(500),
}).strict();

export const defaultDriverProfile: DriverProfile = {
  id: "driver-primary",
  vehicleId: "g20-primary",
  learningEnabled: true,
  automaticExecutionEnabled: true,
  preferences: [],
  updatedAt: new Date(0).toISOString(),
};
