import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { ObservationSchema, type Observation } from "../domain/observation.js";
import { defaultVehicle, VehicleSchema, type Vehicle } from "../domain/vehicle.js";

interface StoreSnapshot {
  version: 1;
  vehicles: Vehicle[];
  observations: Observation[];
}

const emptySnapshot = (): StoreSnapshot => ({
  version: 1,
  vehicles: [defaultVehicle],
  observations: [],
});

export class JsonStore {
  private snapshot: StoreSnapshot = emptySnapshot();
  private writeQueue: Promise<void> = Promise.resolve();
  private readonly filePath: string;

  constructor(filePath = process.env.DRIVEMIND_DATA_FILE ?? "./data/drivemind.json") {
    this.filePath = resolve(filePath);
  }

  async init(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed: unknown = JSON.parse(raw);
      this.snapshot = this.parseSnapshot(parsed);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      this.snapshot = emptySnapshot();
      await this.persist();
    }
  }

  listVehicles(): Vehicle[] {
    return structuredClone(this.snapshot.vehicles);
  }

  getVehicle(vehicleId: string): Vehicle | undefined {
    const vehicle = this.snapshot.vehicles.find((item) => item.id === vehicleId);
    return vehicle ? structuredClone(vehicle) : undefined;
  }

  listObservations(vehicleId: string): Observation[] {
    return this.snapshot.observations
      .filter((item) => item.vehicleId === vehicleId)
      .map((item) => structuredClone(item));
  }

  async addObservations(items: Observation[]): Promise<void> {
    await this.enqueueWrite(async () => {
      this.snapshot.observations.push(...items.map((item) => structuredClone(item)));
      await this.persist();
    });
  }

  async replaceDemoObservations(vehicleId: string, items: Observation[]): Promise<void> {
    await this.enqueueWrite(async () => {
      this.snapshot.observations = this.snapshot.observations.filter(
        (item) => !(item.vehicleId === vehicleId && item.source === "demo"),
      );
      this.snapshot.observations.push(...items.map((item) => structuredClone(item)));
      await this.persist();
    });
  }

  private async enqueueWrite(operation: () => Promise<void>): Promise<void> {
    const next = this.writeQueue.then(operation);
    this.writeQueue = next.catch(() => undefined);
    await next;
  }

  private async persist(): Promise<void> {
    const temporaryPath = `${this.filePath}.${process.pid}.tmp`;
    await writeFile(temporaryPath, JSON.stringify(this.snapshot, null, 2), "utf8");
    await rename(temporaryPath, this.filePath);
  }

  private parseSnapshot(value: unknown): StoreSnapshot {
    if (typeof value !== "object" || value === null || !("version" in value) ||
        !("vehicles" in value) || !("observations" in value) || value.version !== 1 ||
        !Array.isArray(value.vehicles) || !Array.isArray(value.observations)) {
      throw new Error("DriveMind data file has an unsupported or invalid format.");
    }

    const vehicles = value.vehicles.map((item) => VehicleSchema.parse(item));
    const observations = value.observations.map((item) => ObservationSchema.parse(item));
    return { version: 1, vehicles, observations };
  }
}
