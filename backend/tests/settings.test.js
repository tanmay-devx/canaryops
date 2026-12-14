import test from "node:test";
import assert from "node:assert/strict";
import { buildSettingsHandler } from "../src/handlers/settings.js";
import { createSettingsService, DEFAULT_SETTINGS } from "../src/services/settings.service.js";

function createMockRepo() {
  const store = new Map();
  return {
    async getById(_table, id) {
      return store.get(id) ?? null;
    },
    async upsert(_table, item) {
      store.set(item.id, structuredClone(item));
      return item;
    },
    _store: store,
  };
}

function makeEvent(method, body) {
  return {
    requestContext: { http: { method } },
    body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  };
}

test("Settings API returns default settings when DynamoDB record does not exist", async () => {
  const repo = createMockRepo();
  const handler = buildSettingsHandler(createSettingsService({ tableName: "Settings", repo }));

  const res = await handler(makeEvent("GET"));
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.deepEqual(body, DEFAULT_SETTINGS);
});

test("Settings API updates and persists nested settings under 'default' key", async () => {
  const repo = createMockRepo();
  const handler = buildSettingsHandler(createSettingsService({ tableName: "Settings", repo }));

  const updatedPayload = {
    profile: {
      name: "Dr. Maya Patel",
      role: "Dean of Academic Quality",
      email: "M.Patel@University.edu",
      department: "Academic Affairs",
    },
    preferences: {
      defaultPageSize: 12,
      compactTables: true,
      theme: "dark",
    },
    notifications: {
      emailDigest: false,
      flaggedAlerts: true,
      weeklySummary: true,
    },
  };

  const putRes = await handler(makeEvent("PUT", updatedPayload));
  assert.equal(putRes.statusCode, 200);
  const putBody = JSON.parse(putRes.body);
  assert.equal(putBody.profile.email, "m.patel@university.edu");
  assert.equal(putBody.preferences.theme, "dark");
  assert.equal(putBody.id, undefined);
  assert.equal(repo._store.get("default").id, "default");

  const getRes = await handler(makeEvent("GET"));
  assert.equal(getRes.statusCode, 200);
  assert.deepEqual(JSON.parse(getRes.body), putBody);
});

test("Settings API validates nested fields and handles DynamoDB errors", async () => {
  const repo = createMockRepo();
  const handler = buildSettingsHandler(createSettingsService({ tableName: "Settings", repo }));

  const badTheme = await handler(
    makeEvent("PUT", {
      ...DEFAULT_SETTINGS,
      preferences: { ...DEFAULT_SETTINGS.preferences, theme: "neon" },
    })
  );
  assert.equal(badTheme.statusCode, 400);

  const badJson = await handler(makeEvent("PUT", "{invalid"));
  assert.equal(badJson.statusCode, 400);

  const failingRepo = {
    async getById() {
      throw new Error("DynamoDB unavailable");
    },
  };
  const errHandler = buildSettingsHandler(createSettingsService({ tableName: "Settings", repo: failingRepo }));
  const errRes = await errHandler(makeEvent("GET"));
  assert.equal(errRes.statusCode, 500);
});
