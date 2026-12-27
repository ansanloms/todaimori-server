import { test, expect } from "bun:test";
import { Hono } from "hono";
import * as v from "valibot";
import type { Env, MiddlewareHandler } from "hono";
import { pageSchema } from "../parameters/Page.ts";
import { recordingLogger } from "../testing/logger.ts";
import { requireJson, validateBody, validatePageWith } from "./validate.ts";

test("validateBody を通った handler は、既定値の入った schema の出力を受け取る", async () => {
  const schema = v.object({ once: v.optional(v.boolean(), false) });
  const app = new Hono().post("/", validateBody(schema, "detail"), (c) =>
    c.json(c.req.valid("json")),
  );

  const response = await app.request("/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });

  expect(response.status).toBe(200);
  expect(await response.json()).toStrictEqual({ once: false });
});

test("requireJson は、Content-Type が JSON でなければ 400 を返して debug で残す", async () => {
  const logger = recordingLogger();
  const app = new Hono().post("/", requireJson(logger), (c) =>
    c.body(null, 204),
  );

  const response = await app.request("/", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: "{}",
  });

  expect(response.status).toBe(400);
  expect(logger.lines).toStrictEqual([
    {
      level: "debug",
      msg: "Content-Type が application/json でないので断った。",
      context: { "url.path": "/" },
    },
  ]);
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
