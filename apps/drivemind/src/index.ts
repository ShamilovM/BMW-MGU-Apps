import { buildApp } from "./server.js";
import { defaultVehicle } from "./domain/vehicle.js";
import { JsonStore } from "./storage/json-store.js";

const store = new JsonStore();
const port = Number(process.env.PORT ?? 3100);
const host = process.env.HOST ?? "127.0.0.1";
const apiToken = process.env.DRIVEMIND_API_TOKEN;
const loopbackHosts = new Set(["127.0.0.1", "::1", "localhost"]);
if (!loopbackHosts.has(host) && (!apiToken || apiToken.length < 32)) {
  throw new Error("Binding Core API beyond loopback requires DRIVEMIND_API_TOKEN with at least 32 characters.");
}
const app = buildApp(store, apiToken ? { apiToken } : {});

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
