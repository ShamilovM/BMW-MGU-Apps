import { z } from "zod";
import type { DriverPreference } from "./driver-profile.js";

export const ScenarioActionSchema = z.object({
  capability: z.string().trim().min(1).max(100),
  operation: z.string().trim().min(1).max(100),
  preferenceKey: z.string().trim().min(1).max(80).optional(),
  value: z.union([z.string().max(160), z.number().finite(), z.boolean()]),
  category: z.enum(["climate", "media", "route", "comfort"]),
  safeWhileMoving: z.boolean(),
}).strict();

export type ScenarioAction = z.infer<typeof ScenarioActionSchema>;

export const ScenarioDefinitionSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(300),
  trigger: z.enum(["usual_departure", "usual_arrival", "long_trip", "manual"]),
  actions: z.array(ScenarioActionSchema).min(1).max(12),
  enabled: z.boolean(),
}).strict();

export type ScenarioDefinition = z.infer<typeof ScenarioDefinitionSchema>;

export const ScenarioBatchSchema = z.object({
  scenarios: z.array(ScenarioDefinitionSchema).max(100),
}).strict();

export const ScenarioPreviewSchema = z.object({
  trigger: z.enum(["usual_departure", "usual_arrival", "long_trip", "manual"]),
  vehicleMotion: z.enum(["stationary", "moving", "unknown"]),
}).strict();

export interface VerifiedCapability {
  id: string;
  verified: boolean;
  automaticExecutionAllowed: boolean;
}

export interface ScenarioContext {
  trigger: ScenarioDefinition["trigger"];
  vehicleMotion: "stationary" | "moving" | "unknown";
  automaticExecutionEnabled: boolean;
  capabilities: VerifiedCapability[];
}

export interface ScenarioDecision {
  scenarioId: string;
  status: "ready" | "suggestion_only" | "blocked";
  executableActions: ScenarioAction[];
  suggestedActions: ScenarioAction[];
  reasons: string[];
}

export function evaluateScenario(
  scenario: ScenarioDefinition,
  context: ScenarioContext,
  preferences: DriverPreference[] = [],
): ScenarioDecision {
  if (!scenario.enabled) {
    return { scenarioId: scenario.id, status: "blocked", executableActions: [], suggestedActions: [], reasons: ["Сценарий отключён владельцем."] };
  }
  if (scenario.trigger !== "manual" && scenario.trigger !== context.trigger) {
    return { scenarioId: scenario.id, status: "blocked", executableActions: [], suggestedActions: [], reasons: ["Условие запуска не совпало."] };
  }

  const executableActions: ScenarioAction[] = [];
  const suggestedActions: ScenarioAction[] = [];
  const reasons: string[] = [];

  for (const action of scenario.actions) {
    const capability = context.capabilities.find((item) => item.id === action.capability);
    const preference = action.preferenceKey
      ? preferences.find((item) => item.enabled && item.key === action.preferenceKey)
      : undefined;

    if (!capability?.verified || !capability.automaticExecutionAllowed) {
      suggestedActions.push(action);
      reasons.push(`Возможность «${action.capability}» не подтверждена для автоматического выполнения.`);
      continue;
    }
    if (context.vehicleMotion === "unknown" || (context.vehicleMotion === "moving" && !action.safeWhileMoving)) {
      suggestedActions.push(action);
      reasons.push("Состояние движения неизвестно либо действие разрешено только на стоянке.");
      continue;
    }
    if (preference && preference.confidence < 0.6 && preference.source === "inferred") {
      suggestedActions.push(action);
      reasons.push("Уверенность в изученном предпочтении пока недостаточна.");
      continue;
    }
    executableActions.push(action);
  }

  if (!context.automaticExecutionEnabled) {
    suggestedActions.push(...executableActions.splice(0));
    reasons.push("Автоматическое выполнение отключено в настройках владельца.");
  }

  const status = executableActions.length > 0
    ? "ready"
    : suggestedActions.length > 0 ? "suggestion_only" : "blocked";
  return { scenarioId: scenario.id, status, executableActions, suggestedActions, reasons };
}

export function applyPreferencesToScenario(
  scenario: ScenarioDefinition,
  preferences: DriverPreference[],
): ScenarioDefinition {
  const actions = scenario.actions.map((action) => {
    const preference = action.preferenceKey
      ? preferences.find((item) => item.enabled && item.key === action.preferenceKey)
      : undefined;
    return preference ? { ...action, value: preference.value } : action;
  });
  return { ...scenario, actions };
}
