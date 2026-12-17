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
    storeDeclaredCompatible: true,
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
  const normalized = headUnit.toUpperCase().replace(/\\s+/g, " ");
  if (/(^|\\b)ID\\s*7(\\b|$)/.test(normalized)) return "ID7";
  if (/(^|\\b)ID\\s*8(\\b|$)/.test(normalized)) return "ID8";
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
  return {
    platform,
    storeEligible: true,
    validation: "not_vehicle_validated",
    capabilities: [],
    message: "Платформа заявлена совместимой для MGU Store, но работа на этом автомобиле ещё не проверена. Автомобильные возможности не подтверждены.",
  };
}
