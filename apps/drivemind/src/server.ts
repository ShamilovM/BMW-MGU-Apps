import Fastify from "fastify";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { dashboardHtml } from "./web/dashboard.js";
import { evaluateVehicleInsights } from "./domain/insights.js";
import { ObservationBatchSchema } from "./domain/observation.js";
import { createDemoObservations } from "./demo/generator.js";
import { VehicleSchema } from "./domain/vehicle.js";
import { DriverProfileSchema, PreferenceSignalBatchSchema } from "./domain/driver-profile.js";
import { inferPreferences } from "./domain/preference-learning.js";
import { evaluateScenario, ScenarioBatchSchema, ScenarioPreviewSchema } from "./domain/scenario-engine.js";
import { JsonStore } from "./storage/json-store.js";
import { resolvePlatformCompatibility, PLATFORM_PROFILES } from "./domain/platform-compatibility.js";
import { ComfortProfileBatchSchema } from "./domain/comfort-profiles.js";
import { VehicleCareRecordInputSchema } from "./domain/vehicle-care.js";
import { buildDrivingExperienceOverview } from "./domain/driving-experience.js";
import { resolveReferenceVehicleIdentity, summarizeCapabilityStatuses } from "./domain/vehicle-identity.js";

export function buildApp(store: JsonStore = new JsonStore(), options: { logger?: boolean; apiToken?: string } = {}) {
const app = Fastify({ logger: options.logger ?? true });

if (options.apiToken) {
  const expected = Buffer.from(options.apiToken, "utf8");
  app.addHook("onRequest", async (request, reply) => {
    if (!request.url.startsWith("/api/")) return;
    const authorization = request.headers.authorization ?? "";
    const suppliedToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    const supplied = Buffer.from(suppliedToken, "utf8");
    const valid = supplied.length === expected.length && timingSafeEqual(supplied, expected);
    if (!valid) return reply.code(401).send({ error: "unauthorized" });
  });
}

app.get("/", async (_request, reply) => reply.type("text/html; charset=utf-8").send(dashboardHtml()));

app.get("/health", async () => ({
  status: "ok",
  service: "drivemind-api",
  version: "0.6.0",
}));

app.get("/api/v1/platform-compatibility", async () => ({ profiles: PLATFORM_PROFILES }));

app.get("/api/v1/vehicles", async () => store.listVehicles());

app.get("/api/v1/vehicles/:vehicleId", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  const vehicle = store.getVehicle(vehicleId);
  if (!vehicle) return reply.code(404).send({ error: "vehicle_not_found" });
  return vehicle;
});

app.get("/api/v1/vehicles/:vehicleId/export", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  const exported = store.exportVehicleData(vehicleId);
  if (!exported) return reply.code(404).send({ error: "vehicle_not_found" });
  reply.header("Content-Disposition", `attachment; filename="drivemind-${vehicleId}-export.json"`);
  reply.header("Cache-Control", "no-store");
  return reply.type("application/json; charset=utf-8").send(exported);
});

app.get("/api/v1/vehicles/:vehicleId/identity", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  const vehicle = store.getVehicle(vehicleId);
  if (!vehicle) return reply.code(404).send({ error: "vehicle_not_found" });
  const identity = resolveReferenceVehicleIdentity(vehicle);
  const features = store.listVehicleFeatures(vehicleId);
  return {
    identity,
    capabilities: summarizeCapabilityStatuses(features),
    capabilityCount: features.length,
    adapter: { connected: false, verified: false },
    note: "Это данные локального профиля владельца, а не автоматическое распознавание автомобиля. Для verified identity и live capabilities требуется проверенный адаптер BMW.",
  };
});

app.post("/api/v1/vehicles/validate", async (request, reply) => {
  const parsed = VehicleSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "invalid_vehicle", details: parsed.error.flatten() });
  }
  return { valid: true, vehicle: parsed.data };
});

app.get("/api/v1/vehicles/:vehicleId/features", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  return {
    vehicleId,
    features: store.listVehicleFeatures(vehicleId),
    note: "Статусы unknown являются намеренными до подтверждения комплектации или проверки адаптером. Этот каталог не активирует и не кодирует функции автомобиля.",
  };
});

app.get("/api/v1/vehicles/:vehicleId/comfort-profiles", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  return { vehicleId, revision: store.getComfortProfilesRevision(vehicleId), profiles: store.listComfortProfiles(vehicleId), executionEnabled: false };
});

app.put("/api/v1/vehicles/:vehicleId/comfort-profiles", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const body = request.body as { expectedRevision?: unknown; profiles?: unknown } | undefined;
  const expectedRevision = body?.expectedRevision;
  if (!Number.isSafeInteger(expectedRevision) || (expectedRevision as number) < 0) {
    return reply.code(400).send({ error: "invalid_comfort_profiles_revision", message: "expectedRevision must be a non-negative integer." });
  }
  const parsed = ComfortProfileBatchSchema.safeParse({ profiles: body?.profiles });
  if (!parsed.success || parsed.data.profiles.some((profile) => profile.vehicleId !== vehicleId)) {
    return reply.code(400).send({ error: "invalid_comfort_profiles", details: parsed.success ? "vehicleId does not match route" : parsed.error.flatten() });
  }
  if (parsed.data.profiles.some((profile) => profile.settings.some((setting) => setting.availability === "vehicle_verified"))) {
    return reply.code(409).send({ error: "vehicle_capability_unverified", message: "Подтверждённые автомобильные интерфейсы пока не подключены. Используйте ручные настройки или рекомендации." });
  }
  const result = await store.replaceComfortProfilesIfRevision(vehicleId, parsed.data.profiles, expectedRevision as number);
  if (!result.saved) return reply.code(409).send({ error: "comfort_profiles_conflict", currentRevision: result.revision, profiles: result.profiles, message: "Профили были изменены другим клиентом. Загрузите актуальную версию и повторите изменение." });
  return { vehicleId, saved: parsed.data.profiles.length, revision: result.revision, profiles: store.listComfortProfiles(vehicleId), executionEnabled: false };
});

app.post("/api/v1/vehicles/:vehicleId/comfort-profiles/:profileId/activate", async (request, reply) => {
  const { vehicleId, profileId } = request.params as { vehicleId: string; profileId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const body = request.body as { expectedRevision?: unknown } | undefined;
  const expectedRevision = body?.expectedRevision;
  if (!Number.isSafeInteger(expectedRevision) || (expectedRevision as number) < 0) {
    return reply.code(400).send({ error: "invalid_comfort_profiles_revision", message: "expectedRevision must be a non-negative integer." });
  }
  const profiles = store.listComfortProfiles(vehicleId);
  const target = profiles.find((profile) => profile.id === profileId);
  if (!target) return reply.code(404).send({ error: "comfort_profile_not_found" });
  if (!target.enabled) return reply.code(409).send({ error: "comfort_profile_disabled" });
  const updated = profiles.map((profile) => ({
    ...profile,
    active: profile.id === profileId,
    updatedAt: new Date().toISOString(),
  }));
  const result = await store.replaceComfortProfilesIfRevision(vehicleId, updated, expectedRevision as number);
  if (!result.saved) return reply.code(409).send({ error: "comfort_profiles_conflict", currentRevision: result.revision, profiles: result.profiles, message: "Профили были изменены другим клиентом. Загрузите актуальную версию и повторите активацию." });
  return { vehicleId, activeProfileId: profileId, revision: result.revision, profiles: store.listComfortProfiles(vehicleId), executionEnabled: false, note: "Активирован только профиль предпочтений. Команды автомобилю не отправлялись." };
});

app.get("/api/v1/vehicles/:vehicleId/compatibility", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  const vehicle = store.getVehicle(vehicleId);
  if (!vehicle) return reply.code(404).send({ error: "vehicle_not_found" });
  return resolvePlatformCompatibility(vehicle.headUnit);
});

app.post("/api/v1/observations", async (request, reply) => {
  const parsed = ObservationBatchSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "invalid_observations", details: parsed.error.flatten() });
  }
  for (const observation of parsed.data.observations) {
    if (!store.getVehicle(observation.vehicleId)) {
      return reply.code(404).send({ error: "vehicle_not_found", vehicleId: observation.vehicleId });
    }
  }
  await store.addObservations(parsed.data.observations);
  return reply.code(202).send({ accepted: parsed.data.observations.length, storage: "local-json" });
});

app.get("/api/v1/vehicles/:vehicleId/care", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  return {
    vehicleId,
    records: store.listVehicleCareRecords(vehicleId),
    liveHealthAvailable: false,
    note: "История обслуживания содержит только записи владельца. Текущие показатели состояния автомобиля не подключены и не диагностируются DriveMind.",
  };
});

app.post("/api/v1/vehicles/:vehicleId/care/records", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const parsed = VehicleCareRecordInputSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "invalid_vehicle_care_record", details: parsed.error.flatten() });
  }
  const record = {
    ...parsed.data,
    id: randomUUID(),
    vehicleId,
    source: "owner_entry" as const,
    createdAt: new Date().toISOString(),
  };
  await store.addVehicleCareRecord(record);
  return reply.code(201).send({ vehicleId, record, note: "Сохранена запись владельца. Она не является подтверждением текущего состояния автомобиля." });
});

app.put("/api/v1/vehicles/:vehicleId/care/records/:recordId", async (request, reply) => {
  const { vehicleId, recordId } = request.params as { vehicleId: string; recordId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const parsed = VehicleCareRecordInputSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "invalid_vehicle_care_record", details: parsed.error.flatten() });
  }
  const existing = store.listVehicleCareRecords(vehicleId).find((item) => item.id === recordId);
  if (!existing) return reply.code(404).send({ error: "vehicle_care_record_not_found" });
  const record = {
    ...parsed.data,
    id: recordId,
    vehicleId,
    source: "owner_entry" as const,
    createdAt: existing.createdAt,
  };
  const updated = await store.updateVehicleCareRecord(record);
  if (!updated) return reply.code(404).send({ error: "vehicle_care_record_not_found" });
  return { vehicleId, record };
});

app.delete("/api/v1/vehicles/:vehicleId/care/records/:recordId", async (request, reply) => {
  const { vehicleId, recordId } = request.params as { vehicleId: string; recordId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const deleted = await store.deleteVehicleCareRecord(vehicleId, recordId);
  if (!deleted) return reply.code(404).send({ error: "vehicle_care_record_not_found" });
  return { vehicleId, recordId, deleted: true };
});

app.get("/api/v1/vehicles/:vehicleId/driving-experience", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const trips = store.listTripSummaries(vehicleId);
  const overview = buildDrivingExperienceOverview(trips);
  return {
    vehicleId,
    trips,
    overview,
    tripSourceAvailable: overview.available,
    note: overview.available
      ? "Сводные показатели рассчитаны по поездкам с quality=valid от verified_vehicle_adapter."
      : "Источник поездок для этого автомобиля пока не подключён. Симулированные, устаревшие и неподтверждённые данные не участвуют в расчётах.",
  };
});

app.get("/api/v1/vehicles/:vehicleId/observations", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  return { vehicleId, observations: store.listObservations(vehicleId) };
});

app.get("/api/v1/vehicles/:vehicleId/insights", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  return {
    vehicleId,
    generatedAt: new Date().toISOString(),
    insights: evaluateVehicleInsights(store.listObservations(vehicleId)),
  };
});

app.get("/api/v1/vehicles/:vehicleId/driver-profile", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  return store.getDriverProfile(vehicleId);
});

app.put("/api/v1/vehicles/:vehicleId/driver-profile", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const parsed = DriverProfileSchema.safeParse(request.body);
  if (!parsed.success || parsed.data.vehicleId !== vehicleId) {
    return reply.code(400).send({ error: "invalid_driver_profile", details: parsed.success ? "vehicleId does not match route" : parsed.error.flatten() });
  }
  const profile = { ...parsed.data, updatedAt: new Date().toISOString() };
  await store.saveDriverProfile(profile);
  return profile;
});

app.post("/api/v1/vehicles/:vehicleId/preference-signals", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const parsed = PreferenceSignalBatchSchema.safeParse(request.body);
  if (!parsed.success || parsed.data.signals.some((signal) => signal.vehicleId !== vehicleId)) {
    return reply.code(400).send({ error: "invalid_preference_signals", details: parsed.success ? "vehicleId does not match route" : parsed.error.flatten() });
  }

  const profile = store.getDriverProfile(vehicleId);
  if (!profile.learningEnabled) {
    return reply.code(409).send({ error: "learning_disabled", message: "Обучение отключено владельцем; сигналы не сохранены." });
  }

  await store.addPreferenceSignals(parsed.data.signals);
  const allSignals = store.listPreferenceSignals(vehicleId);
  const inferred = inferPreferences(allSignals, profile.preferences, { learningEnabled: profile.learningEnabled });
  const preferences = new Map(profile.preferences.map((item) => [item.key, item]));
  for (const preference of inferred) {
    if (preferences.get(preference.key)?.source !== "manual") preferences.set(preference.key, preference);
  }
  const updatedProfile = {
    ...profile,
    preferences: [...preferences.values()],
    updatedAt: new Date().toISOString(),
  };
  await store.saveDriverProfile(updatedProfile);
  return { accepted: parsed.data.signals.length, learned: inferred.length, profile: updatedProfile };
});

app.delete("/api/v1/vehicles/:vehicleId/learning-data", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  await store.clearLearningData(vehicleId);
  return { vehicleId, deleted: true, retained: "manual_preferences" };
});

app.get("/api/v1/vehicles/:vehicleId/scenarios", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  return { vehicleId, scenarios: store.listScenarios(vehicleId) };
});

app.put("/api/v1/vehicles/:vehicleId/scenarios", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const parsed = ScenarioBatchSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "invalid_scenarios", details: parsed.error.flatten() });
  }
  await store.saveScenarios(vehicleId, parsed.data.scenarios);
  return { vehicleId, saved: parsed.data.scenarios.length, scenarios: store.listScenarios(vehicleId) };
});

app.post("/api/v1/vehicles/:vehicleId/scenarios/:scenarioId/preview", async (request, reply) => {
  const { vehicleId, scenarioId } = request.params as { vehicleId: string; scenarioId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const parsed = ScenarioPreviewSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: "invalid_scenario_context", details: parsed.error.flatten() });
  const scenario = store.listScenarios(vehicleId).find((item) => item.id === scenarioId);
  if (!scenario) return reply.code(404).send({ error: "scenario_not_found" });

  const profile = store.getDriverProfile(vehicleId);
  const decision = evaluateScenario(scenario, {
    ...parsed.data,
    automaticExecutionEnabled: profile.automaticExecutionEnabled,
    capabilities: [],
  }, profile.preferences);
  return {
    vehicleId,
    mode: "maximum_automation",
    executionEnabled: false,
    decision,
    note: "Предварительная оценка безопасна: capability registry и адаптеры команд пока не подключены, поэтому команды автомобилю не отправляются.",
  };
});

app.post("/api/v1/demo/seed/:vehicleId", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) return reply.code(404).send({ error: "vehicle_not_found" });
  const demoObservations = createDemoObservations(vehicleId);
  await store.replaceDemoObservations(vehicleId, demoObservations);
  return {
    vehicleId,
    seeded: demoObservations.length,
    source: "demo",
    quality: "simulated",
    message: "Это синтетические данные для демонстрации, они не получены от автомобиля.",
  };
});

return app;
}
