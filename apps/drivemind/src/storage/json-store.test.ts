import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { defaultVehicle } from "../domain/vehicle.js";
import { JsonStore } from "./json-store.js";

async function withStore(run: (directory: string, file: string) => Promise<void>): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), "drivemind-store-test-"));
  const file = join(directory, "drivemind.json");
  try { await run(directory, file); } finally { await rm(directory, { recursive: true, force: true }); }
}

test("creates a valid v6 store and persists observations across restart", async () => {
  await withStore(async (_directory, file) => {
    const store = new JsonStore(file);
    await store.init();
    await store.addObservations([{
      vehicleId: defaultVehicle.id, metric: "battery_voltage", value: 12.4, unit: "V",
      observedAt: "2026-12-17T10:00:00.000Z", source: "offline-test", quality: "simulated",
    }]);
    const driverProfile = store.getDriverProfile(defaultVehicle.id);
    driverProfile.preferences = [{
      key: "manual_climate", category: "climate", value: 21, source: "manual",
      confidence: 1, sampleCount: 0, updatedAt: "2026-12-17T10:00:00.000Z", enabled: true,
    }];
    await store.saveDriverProfile(driverProfile);
    await store.addPreferenceSignals([{
      vehicleId: defaultVehicle.id, key: "climate_signal", category: "climate", value: 21,
      observedAt: "2026-12-17T10:00:00.000Z", context: "climate_change", explicit: false,
    }]);
    const restarted = new JsonStore(file);
    await restarted.init();
    assert.equal(restarted.listObservations(defaultVehicle.id).length, 1);
    assert.equal(restarted.listObservations(defaultVehicle.id)[0]?.quality, "simulated");
    assert.equal(restarted.getDriverProfile(defaultVehicle.id).preferences[0]?.key, "manual_climate");
    assert.equal(restarted.listPreferenceSignals(defaultVehicle.id).length, 1);
  });
});

test("migrates v1 data to v6 without dropping vehicle observations", async () => {
  await withStore(async (_directory, file) => {
    const observation = {
      vehicleId: defaultVehicle.id, metric: "battery_voltage", value: 12.2, unit: "V",
      observedAt: "2026-12-17T09:00:00.000Z", source: "legacy", quality: "valid",
    };
    await writeFile(file, JSON.stringify({
      version: 1, vehicles: [defaultVehicle], observations: [observation],
    }), "utf8");
    const store = new JsonStore(file);
    await store.init();
    const persisted = JSON.parse(await readFile(file, "utf8")) as { version: number };
    assert.equal(persisted.version, 6);
    assert.deepEqual(store.listObservations(defaultVehicle.id), [observation]);
    assert.equal(store.getDriverProfile(defaultVehicle.id).vehicleId, defaultVehicle.id);
  });
});

test("migrates v2 data to v6 and initializes an unverified Vehicle DNA catalog", async () => {
  await withStore(async (_directory, file) => {
    await writeFile(file, JSON.stringify({ version: 2, vehicles: [defaultVehicle], observations: [], driverProfiles: [], preferenceSignals: [], scenarios: [] }), "utf8");
    const store = new JsonStore(file);
    await store.init();
    assert.ok(store.listVehicleFeatures(defaultVehicle.id).length >= 5);
    assert.ok(store.listVehicleFeatures(defaultVehicle.id).every((feature) => feature.status === "unknown"));
    const persisted = JSON.parse(await readFile(file, "utf8")) as { version: number };
    assert.equal(persisted.version, 6);
  });
});

test("persists Vehicle DNA catalog across restart", async () => {
  await withStore(async (_directory, file) => {
    const store = new JsonStore(file);
    await store.init();
    const features = store.listVehicleFeatures(defaultVehicle.id);
    features[0] = { ...features[0]!, evidence: "Owner-provided factory build sheet received", source: "owner_build_sheet", status: "detected_equipment" };
    await store.saveVehicleFeatures(defaultVehicle.id, features);
    const restarted = new JsonStore(file);
    await restarted.init();
    assert.equal(restarted.listVehicleFeatures(defaultVehicle.id)[0]?.status, "detected_equipment");
  });
});

test("migrates v3 data to v6 and initializes default comfort profiles", async () => {
  await withStore(async (_directory, file) => {
    await writeFile(file, JSON.stringify({ version: 3, vehicles: [defaultVehicle], observations: [], driverProfiles: [], preferenceSignals: [], scenarios: [], vehicleFeatures: [] }), "utf8");
    const store = new JsonStore(file);
    await store.init();
    assert.equal(store.listComfortProfiles(defaultVehicle.id).length, 6);
    assert.equal(store.listComfortProfiles(defaultVehicle.id).filter((profile) => profile.active).length, 1);
    const persisted = JSON.parse(await readFile(file, "utf8")) as { version: number };
    assert.equal(persisted.version, 6);
  });
});

test("persists Vehicle Care owner records and verified trip summaries", async () => {
  await withStore(async (_directory, file) => {
    const store = new JsonStore(file);
    await store.init();
    await store.addVehicleCareRecord({
      id: "care-oil-1", vehicleId: defaultVehicle.id, category: "scheduled_service",
      title: "Замена моторного масла", performedAt: "2026-12-01T10:00:00.000Z",
      odometerKm: 60000, provider: "Owner entry", source: "owner_entry", createdAt: "2026-12-17T10:00:00.000Z",
    });
    await store.addTripSummaries([{
      id: "trip-1", vehicleId: defaultVehicle.id, startedAt: "2026-12-16T08:00:00.000Z",
      endedAt: "2026-12-16T09:00:00.000Z", distanceKm: 42.5,
      sourceType: "verified_vehicle_adapter", source: "test-adapter", quality: "valid",
    }]);
    await store.addTripSummaries([{
      id: "trip-1", vehicleId: defaultVehicle.id, startedAt: "2026-12-16T08:00:00.000Z",
      endedAt: "2026-12-16T09:00:00.000Z", distanceKm: 43.5,
      sourceType: "verified_vehicle_adapter", source: "test-adapter", quality: "valid",
    }]);
    const restarted = new JsonStore(file);
    await restarted.init();
    assert.equal(restarted.listVehicleCareRecords(defaultVehicle.id)[0]?.title, "Замена моторного масла");
    assert.equal(restarted.listTripSummaries(defaultVehicle.id).length, 1);
    assert.equal(restarted.listTripSummaries(defaultVehicle.id)[0]?.distanceKm, 43.5);
  });
});

test("migrates v5 data to v6 and initializes Vehicle Care and Driving Experience collections", async () => {
  await withStore(async (_directory, file) => {
    await writeFile(file, JSON.stringify({
      version: 5, vehicles: [defaultVehicle], observations: [], driverProfiles: [], preferenceSignals: [],
      scenarios: [], vehicleFeatures: [], comfortProfiles: [], comfortProfileRevisions: [{ vehicleId: defaultVehicle.id, revision: 3 }],
    }), "utf8");
    const store = new JsonStore(file);
    await store.init();
    const persisted = JSON.parse(await readFile(file, "utf8")) as { version: number };
    assert.equal(persisted.version, 6);
    assert.equal(store.listVehicleCareRecords(defaultVehicle.id).length, 0);
    assert.equal(store.listTripSummaries(defaultVehicle.id).length, 0);
    assert.equal(store.getComfortProfilesRevision(defaultVehicle.id), 3);
  });
});

test("persists comfort profiles and active selection across restart", async () => {
  await withStore(async (_directory, file) => {
    const store = new JsonStore(file);
    await store.init();
    const profiles = store.listComfortProfiles(defaultVehicle.id).map((profile) => ({ ...profile, active: profile.id === "commute" }));
    profiles[2]!.settings = [{ key: "cabin.temperature", category: "climate", value: 21, availability: "manual_only", note: "Owner preference only" }];
    await store.saveComfortProfiles(defaultVehicle.id, profiles);
    const restarted = new JsonStore(file);
    await restarted.init();
    assert.equal(restarted.listComfortProfiles(defaultVehicle.id).find((profile) => profile.active)?.id, "commute");
    assert.equal(restarted.listComfortProfiles(defaultVehicle.id)[2]?.settings[0]?.value, 21);
  });
});


test("atomically accepts only one concurrent Comfort DNA update at a given revision", async () => {
  await withStore(async (_directory, file) => {
    const store = new JsonStore(file);
    await store.init();
    const revision = store.getComfortProfilesRevision(defaultVehicle.id);
    const base = store.listComfortProfiles(defaultVehicle.id);
    const first = base.map((profile) => ({ ...profile, title: profile.title + " A" }));
    const second = base.map((profile) => ({ ...profile, title: profile.title + " B" }));
    const results = await Promise.all([
      store.replaceComfortProfilesIfRevision(defaultVehicle.id, first, revision),
      store.replaceComfortProfilesIfRevision(defaultVehicle.id, second, revision),
    ]);
    assert.equal(results.filter((result) => result.saved).length, 1);
    assert.equal(results.filter((result) => !result.saved).length, 1);
    assert.equal(store.getComfortProfilesRevision(defaultVehicle.id), revision + 1);
    const persisted = JSON.parse(await readFile(file, "utf8")) as { comfortProfileRevisions: { vehicleId: string; revision: number }[] };
    assert.equal(persisted.comfortProfileRevisions.find((item) => item.vehicleId === defaultVehicle.id)?.revision, revision + 1);
  });
});

test("clears inferred learning data but retains manual preferences", async () => {
  await withStore(async (_directory, file) => {
    const store = new JsonStore(file);
    await store.init();
    const profile = store.getDriverProfile(defaultVehicle.id);
    profile.preferences = [
      { key: "cabin_temperature", category: "climate", value: 20, source: "manual", confidence: 1, sampleCount: 0, updatedAt: "2026-12-17T10:00:00.000Z", enabled: true },
      { key: "favorite_station", category: "media", value: "FM 1", source: "inferred", confidence: 0.9, sampleCount: 4, updatedAt: "2026-12-17T10:00:00.000Z", enabled: true },
    ];
    await store.saveDriverProfile(profile);
    await store.addPreferenceSignals([{
      vehicleId: defaultVehicle.id, key: "favorite_station", category: "media", value: "FM 1",
      observedAt: "2026-12-17T09:00:00.000Z", context: "media_change", explicit: false,
    }]);
    await store.clearLearningData(defaultVehicle.id);
    const updated = store.getDriverProfile(defaultVehicle.id);
    assert.deepEqual(updated.preferences.map((item) => item.source), ["manual"]);
    assert.equal(store.listPreferenceSignals(defaultVehicle.id).length, 0);
  });
});

test("serializes concurrent writes without losing appended observations", async () => {
  await withStore(async (_directory, file) => {
    const store = new JsonStore(file);
    await store.init();
    await Promise.all(Array.from({ length: 12 }, (_, index) => store.addObservations([{
      vehicleId: defaultVehicle.id, metric: "battery_voltage", value: 12 + index / 10, unit: "V",
      observedAt: new Date(Date.parse("2026-12-17T10:00:00.000Z") + index * 1000).toISOString(),
      source: "concurrency-test", quality: "simulated",
    }])));
    assert.equal(store.listObservations(defaultVehicle.id).length, 12);
    const persisted = JSON.parse(await readFile(file, "utf8")) as { observations: unknown[] };
    assert.equal(persisted.observations.length, 12);
  });
});
