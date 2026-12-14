import test from "node:test";
import assert from "node:assert/strict";
import { buildTeachersHandler } from "../src/handlers/teachers.js";
import { createTeachersService } from "../src/services/teachers.service.js";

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

test("Teachers API CRUD lifecycle and courseIds updates", async () => {
  const repo = createMockRepo();
  const handler = buildTeachersHandler(createTeachersService({ tableName: "Teachers", repo }));

  const createRes = await handler(
    makeEvent("POST", {
      body: {
        name: "Dr. Elena Rostova",
        email: "E.Rostova@University.edu",
        department: "Computer Science",
        title: "Associate Professor",
        courseIds: ["crs-101", "crs-102", "crs-101"],
      },
    })
  );
  assert.equal(createRes.statusCode, 201);
  const created = JSON.parse(createRes.body);
  assert.equal(created.email, "e.rostova@university.edu");
  assert.deepEqual(created.courseIds, ["crs-101", "crs-102"]);

  const patchRes = await handler(
    makeEvent("PATCH", {
      id: created.id,
      body: { courseIds: ["crs-101", "crs-103"], title: "Professor" },
    })
  );
  assert.equal(patchRes.statusCode, 200);
  const updated = JSON.parse(patchRes.body);
  assert.deepEqual(updated.courseIds, ["crs-101", "crs-103"]);
  assert.equal(updated.title, "Professor");

  const delRes = await handler(makeEvent("DELETE", { id: created.id }));
  assert.equal(delRes.statusCode, 200);

  const getMissing = await handler(makeEvent("GET", { id: created.id }));
  assert.equal(getMissing.statusCode, 404);
});

test("Teachers API rejects duplicate emails and invalid payloads", async () => {
  const repo = createMockRepo([
    {
      id: "tch-1",
      name: "Prof. Marcus Vance",
      email: "m.vance@university.edu",
      department: "Computer Science",
      title: "Professor",
      courseIds: ["crs-101"],
    },
  ]);
  const handler = buildTeachersHandler(createTeachersService({ tableName: "Teachers", repo }));

  const dupEmail = await handler(
    makeEvent("POST", {
      body: {
        name: "Another Person",
        email: "M.VANCE@UNIVERSITY.EDU",
        department: "CS",
      },
    })
  );
  assert.equal(dupEmail.statusCode, 409);

  const badEmail = await handler(
    makeEvent("POST", {
      body: {
        name: "Bad Email",
        email: "not-an-email",
        department: "CS",
      },
    })
  );
  assert.equal(badEmail.statusCode, 400);

  const badCourseIds = await handler(
    makeEvent("PATCH", {
      id: "tch-1",
      body: { courseIds: "crs-101" },
    })
  );
  assert.equal(badCourseIds.statusCode, 400);
});

test("Teachers API handles DynamoDB failures", async () => {
  const failingRepo = {
    async getById() {
      throw new Error("Connection timeout");
    },
  };
  const handler = buildTeachersHandler(createTeachersService({ tableName: "Teachers", repo: failingRepo }));
  const res = await handler(makeEvent("GET", { id: "tch-1" }));
  assert.equal(res.statusCode, 500);
});
