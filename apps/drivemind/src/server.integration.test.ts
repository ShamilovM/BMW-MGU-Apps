import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Script } from "node:vm";
import { after, before, test } from "node:test";
import { buildApp } from "./server.js";
import { JsonStore } from "./storage/json-store.js";

const vehicleId = "g20-primary";
let directory: string;
let store: JsonStore;
let app: ReturnType<typeof buildApp>;

before(async () => {
  directory = await mkdtemp(join(tmpdir(), "drivemind-api-"));
  store = new JsonStore(join(directory, "drivemind.json"));
  await store.init();
  app = buildApp(store, { logger: false });
  await app.ready();
});

after(async () => {
  await app.close();
  await rm(directory, { recursive: true, force: true });
});

test("health and vehicle endpoints expose the initialized local G20 profile", async () => {
  const health = await app.inject({ method: "GET", url: "/health" });
  assert.equal(health.statusCode, 200);
  assert.equal(health.json().service, "drivemind-api");
  assert.equal(health.json().version, "0.6.0");

  const vehicles = await app.inject({ method: "GET", url: "/api/v1/vehicles" });
  assert.equal(vehicles.statusCode, 200);
  assert.ok(vehicles.json().some((vehicle: { id: string }) => vehicle.id === vehicleId));
});

test("local dashboard serves the connected multi-section DriveMind UI", async () => {
  const response = await app.inject({ method: "GET", url: "/" });
  assert.equal(response.statusCode, 200);
  assert.match(response.headers["content-type"] ?? "", /text\/html/);
  const html = response.body;
  for (const section of ["home", "vehicle", "comfort", "care", "driving", "scenarios", "learning"]) {
    assert.ok(html.includes('data-view="' + section + '"'), "missing dashboard navigation: " + section);
    assert.ok(html.includes('id="view-' + section + '"'), "missing dashboard view: " + section);
  }
  assert.ok(html.includes("/care/records"));
  assert.ok(html.includes("/driving-experience"));
  assert.ok(html.includes("Authorization"));
  const scriptStart = html.indexOf("<script>") + "<script>".length;
  const scriptEnd = html.indexOf("</script>", scriptStart);
  assert.ok(scriptStart >= "<script>".length && scriptEnd > scriptStart, "dashboard inline script must exist");
  assert.doesNotThrow(() => new Script(html.slice(scriptStart, scriptEnd), { filename: "drivemind-dashboard.js" }));
});

test("vehicle identity endpoint distinguishes owner reference data from verified identity", async () => {
  const response = await app.inject({ method: "GET", url: `/api/v1/vehicles/${vehicleId}/identity` });
  assert.equal(response.statusCode, 200);
  const body = response.json();
  assert.equal(body.identity.status, "reference");
  assert.equal(body.identity.source, "owner_profile");
  assert.equal(body.identity.chassis, "G20");
  assert.equal(body.identity.hmiGeneration, "ID7");
  assert.equal(body.identity.vinPresent, false);
  assert.equal(body.adapter.connected, false);
  assert.equal(body.adapter.verified, false);
  assert.ok(body.capabilities.unknown >= 5);
  assert.match(body.note, /не автоматическое распознавание/i);

  const missing = await app.inject({ method: "GET", url: "/api/v1/vehicles/not-a-vehicle/identity" });
  assert.equal(missing.statusCode, 404);
});

test("owner can export a complete per-vehicle data snapshot without cache retention", async () => {
  const response = await app.inject({ method: "GET", url: `/api/v1/vehicles/${vehicleId}/export` });
  assert.equal(response.statusCode, 200);
  assert.match(response.headers["content-type"] ?? "", /application\/json/);
  assert.match(response.headers["cache-control"] ?? "", /no-store/);
  assert.match(response.headers["content-disposition"] ?? "", /attachment/);
  const body = response.json();
  assert.equal(body.schemaVersion, 1);
  assert.equal(body.vehicle.id, vehicleId);
  for (const key of ["driverProfile", "preferenceSignals", "observations", "scenarios", "vehicleFeatures", "comfortProfiles", "vehicleCareRecords", "tripSummaries"]) {
    assert.ok(Array.isArray(body[key]) || (key === "driverProfile" && typeof body[key] === "object"), "missing export section: " + key);
  }
  assert.equal(typeof body.exportedAt, "string");
  const missing = await app.inject({ method: "GET", url: "/api/v1/vehicles/not-a-vehicle/export" });
  assert.equal(missing.statusCode, 404);
});

test("unknown vehicle reads return 404", async () => {
  const response = await app.inject({ method: "GET", url: "/api/v1/vehicles/not-a-vehicle" });
  assert.equal(response.statusCode, 404);
  assert.equal(response.json().error, "vehicle_not_found");
});

test("Vehicle Care stores owner-entered service history without claiming live health", async () => {
  const saved = await app.inject({
    method: "POST",
    url: `/api/v1/vehicles/${vehicleId}/care/records`,
    payload: {
      category: "scheduled_service",
      title: "Замена моторного масла",
      performedAt: "2026-12-01T10:00:00.000Z",
      odometerKm: 60000,
      provider: "Сервис",
    },
  });
  assert.equal(saved.statusCode, 201);
  assert.equal(saved.json().record.source, "owner_entry");
  assert.match(saved.json().note, /не является подтверждением текущего состояния/i);

  const read = await app.inject({ method: "GET", url: `/api/v1/vehicles/${vehicleId}/care` });
  assert.equal(read.statusCode, 200);
  assert.equal(read.json().liveHealthAvailable, false);
  assert.ok(read.json().records.some((record: { title: string }) => record.title === "Замена моторного масла"));

  const invalid = await app.inject({
    method: "POST",
    url: `/api/v1/vehicles/${vehicleId}/care/records`,
    payload: {
      category: "scheduled_service", title: "Подмена статуса", performedAt: "2026-12-01T10:00:00.000Z",
      status: "healthy",
    },
  });
  assert.equal(invalid.statusCode, 400);

  const update = await app.inject({
    method: "PUT",
    url: `/api/v1/vehicles/${vehicleId}/care/records/${saved.json().record.id}`,
    payload: {
      category: "scheduled_service",
      title: "Замена масла и фильтра",
      performedAt: "2026-12-01T10:00:00.000Z",
      odometerKm: 60000,
      provider: "Сервис",
    },
  });
  assert.equal(update.statusCode, 200);
  assert.equal(update.json().record.title, "Замена масла и фильтра");
  assert.equal(update.json().record.createdAt, saved.json().record.createdAt);

  const removed = await app.inject({
    method: "DELETE",
    url: `/api/v1/vehicles/${vehicleId}/care/records/${saved.json().record.id}`,
  });
  assert.equal(removed.statusCode, 200);
  assert.equal(removed.json().deleted, true);
});

test("Driving Experience exposes an honest empty state until verified trip data exists", async () => {
  const response = await app.inject({
    method: "GET",
    url: `/api/v1/vehicles/${vehicleId}/driving-experience`,
  });
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().tripSourceAvailable, false);
  assert.equal(response.json().overview.available, false);
  assert.equal(response.json().overview.totalDistanceKm, null);
  assert.equal(response.json().overview.averageSpeedKmh, null);
  assert.match(response.json().note, /не подключён/);
  assert.match(response.json().note, /не участвуют в расчётах/);
});

test("invalid observations are rejected and valid observations persist", async () => {
  const invalid = await app.inject({
    method: "POST",
    url: "/api/v1/observations",
    payload: { observations: [{ vehicleId, metric: "speed", value: "fast" }] },
  });
  assert.equal(invalid.statusCode, 400);

  const valid = await app.inject({
    method: "POST",
    url: "/api/v1/observations",
    payload: { observations: [{
      vehicleId, metric: "speed_kmh", value: 0, unit: "km/h",
      observedAt: new Date().toISOString(), source: "integration-test", quality: "valid",
    }] },
  });
  assert.equal(valid.statusCode, 202);
  const read = await app.inject({ method: "GET", url: `/api/v1/vehicles/${vehicleId}/observations` });
  assert.equal(read.statusCode, 200);
  assert.ok(read.json().observations.some((item: { source: string }) => item.source === "integration-test"));
});

test("driver profile updates persist through the API", async () => {
  const profile = {
    id: `driver-${vehicleId}`, vehicleId, learningEnabled: true,
    automaticExecutionEnabled: false, preferences: [], updatedAt: new Date().toISOString(),
  };
  const saved = await app.inject({
    method: "PUT", url: `/api/v1/vehicles/${vehicleId}/driver-profile`, payload: profile,
  });
  assert.equal(saved.statusCode, 200);
  const loaded = await app.inject({ method: "GET", url: `/api/v1/vehicles/${vehicleId}/driver-profile` });
  assert.equal(loaded.statusCode, 200);
  assert.equal(loaded.json().automaticExecutionEnabled, false);
});

test("learning disabled by the owner rejects signals without storing them", async () => {
  const current = store.getDriverProfile(vehicleId);
  await store.saveDriverProfile({ ...current, learningEnabled: false });
  const response = await app.inject({
    method: "POST", url: `/api/v1/vehicles/${vehicleId}/preference-signals`,
    payload: { signals: [{
      vehicleId, key: "climate_target_c", category: "climate", value: 21,
      observedAt: new Date().toISOString(), context: "climate_change", explicit: false,
    }] },
  });
  assert.equal(response.statusCode, 409);
  assert.equal(store.listPreferenceSignals(vehicleId).length, 0);
});

test("learning data deletion preserves manually configured preferences", async () => {
  const current = store.getDriverProfile(vehicleId);
  await store.saveDriverProfile({
    ...current, learningEnabled: true,
    preferences: [{
      key: "manual_climate_target", category: "climate", value: 21, source: "manual",
      confidence: 1, sampleCount: 0, updatedAt: new Date().toISOString(), enabled: true,
    }],
  });
  await store.addPreferenceSignals([{
    vehicleId, key: "inferred_climate_target", category: "climate", value: 22,
    observedAt: new Date().toISOString(), context: "climate_change", explicit: false,
  }]);
  const response = await app.inject({ method: "DELETE", url: `/api/v1/vehicles/${vehicleId}/learning-data` });
  assert.equal(response.statusCode, 200);
  assert.equal(store.listPreferenceSignals(vehicleId).length, 0);
  assert.deepEqual(store.getDriverProfile(vehicleId).preferences.map((item) => item.key), ["manual_climate_target"]);
});

test("scenario preview never enables execution without a verified vehicle adapter", async () => {
  const scenario = {
    id: "morning-climate", title: "Утренний климат", description: "Тестовый сценарий",
    trigger: "usual_departure", enabled: true,
    actions: [{
      capability: "climate.temperature", operation: "set", value: 21,
      category: "climate", safeWhileMoving: false,
    }],
  };
  const saved = await app.inject({
    method: "PUT", url: `/api/v1/vehicles/${vehicleId}/scenarios`,
    payload: { scenarios: [scenario] },
  });
  assert.equal(saved.statusCode, 200);

  const preview = await app.inject({
    method: "POST",
    url: `/api/v1/vehicles/${vehicleId}/scenarios/morning-climate/preview`,
    payload: { trigger: "usual_departure", vehicleMotion: "stationary" },
  });
  assert.equal(preview.statusCode, 200);
  assert.equal(preview.json().executionEnabled, false);
  assert.equal(preview.json().decision.status, "suggestion_only");
});

test("demo seed is explicitly marked as simulated data", async () => {
  const response = await app.inject({ method: "POST", url: `/api/v1/demo/seed/${vehicleId}` });
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().quality, "simulated");
  assert.equal(response.json().source, "demo");
});

test("Vehicle DNA endpoint exposes the initial unverified catalog without claiming equipment", async () => {
  const response = await app.inject({ method: "GET", url: `/api/v1/vehicles/${vehicleId}/features` });
  assert.equal(response.statusCode, 200);
  const body = response.json();
  assert.equal(body.vehicleId, vehicleId);
  assert.ok(body.features.length >= 5);
  assert.ok(body.features.every((feature: { status: string }) => feature.status === "unknown"));
  assert.match(body.note, /не активирует и не кодирует/i);
});

test("Comfort DNA templates are available and activation changes preference profile only", async () => {
  const initial = await app.inject({ method: "GET", url: `/api/v1/vehicles/${vehicleId}/comfort-profiles` });
  assert.equal(initial.statusCode, 200);
  assert.equal(initial.json().profiles.length, 6);
  assert.equal(initial.json().revision, 0);
  assert.equal(initial.json().profiles.find((profile: { active: boolean }) => profile.active)?.id, "morning");

  const activated = await app.inject({
    method: "POST",
    url: `/api/v1/vehicles/${vehicleId}/comfort-profiles/commute/activate`,
    payload: { expectedRevision: initial.json().revision },
  });
  assert.equal(activated.statusCode, 200);
  assert.equal(activated.json().activeProfileId, "commute");
  assert.equal(activated.json().revision, 1);
  assert.equal(activated.json().executionEnabled, false);
  assert.match(activated.json().note, /Команды автомобилю не отправлялись/);
});

test("Comfort DNA rejects client claims of verified vehicle controls", async () => {
  const profiles = store.listComfortProfiles(vehicleId);
  profiles[0]!.settings = [{
    key: "climate.temperature", category: "climate", value: 21, availability: "vehicle_verified",
  }];
  const response = await app.inject({
    method: "PUT",
    url: `/api/v1/vehicles/${vehicleId}/comfort-profiles`,
    payload: { expectedRevision: store.getComfortProfilesRevision(vehicleId), profiles },
  });
  assert.equal(response.statusCode, 409);
  assert.equal(response.json().error, "vehicle_capability_unverified");
});



test("Comfort DNA rejects stale writes and returns the latest revision and profiles", async () => {
  const initial = await app.inject({ method: "GET", url: `/api/v1/vehicles/${vehicleId}/comfort-profiles` });
  const revision = initial.json().revision as number;
  const firstProfiles = initial.json().profiles;
  const winner = await app.inject({
    method: "PUT", url: `/api/v1/vehicles/${vehicleId}/comfort-profiles`,
    payload: { expectedRevision: revision, profiles: firstProfiles },
  });
  assert.equal(winner.statusCode, 200);
  assert.equal(winner.json().revision, revision + 1);

  const staleProfiles = firstProfiles.map((profile: { title: string }) => ({ ...profile, title: profile.title + " stale" }));
  const stale = await app.inject({
    method: "PUT", url: `/api/v1/vehicles/${vehicleId}/comfort-profiles`,
    payload: { expectedRevision: revision, profiles: staleProfiles },
  });
  assert.equal(stale.statusCode, 409);
  assert.equal(stale.json().error, "comfort_profiles_conflict");
  assert.equal(stale.json().currentRevision, revision + 1);
  assert.ok(stale.json().profiles.every((profile: { title: string }) => !profile.title.endsWith("stale")));
});

test("Comfort DNA requires an explicit expected revision", async () => {
  const response = await app.inject({
    method: "PUT", url: `/api/v1/vehicles/${vehicleId}/comfort-profiles`,
    payload: { profiles: store.listComfortProfiles(vehicleId) },
  });
  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error, "invalid_comfort_profiles_revision");
});

test("Core API bearer authentication rejects missing and invalid tokens", async () => {
  const protectedApp = buildApp(store, { logger: false, apiToken: "a".repeat(40) });
  await protectedApp.ready();
  try {
    const missing = await protectedApp.inject({ method: "GET", url: "/api/v1/vehicles" });
    assert.equal(missing.statusCode, 401);
    const exportMissing = await protectedApp.inject({ method: "GET", url: `/api/v1/vehicles/${vehicleId}/export` });
    assert.equal(exportMissing.statusCode, 401);
    assert.equal(missing.json().error, "unauthorized");
    const invalid = await protectedApp.inject({
      method: "GET", url: "/api/v1/vehicles",
      headers: { authorization: "Bearer wrong-token" },
    });
    assert.equal(invalid.statusCode, 401);
    const valid = await protectedApp.inject({
      method: "GET", url: "/api/v1/vehicles",
      headers: { authorization: "Bearer " + "a".repeat(40) },
    });
    assert.equal(valid.statusCode, 200);
    const health = await protectedApp.inject({ method: "GET", url: "/health" });
    assert.equal(health.statusCode, 200);
  } finally {
    await protectedApp.close();
  }
});
