import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { z } from "zod";
import { DriverProfileSchema, PreferenceSignalSchema, defaultDriverProfile, type DriverProfile, type PreferenceSignal } from "../domain/driver-profile.js";
import { ObservationSchema, type Observation } from "../domain/observation.js";
import { ScenarioDefinitionSchema, type ScenarioDefinition } from "../domain/scenario-engine.js";
import { defaultVehicle, VehicleSchema, type Vehicle } from "../domain/vehicle.js";
import { VehicleFeatureSchema, initialVehicleFeatureCatalog, type VehicleFeature } from "../domain/vehicle-features.js";
import { ComfortProfileSchema, createDefaultComfortProfiles, type ComfortProfile } from "../domain/comfort-profiles.js";
import { VehicleCareRecordSchema, type VehicleCareRecord } from "../domain/vehicle-care.js";
import { TripSummarySchema, type TripSummary } from "../domain/driving-experience.js";

const StoredScenarioSchema = z.object({
  vehicleId: z.string().trim().min(1).max(80),
  scenario: ScenarioDefinitionSchema,
}).strict();

type StoredScenario = z.infer<typeof StoredScenarioSchema>;

interface StoreSnapshot {
  version: 6;
  vehicles: Vehicle[];
  observations: Observation[];
  driverProfiles: DriverProfile[];
  preferenceSignals: PreferenceSignal[];
  scenarios: StoredScenario[];
  vehicleFeatures: { vehicleId: string; feature: VehicleFeature }[];
  comfortProfiles: ComfortProfile[];
  comfortProfileRevisions: { vehicleId: string; revision: number }[];
  vehicleCareRecords: VehicleCareRecord[];
  tripSummaries: TripSummary[];
}

const makeDefaultProfile = (vehicleId: string): DriverProfile => ({
  ...defaultDriverProfile,
  id: `driver-${vehicleId}`,
  vehicleId,
  preferences: [],
});

const emptySnapshot = (): StoreSnapshot => ({
  version: 6,
  vehicles: [defaultVehicle],
  observations: [],
  driverProfiles: [makeDefaultProfile(defaultVehicle.id)],
  preferenceSignals: [],
  scenarios: [],
  vehicleFeatures: initialVehicleFeatureCatalog.map((feature) => ({ vehicleId: defaultVehicle.id, feature })),
  comfortProfiles: createDefaultComfortProfiles(defaultVehicle.id),
  comfortProfileRevisions: [{ vehicleId: defaultVehicle.id, revision: 0 }],
  vehicleCareRecords: [],
  tripSummaries: [],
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
      if (typeof parsed === "object" && parsed !== null && "version" in parsed && typeof parsed.version === "number" && parsed.version < 6) {
        await this.persist();
      }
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

  listVehicleFeatures(vehicleId: string): VehicleFeature[] {
    return this.snapshot.vehicleFeatures.filter((item) => item.vehicleId === vehicleId).map((item) => structuredClone(item.feature));
  }

  exportVehicleData(vehicleId: string): {
    schemaVersion: 1;
    exportedAt: string;
    vehicle: Vehicle;
    driverProfile: DriverProfile;
    preferenceSignals: PreferenceSignal[];
    observations: Observation[];
    scenarios: ScenarioDefinition[];
    vehicleFeatures: VehicleFeature[];
    comfortProfiles: ComfortProfile[];
    comfortProfilesRevision: number;
    vehicleCareRecords: VehicleCareRecord[];
    tripSummaries: TripSummary[];
  } | undefined {
    const vehicle = this.getVehicle(vehicleId);
    if (!vehicle) return undefined;
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      vehicle,
      driverProfile: this.getDriverProfile(vehicleId),
      preferenceSignals: this.listPreferenceSignals(vehicleId),
      observations: this.listObservations(vehicleId),
      scenarios: this.listScenarios(vehicleId),
      vehicleFeatures: this.listVehicleFeatures(vehicleId),
      comfortProfiles: this.listComfortProfiles(vehicleId),
      comfortProfilesRevision: this.getComfortProfilesRevision(vehicleId),
      vehicleCareRecords: this.listVehicleCareRecords(vehicleId),
      tripSummaries: this.listTripSummaries(vehicleId),
    };
  }

  async saveVehicleFeatures(vehicleId: string, features: VehicleFeature[]): Promise<void> {
    await this.enqueueWrite(async () => {
      this.snapshot.vehicleFeatures = this.snapshot.vehicleFeatures.filter((item) => item.vehicleId !== vehicleId);
      this.snapshot.vehicleFeatures.push(...features.map((feature) => ({ vehicleId, feature: structuredClone(feature) })));
      await this.persist();
    });
  }

  listComfortProfiles(vehicleId: string): ComfortProfile[] {
    return this.snapshot.comfortProfiles.filter((item) => item.vehicleId === vehicleId).map((item) => structuredClone(item));
  }

  getComfortProfilesRevision(vehicleId: string): number {
    return this.snapshot.comfortProfileRevisions.find((item) => item.vehicleId === vehicleId)?.revision ?? 0;
  }

  async replaceComfortProfilesIfRevision(
    vehicleId: string,
    profiles: ComfortProfile[],
    expectedRevision: number,
  ): Promise<{ saved: true; revision: number } | { saved: false; revision: number; profiles: ComfortProfile[] }> {
    let result: { saved: true; revision: number } | { saved: false; revision: number; profiles: ComfortProfile[] } | undefined;
    await this.enqueueWrite(async () => {
      const currentRevision = this.getComfortProfilesRevision(vehicleId);
      if (currentRevision !== expectedRevision) {
        result = { saved: false, revision: currentRevision, profiles: this.listComfortProfiles(vehicleId) };
        return;
      }
      this.snapshot.comfortProfiles = this.snapshot.comfortProfiles.filter((item) => item.vehicleId !== vehicleId);
      this.snapshot.comfortProfiles.push(...profiles.map((profile) => structuredClone(profile)));
      const revision = currentRevision + 1;
      const revisionIndex = this.snapshot.comfortProfileRevisions.findIndex((item) => item.vehicleId === vehicleId);
      if (revisionIndex >= 0) this.snapshot.comfortProfileRevisions[revisionIndex] = { vehicleId, revision };
      else this.snapshot.comfortProfileRevisions.push({ vehicleId, revision });
      await this.persist();
      result = { saved: true, revision };
    });
    if (!result) throw new Error("Comfort profile update did not complete.");
    return result;
  }

  async saveComfortProfiles(vehicleId: string, profiles: ComfortProfile[]): Promise<void> {
    const revision = this.getComfortProfilesRevision(vehicleId);
    const result = await this.replaceComfortProfilesIfRevision(vehicleId, profiles, revision);
    if (!result.saved) throw new Error("Comfort profile revision conflict.");
  }

  listVehicleCareRecords(vehicleId: string): VehicleCareRecord[] {
    return this.snapshot.vehicleCareRecords
      .filter((record) => record.vehicleId === vehicleId)
      .sort((a, b) => Date.parse(b.performedAt) - Date.parse(a.performedAt))
      .map((record) => structuredClone(record));
  }

  async addVehicleCareRecord(record: VehicleCareRecord): Promise<void> {
    const validated = VehicleCareRecordSchema.parse(record);
    await this.enqueueWrite(async () => {
      this.snapshot.vehicleCareRecords.push(structuredClone(validated));
      await this.persist();
    });
  }

  async updateVehicleCareRecord(record: VehicleCareRecord): Promise<boolean> {
    const validated = VehicleCareRecordSchema.parse(record);
    let updated = false;
    await this.enqueueWrite(async () => {
      const index = this.snapshot.vehicleCareRecords.findIndex(
        (item) => item.vehicleId === validated.vehicleId && item.id === validated.id,
      );
      if (index < 0) return;
      this.snapshot.vehicleCareRecords[index] = structuredClone(validated);
      await this.persist();
      updated = true;
    });
    return updated;
  }

  async deleteVehicleCareRecord(vehicleId: string, recordId: string): Promise<boolean> {
    let deleted = false;
    await this.enqueueWrite(async () => {
      const index = this.snapshot.vehicleCareRecords.findIndex(
        (item) => item.vehicleId === vehicleId && item.id === recordId,
      );
      if (index < 0) return;
      this.snapshot.vehicleCareRecords.splice(index, 1);
      await this.persist();
      deleted = true;
    });
    return deleted;
  }

  listTripSummaries(vehicleId: string): TripSummary[] {
    return this.snapshot.tripSummaries
      .filter((trip) => trip.vehicleId === vehicleId)
      .sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt))
      .map((trip) => structuredClone(trip));
  }

  async addTripSummaries(items: TripSummary[]): Promise<void> {
    const validated = items.map((item) => TripSummarySchema.parse(item));
    await this.enqueueWrite(async () => {
      for (const item of validated) {
        const index = this.snapshot.tripSummaries.findIndex(
          (existing) => existing.vehicleId === item.vehicleId && existing.id === item.id,
        );
        if (index >= 0) this.snapshot.tripSummaries[index] = structuredClone(item);
        else this.snapshot.tripSummaries.push(structuredClone(item));
      }
      await this.persist();
    });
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

  getDriverProfile(vehicleId: string): DriverProfile {
    const profile = this.snapshot.driverProfiles.find((item) => item.vehicleId === vehicleId);
    return structuredClone(profile ?? makeDefaultProfile(vehicleId));
  }

  async saveDriverProfile(profile: DriverProfile): Promise<void> {
    await this.enqueueWrite(async () => {
      const index = this.snapshot.driverProfiles.findIndex((item) => item.vehicleId === profile.vehicleId);
      if (index >= 0) this.snapshot.driverProfiles[index] = structuredClone(profile);
      else this.snapshot.driverProfiles.push(structuredClone(profile));
      await this.persist();
    });
  }

  listPreferenceSignals(vehicleId: string): PreferenceSignal[] {
    return this.snapshot.preferenceSignals
      .filter((item) => item.vehicleId === vehicleId)
      .map((item) => structuredClone(item));
  }

  async addPreferenceSignals(items: PreferenceSignal[]): Promise<void> {
    await this.enqueueWrite(async () => {
      this.snapshot.preferenceSignals.push(...items.map((item) => structuredClone(item)));
      await this.persist();
    });
  }

  listScenarios(vehicleId: string): ScenarioDefinition[] {
    return this.snapshot.scenarios
      .filter((item) => item.vehicleId === vehicleId)
      .map((item) => structuredClone(item.scenario));
  }

  async saveScenarios(vehicleId: string, scenarios: ScenarioDefinition[]): Promise<void> {
    await this.enqueueWrite(async () => {
      this.snapshot.scenarios = this.snapshot.scenarios.filter((item) => item.vehicleId !== vehicleId);
      this.snapshot.scenarios.push(...scenarios.map((scenario) => ({
        vehicleId,
        scenario: structuredClone(scenario),
      })));
      await this.persist();
    });
  }

  async clearLearningData(vehicleId: string): Promise<void> {
    await this.enqueueWrite(async () => {
      this.snapshot.preferenceSignals = this.snapshot.preferenceSignals.filter((item) => item.vehicleId !== vehicleId);
      const profile = this.snapshot.driverProfiles.find((item) => item.vehicleId === vehicleId);
      if (profile) {
        profile.preferences = profile.preferences.filter((item) => item.source === "manual");
        profile.updatedAt = new Date().toISOString();
      }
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
        !("vehicles" in value) || !("observations" in value) ||
        (value.version !== 1 && value.version !== 2 && value.version !== 3 && value.version !== 4 && value.version !== 5 && value.version !== 6) ||
        !Array.isArray(value.vehicles) || !Array.isArray(value.observations)) {
      throw new Error("DriveMind data file has an unsupported or invalid format.");
    }

    const vehicles = value.vehicles.map((item) => VehicleSchema.parse(item));
    const observations = value.observations.map((item) => ObservationSchema.parse(item));
    const versionTwo = value.version === 2 || value.version === 3 || value.version === 4 || value.version === 5 || value.version === 6;
    const driverProfiles = versionTwo && "driverProfiles" in value && Array.isArray(value.driverProfiles)
      ? value.driverProfiles.map((item) => DriverProfileSchema.parse(item))
      : [];
    const preferenceSignals = versionTwo && "preferenceSignals" in value && Array.isArray(value.preferenceSignals)
      ? value.preferenceSignals.map((item) => PreferenceSignalSchema.parse(item))
      : [];
    const scenarios = versionTwo && "scenarios" in value && Array.isArray(value.scenarios)
      ? value.scenarios.map((item) => StoredScenarioSchema.parse(item))
      : [];
    const vehicleFeatures = value.version >= 3 && "vehicleFeatures" in value && Array.isArray(value.vehicleFeatures)
      ? value.vehicleFeatures.map((item) => {
          if (typeof item !== "object" || item === null || !("vehicleId" in item) || !("feature" in item)) throw new Error("Invalid stored vehicle feature.");
          return { vehicleId: z.string().min(1).max(80).parse(item.vehicleId), feature: VehicleFeatureSchema.parse(item.feature) };
        })
      : vehicles.flatMap((vehicle) => vehicle.id === defaultVehicle.id
          ? initialVehicleFeatureCatalog.map((feature) => ({ vehicleId: vehicle.id, feature }))
          : []);

    const comfortProfiles = value.version >= 4 && "comfortProfiles" in value && Array.isArray(value.comfortProfiles)
      ? value.comfortProfiles.map((item) => ComfortProfileSchema.parse(item))
      : vehicles.flatMap((vehicle) => createDefaultComfortProfiles(vehicle.id));

    const comfortProfileRevisions = value.version >= 5 && "comfortProfileRevisions" in value && Array.isArray(value.comfortProfileRevisions)
      ? value.comfortProfileRevisions.map((item) => {
          if (typeof item !== "object" || item === null || !("vehicleId" in item) || !("revision" in item)) throw new Error("Invalid stored comfort profile revision.");
          return { vehicleId: z.string().min(1).max(80).parse(item.vehicleId), revision: z.number().int().nonnegative().parse(item.revision) };
        })
      : vehicles.map((vehicle) => ({ vehicleId: vehicle.id, revision: 0 }));

    for (const vehicle of vehicles) {
      if (!driverProfiles.some((profile) => profile.vehicleId === vehicle.id)) {
        driverProfiles.push(makeDefaultProfile(vehicle.id));
      }
    }

    const vehicleCareRecords = value.version >= 6 && "vehicleCareRecords" in value && Array.isArray(value.vehicleCareRecords)
      ? value.vehicleCareRecords.map((item) => VehicleCareRecordSchema.parse(item))
      : [];
    const tripSummaries = value.version >= 6 && "tripSummaries" in value && Array.isArray(value.tripSummaries)
      ? value.tripSummaries.map((item) => TripSummarySchema.parse(item))
      : [];

    return { version: 6, vehicles, observations, driverProfiles, preferenceSignals, scenarios, vehicleFeatures, comfortProfiles, comfortProfileRevisions, vehicleCareRecords, tripSummaries };
  }
}
