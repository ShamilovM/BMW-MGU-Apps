import Fastify from "fastify";
import { dashboardHtml } from "./web/dashboard.js";
import { evaluateVehicleInsights } from "./domain/insights.js";
import { ObservationBatchSchema } from "./domain/observation.js";
import { createDemoObservations } from "./demo/generator.js";
import { defaultVehicle, VehicleSchema } from "./domain/vehicle.js";
import { JsonStore } from "./storage/json-store.js";

const app = Fastify({ logger: true });
const store = new JsonStore();

app.get("/", async (_request, reply) => reply.type("text/html; charset=utf-8").send(dashboardHtml()));

app.get("/health", async () => ({
  status: "ok",
  service: "drivemind-api",
  version: "0.2.0",
}));

app.get("/api/v1/vehicles", async () => store.listVehicles());

app.get("/api/v1/vehicles/:vehicleId", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  const vehicle = store.getVehicle(vehicleId);
  if (!vehicle) return reply.code(404).send({ error: "vehicle_not_found" });
  return vehicle;
});

app.post("/api/v1/vehicles/validate", async (request, reply) => {
  const parsed = VehicleSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "invalid_vehicle", details: parsed.error.flatten() });
  }
  return { valid: true, vehicle: parsed.data };
});

app.post("/api/v1/observations", async (request, reply) => {
  const parsed = ObservationBatchSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.code(400).send({ error: "invalid_observations", details: parsed.error.flatten() });
  }

  for (const observation of parsed.data.observations) {
    if (!store.getVehicle(observation.vehicleId)) {
      return reply.code(404).send({
        error: "vehicle_not_found",
        vehicleId: observation.vehicleId,
      });
    }
  }

  await store.addObservations(parsed.data.observations);
  return reply.code(202).send({
    accepted: parsed.data.observations.length,
    storage: "local-json",
  });
});

app.get("/api/v1/vehicles/:vehicleId/observations", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) {
    return reply.code(404).send({ error: "vehicle_not_found" });
  }
  return {
    vehicleId,
    observations: store.listObservations(vehicleId),
  };
});

app.get("/api/v1/vehicles/:vehicleId/insights", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) {
    return reply.code(404).send({ error: "vehicle_not_found" });
  }
  const observations = store.listObservations(vehicleId);
  return {
    vehicleId,
    generatedAt: new Date().toISOString(),
    insights: evaluateVehicleInsights(observations),
  };
});

app.post("/api/v1/demo/seed/:vehicleId", async (request, reply) => {
  const { vehicleId } = request.params as { vehicleId: string };
  if (!store.getVehicle(vehicleId)) {
    return reply.code(404).send({ error: "vehicle_not_found" });
  }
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

const port = Number(process.env.PORT ?? 3100);
const host = process.env.HOST ?? "127.0.0.1";

try {
  await store.init();
  if (!store.getVehicle(defaultVehicle.id)) {
    app.log.warn("Default BMW profile is not present in the local data file.");
  }
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  process.exitCode = 1;
}
