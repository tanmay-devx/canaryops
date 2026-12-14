import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

process.env.FEEDBACK_TABLE = "canaryops-dev-Feedback";

const { handler } = await import("../src/handlers/feedback.js");

function makeEvent(method, { id, body } = {}) {
  return {
    requestContext: { http: { method } },
    pathParameters: id ? { id } : undefined,
    body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  };
}

test("Feedback API: GET all, GET by ID, POST, PATCH, DELETE lifecycle", async (t) => {
  const store = new Map();

  t.mock.method(DynamoDBDocumentClient.prototype, "send", async (command) => {
    const name = command.constructor.name;
    if (name === "ScanCommand") {
      return { Items: [...store.values()] };
    }
    if (name === "GetCommand") {
      return { Item: store.get(command.input.Key.id) };
    }
    if (name === "PutCommand") {
      const item = command.input.Item;
      if (store.has(item.id)) {
        const err = new Error("Exists");
        err.name = "ConditionalCheckFailedException";
        throw err;
      }
      store.set(item.id, structuredClone(item));
      return {};
    }
    if (name === "UpdateCommand") {
      const id = command.input.Key.id;
      const existing = store.get(id);
      if (!existing) {
        const err = new Error("Missing");
        err.name = "ConditionalCheckFailedException";
        throw err;
      }
      const next = { ...existing };
      const names = command.input.ExpressionAttributeNames;
      const values = command.input.ExpressionAttributeValues;
      Object.keys(names).forEach((alias, idx) => {
        const field = names[alias];
        const valKey = `:value${idx}`;
        next[field] = values[valKey];
      });
      store.set(id, next);
      return { Attributes: next };
    }
    if (name === "DeleteCommand") {
      store.delete(command.input.Key.id);
      return {};
    }
    throw new Error(`Unexpected command: ${name}`);
  });

  // POST valid feedback
  const createRes = await handler(
    makeEvent("POST", {
      body: {
        studentId: "stu-2026-001",
        courseId: "crs-101",
        teacherId: "tch-01",
        rating: 5,
        comment: "Great distributed systems lecture.",
      },
    })
  );
  assert.equal(createRes.statusCode, 201);
  const created = JSON.parse(createRes.body);
  assert.equal(created.studentId, "STU-2026-001");
  assert.equal(created.status, "Pending");
  assert.ok(created.id.startsWith("fb-"));

  // GET all
  const listRes = await handler(makeEvent("GET"));
  assert.equal(listRes.statusCode, 200);
  const list = JSON.parse(listRes.body);
  assert.equal(list.length, 1);

  // GET by ID
  const getRes = await handler(makeEvent("GET", { id: created.id }));
  assert.equal(getRes.statusCode, 200);
  assert.equal(JSON.parse(getRes.body).id, created.id);

  // PATCH
  const patchRes = await handler(
    makeEvent("PATCH", {
      id: created.id,
      body: { rating: 4, status: "Reviewed", comment: "Updated comment" },
    })
  );
  assert.equal(patchRes.statusCode, 200);
  const updated = JSON.parse(patchRes.body);
  assert.equal(updated.rating, 4);
  assert.equal(updated.status, "Reviewed");
  assert.equal(updated.comment, "Updated comment");

  // DELETE
  const delRes = await handler(makeEvent("DELETE", { id: created.id }));
  assert.equal(delRes.statusCode, 200);

  // GET nonexistent after delete
  const afterDel = await handler(makeEvent("GET", { id: created.id }));
  assert.equal(afterDel.statusCode, 404);
});

test("Feedback API: validation failures, missing fields, invalid rating, and 404s", async (t) => {
  t.mock.method(DynamoDBDocumentClient.prototype, "send", async () => ({ Item: undefined }));

  const invalidJson = await handler(makeEvent("POST", { body: "{invalid-json" }));
  assert.equal(invalidJson.statusCode, 400);

  const missingFields = await handler(makeEvent("POST", { body: { studentId: "STU-1" } }));
  assert.equal(missingFields.statusCode, 400);

  const invalidRating = await handler(
    makeEvent("POST", {
      body: {
        studentId: "STU-1",
        courseId: "crs-101",
        teacherId: "tch-01",
        rating: 6,
        comment: "Invalid rating test",
      },
    })
  );
  assert.equal(invalidRating.statusCode, 400);

  const nonexistentGet = await handler(makeEvent("GET", { id: "fb-missing" }));
  assert.equal(nonexistentGet.statusCode, 404);

  const nonexistentPatch = await handler(
    makeEvent("PATCH", { id: "fb-missing", body: { rating: 3 } })
  );
  assert.equal(nonexistentPatch.statusCode, 404);

  const nonexistentDel = await handler(makeEvent("DELETE", { id: "fb-missing" }));
  assert.equal(nonexistentDel.statusCode, 404);

  const unsupportedMethod = await handler(makeEvent("PUT"));
  assert.equal(unsupportedMethod.statusCode, 405);
});

test("Feedback API: handles repository / DynamoDB failures gracefully", async (t) => {
  t.mock.method(DynamoDBDocumentClient.prototype, "send", async () => {
    throw new Error("DynamoDB connection failure");
  });

  const res = await handler(makeEvent("GET"));
  assert.equal(res.statusCode, 500);
  assert.equal(JSON.parse(res.body).message, "Internal server error.");
});
