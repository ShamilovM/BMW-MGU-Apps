import { z } from "zod";

export const VehicleFeatureStatusSchema = z.enum(["unknown", "detected_equipment", "read_verified", "write_verified", "unsupported", "requires_hardware"]);
export const VehicleFeatureCategorySchema = z.enum(["comfort", "climate", "media", "navigation", "lighting", "driver_assistance", "vehicle_care", "driving_experience", "connectivity", "other"]);

export const VehicleFeatureSchema = z.object({
  id: z.string().trim().min(1).max(100).regex(/^[a-z0-9._-]+$/),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(1000),
  category: VehicleFeatureCategorySchema,
  status: VehicleFeatureStatusSchema,
  evidence: z.string().trim().max(1000).optional(),
  source: z.enum(["owner_build_sheet", "vehicle_inspection", "verified_adapter", "official_documentation", "manual_review"]).optional(),
  requiresHardware: z.array(z.string().trim().min(1).max(120)).default([]),
  marketRestrictions: z.array(z.string().trim().min(1).max(120)).default([]),
  softwareRestrictions: z.array(z.string().trim().min(1).max(120)).default([]),
  safetyNotes: z.string().trim().max(1000).optional(),
  updatedAt: z.string().datetime({ offset: true }),
}).strict().superRefine((feature, ctx) => {
  if (["detected_equipment", "read_verified", "write_verified", "unsupported", "requires_hardware"].includes(feature.status) && (!feature.source || !feature.evidence)) {
    ctx.addIssue({ code: "custom", path: ["evidence"], message: "A non-unknown capability status requires evidence and a source." });
  }
  if (["read_verified", "write_verified"].includes(feature.status) && feature.source !== "verified_adapter") {
    ctx.addIssue({ code: "custom", path: ["source"], message: "Read/write verification requires a verified adapter source." });
  }
});

export type VehicleFeature = z.infer<typeof VehicleFeatureSchema>;

export const VehicleFeatureBatchSchema = z.object({
  features: z.array(VehicleFeatureSchema).max(300),
}).strict().superRefine((batch, ctx) => {
  const ids = batch.features.map((feature) => feature.id);
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", path: ["features"], message: "Feature IDs must be unique within a vehicle." });
});

export const initialVehicleFeatureCatalog: VehicleFeature[] = [
  { id: "factory-equipment", title: "Заводская комплектация", description: "Опции и оборудование должны быть подтверждены заводским списком комплектации или осмотром автомобиля.", category: "other", status: "unknown", requiresHardware: [], marketRestrictions: [], softwareRestrictions: [], updatedAt: "2026-12-17T00:00:00.000Z" },
  { id: "climate-controls", title: "Климатическая система", description: "Доступность чтения и управления отдельными параметрами требует проверки оборудования и официального интерфейса.", category: "climate", status: "unknown", requiresHardware: [], marketRestrictions: [], softwareRestrictions: [], updatedAt: "2026-12-17T00:00:00.000Z" },
  { id: "seat-comfort", title: "Комфорт сидений", description: "Подогрев, вентиляция и память отображаются как доступные только после подтверждения установленного оборудования.", category: "comfort", status: "unknown", requiresHardware: ["Фактически установленное оборудование сидений"], marketRestrictions: [], softwareRestrictions: [], updatedAt: "2026-12-17T00:00:00.000Z" },
  { id: "media-integration", title: "Мультимедиа", description: "Доступность источников и операций зависит от MGU, рынка, версии ПО и разрешённого API.", category: "media", status: "unknown", requiresHardware: [], marketRestrictions: ["Рынок США"], softwareRestrictions: ["Версия MGU / iDrive"], updatedAt: "2026-12-17T00:00:00.000Z" },
  { id: "navigation-integration", title: "Навигация", description: "Проверить регион карт и наличие документированного интерфейса для чтения или изменения предпочтений.", category: "navigation", status: "unknown", requiresHardware: [], marketRestrictions: ["Регион карт и рынок автомобиля"], softwareRestrictions: ["Версия MGU / iDrive"], updatedAt: "2026-12-17T00:00:00.000Z" },
  { id: "ambient-lighting", title: "Атмосферная подсветка", description: "Наличие оборудования и доступность управления должны быть подтверждены отдельно.", category: "lighting", status: "unknown", requiresHardware: ["Установленная система атмосферной подсветки"], marketRestrictions: [], softwareRestrictions: [], updatedAt: "2026-12-17T00:00:00.000Z" },
  { id: "vehicle-health", title: "Состояние автомобиля", description: "Сервисные и диагностические показатели допускаются только из проверенного read-only источника.", category: "vehicle_care", status: "unknown", requiresHardware: [], marketRestrictions: [], softwareRestrictions: [], updatedAt: "2026-12-17T00:00:00.000Z" },
  { id: "driving-modes", title: "Режимы движения", description: "DriveMind может объяснять режимы и хранить предпочтения; изменение режима требует отдельной проверки интерфейса и ограничений безопасности.", category: "driving_experience", status: "unknown", requiresHardware: [], marketRestrictions: [], softwareRestrictions: [], updatedAt: "2026-12-17T00:00:00.000Z" },
];