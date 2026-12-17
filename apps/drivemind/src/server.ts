import Fastify from "fastify";
import { ObservationBatchSchema } from "./domain/observation.js";
import { defaultVehicle, VehicleSchema } from "./domain/vehicle.js";

const app = Fastify({ logger: true });
const observations: unknown[] = [];

app.get("/health", async () => ({
  status: "ok",
  service: "drivemind-api",
  version: "0.1.0",
}));

app.get("/api/v1/vehicles", async () => [defaultVehicle]);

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

  observations.push(...parsed.data.observations);
  return reply.code(202).send({
    accepted: parsed.data.observations.length,
    storage: "volatile-development-store",
    note: "Development scaffold: observations are held in memory and will be lost on restart.",
  });
});

app.get("/api/v1/vehicles/:vehicleId/observations", async (request, reply) => {
  const params = request.params as { vehicleId: string };
  const vehicleObservations = observations.filter(
    (item) => typeof item === "object" && item !== null &&
      "vehicleId" in item && item.vehicleId === params.vehicleId,
  );
  return reply.send({ vehicleId: params.vehicleId, observations: vehicleObservations });
});

const port = Number(process.env.PORT ?? 3100);
const host = process.env.HOST ?? "127.0.0.1";

try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  process.exitCode = 1;
}
