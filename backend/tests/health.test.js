
import test from "node:test";
import assert from "node:assert/strict";
import { handler } from "../src/handlers/health.js";

test("Health API should return 200 and valid response", async () => {
  const response = await handler();

  assert.equal(response.statusCode, 200);

  const body = JSON.parse(response.body);

  assert.equal(body.status, "OK");
  assert.equal(body.message, "canaryOps API running");
  assert.ok(body.timestamp);
});
