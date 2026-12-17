import { z } from "zod";

export const ComfortProfileKindSchema = z.enum(["morning", "evening", "commute", "long_trip", "seasonal", "custom"]);
export const ComfortSettingCategorySchema = z.enum(["climate", "media", "navigation", "cabin", "driving_mode"]);
export const ComfortSettingAvailabilitySchema = z.enum(["manual_only", "vehicle_verified", "recommendation_only", "unavailable", "unknown"]);

export const ComfortSettingSchema = z.object({
  key: z.string().trim().min(1).max(80).regex(/^[a-z0-9._-]+$/),
  category: ComfortSettingCategorySchema,
  value: z.union([z.string().max(160), z.number().finite(), z.boolean()]),
  availability: ComfortSettingAvailabilitySchema,
  note: z.string().trim().max(300).optional(),
}).strict();

export const ComfortProfileSchema = z.object({
  id: z.string().trim().min(1).max(80).regex(/^[a-z0-9._-]+$/),
  vehicleId: z.string().trim().min(1).max(80),
  kind: ComfortProfileKindSchema,
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300),
  enabled: z.boolean(),
  active: z.boolean(),
  settings: z.array(ComfortSettingSchema).max(80),
  updatedAt: z.string().datetime({ offset: true }),
}).strict().superRefine((profile, ctx) => {
  const keys = profile.settings.map((setting) => setting.key);
  if (new Set(keys).size !== keys.length) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["settings"], message: "Setting keys must be unique within a comfort profile." });
  if (profile.active && !profile.enabled) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["active"], message: "A disabled comfort profile cannot be active." });
});

export type ComfortProfile = z.infer<typeof ComfortProfileSchema>;

export const ComfortProfileBatchSchema = z.object({
  profiles: z.array(ComfortProfileSchema).min(1).max(30),
}).strict().superRefine((batch, ctx) => {
  const ids = batch.profiles.map((profile) => profile.id);
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["profiles"], message: "Comfort profile IDs must be unique." });
  if (batch.profiles.filter((profile) => profile.active).length > 1) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["profiles"], message: "Only one comfort profile can be active per vehicle." });
});

const now = "2026-12-17T00:00:00.000Z";
const templates: Array<{ id: string; kind: z.infer<typeof ComfortProfileKindSchema>; title: string; description: string }> = [
  { id: "morning", kind: "morning", title: "Утро", description: "Спокойное начало поездки и привычный комфорт." },
  { id: "evening", kind: "evening", title: "Вечер", description: "Предпочтения для возвращения домой." },
  { id: "commute", kind: "commute", title: "Повседневная поездка", description: "Настройки для регулярных маршрутов." },
  { id: "long-trip", kind: "long_trip", title: "Длительная поездка", description: "Комфорт и мультимедиа в дальней дороге." },
  { id: "seasonal", kind: "seasonal", title: "Сезонный", description: "Сезонные предпочтения владельца." },
  { id: "my-profile", kind: "custom", title: "Мой профиль", description: "Индивидуальные настройки владельца." },
];

export function createDefaultComfortProfiles(vehicleId: string): ComfortProfile[] {
  return templates.map((template, index) => ({
    ...template, vehicleId, enabled: true, active: index === 0, settings: [], updatedAt: now,
  }));
}