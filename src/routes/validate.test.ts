import assert from "node:assert/strict";
import { test } from "node:test";
import { Hono } from "hono";
import * as v from "valibot";
import { validateBody } from "./validate.ts";

test("validateBody の check は、既定値の入った schema の出力を受け取る", async () => {
  const schema = v.object({ once: v.optional(v.boolean(), false) });
  const received: unknown[] = [];
  const app = new Hono().post(
    "/",
    validateBody(schema, "detail", (body) => {
      received.push(body);
      return undefined;
    }),
    (c) => c.json(c.req.valid("json")),
  );

  const response = await app.request("/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });

  assert.equal(response.status, 200);
  assert.deepEqual(received, [{ once: false }]);
});
