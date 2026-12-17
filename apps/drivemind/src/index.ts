import { buildApp } from "./server.js";
import { defaultVehicle } from "./domain/vehicle.js";
import { JsonStore } from "./storage/json-store.js";

const store = new JsonStore();
const app = buildApp(store);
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
