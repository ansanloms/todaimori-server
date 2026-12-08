import assert from "node:assert/strict";
import { test } from "node:test";
import { Hono } from "hono";
import * as v from "valibot";
import type { Env, MiddlewareHandler } from "hono";
import { pageSchema } from "../parameters/Page.ts";
import { validateBody, validatePageWith } from "./validate.ts";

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

// validatePageWith の入力型の key は直書きなので (宣言出力に valibot を出さないため)、pageSchema の key とのずれを型で検出する。
type PageQueryKeys =
  ReturnType<typeof validatePageWith> extends MiddlewareHandler<
    Env,
    string,
    { in: { query?: infer Q }; out: {} }
  >
    ? keyof Q
    : never;
type Mutual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const same = <_ extends true>() => {};

test("validatePageWith の入力型の key は、pageSchema の key と一致する", () => {
  same<Mutual<PageQueryKeys, keyof typeof pageSchema.entries>>();
});
