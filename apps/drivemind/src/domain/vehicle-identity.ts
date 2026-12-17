import { z } from "zod";
import type { Vehicle } from "./vehicle.js";

export const VehicleIdentityStatusSchema = z.enum(["verified", "reference", "unknown"]);
export const VehicleIdentitySourceSchema = z.enum(["verified_adapter", "owner_profile", "vehicle_inspection", "official_documentation"]);

export const VehicleIdentitySchema = z.object({
  vehicleId: z.string().trim().min(1).max(80),
  status: VehicleIdentityStatusSchema,
  source: VehicleIdentitySourceSchema.optional(),
  evidence: z.string().trim().min(1).max(1000).optional(),
  observedAt: z.string().datetime({ offset: true }).optional(),
  make: z.string().trim().min(1).max(40).optional(),
  model: z.string().trim().min(1).max(80).optional(),
  chassis: z.string().trim().min(1).max(20).optional(),
  modelYear: z.number().int().min(1990).max(2100).optional(),
  engine: z.string().trim().min(1).max(40).optional(),
  headUnit: z.string().trim().min(1).max(40).optional(),
  hmiGeneration: z.enum(["ID7", "ID8", "unknown"]).default("unknown"),
  market: z.string().trim().min(1).max(40).optional(),
  vinPresent: z.boolean().default(false),
  conflicts: z.array(z.string().trim().min(1).max(80)).default([]),
}).strict().superRefine((identity, ctx) => {
  if (identity.status === "unknown" && identity.source) {
    ctx.addIssue({ code: "custom", path: ["source"], message: "Unknown identity cannot claim a source." });
  }
  if (identity.status === "reference" && identity.source !== "owner_profile") {
    ctx.addIssue({ code: "custom", path: ["source"], message: "Reference identity must originate from the owner profile." });
  }
  if (identity.status === "verified" && (identity.source !== "verified_adapter" || !identity.evidence || !identity.observedAt)) {
    ctx.addIssue({ code: "custom", path: ["evidence"], message: "Verified identity requires a verified adapter, evidence and observation time." });
  }
  if (identity.conflicts.length && identity.status === "verified") {
    ctx.addIssue({ code: "custom", path: ["conflicts"], message: "Conflicting identity fields cannot be marked verified." });
  }
  if (identity.vinPresent) {
    ctx.addIssue({ code: "custom", path: ["vinPresent"], message: "Full VIN presence must not be exposed in the public identity response." });
  }
});

export type VehicleIdentity = z.infer<typeof VehicleIdentitySchema>;

export function resolveReferenceVehicleIdentity(vehicle?: Vehicle | null): VehicleIdentity {
  if (!vehicle) {
    return VehicleIdentitySchema.parse({
      vehicleId: "unknown",
      status: "unknown",
      hmiGeneration: "unknown",
      vinPresent: false,
      conflicts: [],
    });
  }

  const headUnit = vehicle.headUnit;
  const normalizedHeadUnit = headUnit?.toUpperCase().replace(/[^A-Z0-9]/g, "") ?? "";
  const hmiGeneration = normalizedHeadUnit.includes("ID7") ? "ID7"
    : normalizedHeadUnit.includes("ID8") ? "ID8" : "unknown";

  return VehicleIdentitySchema.parse({
    vehicleId: vehicle.id,
    status: "reference",
    source: "owner_profile",
    evidence: "Параметры взяты из локального профиля владельца; автоматическая идентификация автомобиля не выполнялась.",
    make: vehicle.make,
    model: vehicle.model,
    chassis: vehicle.chassis,
    modelYear: vehicle.modelYear,
    ...(vehicle.engine ? { engine: vehicle.engine } : {}),
    ...(headUnit ? { headUnit } : {}),
    hmiGeneration,
    vinPresent: false,
    conflicts: [],
  });
}

export function summarizeCapabilityStatuses(features: Array<{ status: string }>) {
  return features.reduce((summary, feature) => {
    if (feature.status in summary) summary[feature.status as keyof typeof summary] += 1;
    return summary;
  }, {
    unknown: 0,
    detected_equipment: 0,
    read_verified: 0,
    write_verified: 0,
    unsupported: 0,
    requires_hardware: 0,
  });
}
