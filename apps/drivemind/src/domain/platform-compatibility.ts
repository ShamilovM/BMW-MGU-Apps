import { z } from "zod";

export const HmiGenerationSchema = z.enum(["ID7", "ID8", "unknown"]);
export type HmiGeneration = z.infer<typeof HmiGenerationSchema>;

export const PLATFORM_PROFILES = [
  {
    id: "ID7",
    label: "BMW MGU / iDrive 7",
    storeDeclaredCompatible: true,
    vehicleValidated: false,
    availableCapabilities: [],
  },
  {
    id: "ID8",
    label: "BMW MGU / iDrive 8",
    storeDeclaredCompatible: false,
    vehicleValidated: false,
    availableCapabilities: [],
  },
] as const;

export interface PlatformCompatibility {
  platform: HmiGeneration;
  storeEligible: boolean | null;
  validation: "not_vehicle_validated" | "unknown_platform";
  capabilities: string[];
  message: string;
}

export function detectHmiGeneration(headUnit?: string): HmiGeneration {
  if (!headUnit) return "unknown";
  const normalized = headUnit.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (normalized.includes("ID7")) return "ID7";
  if (normalized.includes("ID8")) return "ID8";
  return "unknown";
}

export function resolvePlatformCompatibility(headUnit?: string): PlatformCompatibility {
  const platform = detectHmiGeneration(headUnit);
  if (platform === "unknown") {
    return {
      platform,
      storeEligible: null,
      validation: "unknown_platform",
      capabilities: [],
      message: "Поколение MGU не определено. Функции автомобиля не активированы.",
    };
  }
  const profile = PLATFORM_PROFILES.find((item) => item.id === platform);
  const storeEligible = profile?.storeDeclaredCompatible ?? false;
  return {
    platform,
    storeEligible,
    validation: "not_vehicle_validated",
    capabilities: [],
    message: storeEligible
      ? "Платформа указана как целевая для MGU Store, но работа на этом автомобиле ещё не проверена. Автомобильные возможности не подтверждены."
      : "Платформа распознана, но не включена в текущий каталог MGU Store. Совместимость приложения не заявлена; автомобильные функции не активированы.",
  };
}
