import test from "node:test";
import assert from "node:assert/strict";
import { buildCoursesHandler } from "../src/handlers/courses.js";
import { createCoursesService } from "../src/services/courses.service.js";

function createMockRepo(initial = []) {
  const store = new Map(initial.map((item) => [item.id, structuredClone(item)]));
  return {
    async getAll() {
      return [...store.values()];
    },
    async getById(_table, id) {
      return store.get(id) ?? null;
    },
    async create(_table, item) {
      store.set(item.id, structuredClone(item));
      return item;
    },
    async update(_table, id, updates) {
      const current = store.get(id);
      if (!current) {
        const err = new Error("Missing");
        err.name = "ConditionalCheckFailedException";
        throw err;
      }
      const next = { ...current, ...updates };
      store.set(id, next);
      return next;
    },
    async remove(_table, id) {
      store.delete(id);
      return true;
    },
  };
}

function makeEvent(method, { id, body } = {}) {
  return {
    requestContext: { http: { method } },
    pathParameters: id ? { id } : undefined,
    body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  };
}

test("Courses API CRUD lifecycle and uppercase code normalization", async () => {
  const repo = createMockRepo();
  const service = createCoursesService({ tableName: "canaryops-dev-Courses", repo });
  const handler = buildCoursesHandler(service);

  // Create
  const createRes = await handler(
    makeEvent("POST", {
      body: {
        code: "cs-401",
        name: "Cloud Architecture",
        department: "Computer Science",
        credits: 4,
        semester: "Spring 2027",
      },
    })
  );
  assert.equal(createRes.statusCode, 201);
  const created = JSON.parse(createRes.body);
  assert.equal(created.code, "CS-401");
  assert.equal(created.credits, 4);
  assert.ok(created.id.startsWith("crs-"));

  // List
  const listRes = await handler(makeEvent("GET"));
  assert.equal(listRes.statusCode, 200);
  const list = JSON.parse(listRes.body);
  assert.equal(list.length, 1);

  // Get by ID
  const getRes = await handler(makeEvent("GET", { id: created.id }));
  assert.equal(getRes.statusCode, 200);
  assert.equal(JSON.parse(getRes.body).name, "Cloud Architecture");

  // Patch
  const patchRes = await handler(
    makeEvent("PATCH", { id: created.id, body: { code: "cs-402", credits: 3 } })
  );
  assert.equal(patchRes.statusCode, 200);
  const updated = JSON.parse(patchRes.body);
  assert.equal(updated.code, "CS-402");
  assert.equal(updated.credits, 3);

  // Delete
  const delRes = await handler(makeEvent("DELETE", { id: created.id }));
  assert.equal(delRes.statusCode, 200);

  // Confirm deleted
  const afterDel = await handler(makeEvent("GET", { id: created.id }));
  assert.equal(afterDel.statusCode, 404);
});

test("Courses API prevents duplicate course codes on POST and PATCH", async () => {
  const repo = createMockRepo([
    { id: "crs-1", code: "CS-301", name: "Distributed Systems", department: "CS", credits: 4, semester: "Fall 2026" },
    { id: "crs-2", code: "MATH-215", name: "Linear Algebra", department: "Math", credits: 3, semester: "Fall 2026" },
  ]);
  const handler = buildCoursesHandler(createCoursesService({ tableName: "Courses", repo }));

  const dupCreate = await handler(
    makeEvent("POST", { body: { code: "cs-301", name: "Duplicate", department: "CS" } })
  );
  assert.equal(dupCreate.statusCode, 409);

  const dupPatch = await handler(
    makeEvent("PATCH", { id: "crs-2", body: { code: "CS-301" } })
  );
  assert.equal(dupPatch.statusCode, 409);
});

test("Courses API validates request bodies and handles missing records", async () => {
  const repo = createMockRepo();
  const handler = buildCoursesHandler(createCoursesService({ tableName: "Courses", repo }));

  const invalidJson = await handler(makeEvent("POST", { body: "{bad json" }));
  assert.equal(invalidJson.statusCode, 400);

  const missingFields = await handler(makeEvent("POST", { body: { code: "CS-101" } }));
  assert.equal(missingFields.statusCode, 400);

  const badCredits = await handler(
    makeEvent("POST", { body: { code: "CS-101", name: "Intro CS", department: "CS", credits: 99 } })
  );
  assert.equal(badCredits.statusCode, 400);

  const notFound = await handler(makeEvent("GET", { id: "crs-missing" }));
  assert.equal(notFound.statusCode, 404);
});

test("Courses API handles DynamoDB errors gracefully", async () => {
  const failingRepo = {
    async getAll() {
      throw new Error("DynamoDB throughput exceeded");
    },
  };
  const handler = buildCoursesHandler(createCoursesService({ tableName: "Courses", repo: failingRepo }));
  const res = await handler(makeEvent("GET"));
  assert.equal(res.statusCode, 500);
  assert.equal(JSON.parse(res.body).message, "Internal server error.");
});
