import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { hc } from "hono/client";
import type { InferRequestType, InferResponseType } from "hono/client";
import { HTTPException } from "hono/http-exception";
import { createApp } from "./app.ts";
import type { AppType } from "./app.ts";
import type { Conversations } from "./conversations.ts";
import { createEventHub } from "./events.ts";
import type { Scheduler } from "./schemas/Scheduler.ts";
import type { Collection } from "./store/collection.ts";
import { assertProblem, setup } from "./routes/testing.ts";

const unusedConversations: Conversations = {
  put: async () => {
    throw new Error("使わない。");
  },
  input: async () => {
    throw new Error("使わない。");
  },
  running: async () => [],
};

test("定義に無い path は 404 の Failure を返す", async () => {
  const { app } = setup();

  await assertProblem(await app.request("/unknown"), 404, "Not Found");
  await assertProblem(
    await app.request("/schedulers/a/unknown"),
    404,
    "Not Found",
  );
});

test("path は在るがメソッドが違う要求は 404 の Failure を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await app.request("/schedulers", { method: "DELETE" }),
    404,
    "Not Found",
  );
  await assertProblem(
    await app.request("/schedulers/a", { method: "POST" }),
    404,
    "Not Found",
  );
  await assertProblem(
    await app.request("/events", { method: "POST" }),
    404,
    "Not Found",
  );
  await assertProblem(
    await app.request("/schedulers/a/trigger"),
    404,
    "Not Found",
  );
});

test("未実装の 6 operation は 501 の Failure を返し、入力の検査は走らない", async () => {
  const { app } = setup();
  const json = { "Content-Type": "application/json" };

  for (const [method, path, init] of [
    ["DELETE", "/conversations/c1", {}],
    ["POST", "/conversations/c1/stop", {}],
    ["GET", "/approvals", {}],
    ["POST", "/approvals/a1/answer", { headers: json, body: "{" }],
    ["GET", "/questions", {}],
    ["POST", "/questions/q1/answer", { headers: json, body: "{" }],
    // ID の形が不正でも 400 でなく 501 になる。
    ["DELETE", "/conversations/-x", {}],
  ] as const) {
    await assertProblem(
      await app.request(path, { method, ...init }),
      501,
      "Not Implemented",
    );
  }
});

test("GET /schedulers は store が例外を投げると 500 の Failure を返す", async () => {
  const thrown = new Error("secret");
  const schedulers: Collection<Scheduler> = {
    get: async () => undefined,
    list: async () => {
      throw thrown;
    },
    put: async () => ({ created: true }),
    delete: async () => false,
  };
  const app = createApp({
    schedulers,
    events: createEventHub(),
    scheduling: { set: () => {}, remove: () => {} },
    conversations: unusedConversations,
  });

  const logged = mock.method(console, "error", () => {});
  let res: Response;
  try {
    res = await app.request("/schedulers");
  } finally {
    logged.mock.restore();
  }

  assert.equal(logged.mock.callCount(), 1);
  assert.equal(logged.mock.calls[0].arguments[0], thrown);
  await assertProblem(res, 500, "Internal Server Error");
});

test("GET /schedulers は store が 5xx の HTTPException を投げると原因を記録して返す", async () => {
  const thrown = new HTTPException(503);
  const schedulers: Collection<Scheduler> = {
    get: async () => undefined,
    list: async () => {
      throw thrown;
    },
    put: async () => ({ created: true }),
    delete: async () => false,
  };
  const app = createApp({
    schedulers,
    events: createEventHub(),
    scheduling: { set: () => {}, remove: () => {} },
    conversations: unusedConversations,
  });

  const logged = mock.method(console, "error", () => {});
  let res: Response;
  try {
    res = await app.request("/schedulers");
  } finally {
    logged.mock.restore();
  }

  assert.equal(logged.mock.callCount(), 1);
  assert.equal(logged.mock.calls[0].arguments[0], thrown);
  await assertProblem(res, 503, "Service Unavailable");
});

test("AppType から GET /schedulers/:id の 200 の body の型が引ける", () => {
  // `: Hono` の注釈が戻ると route が型から消え、ここが tsc で落ちる。実行時は何もしない。
  const client = hc<AppType>("http://localhost");
  type Body = InferResponseType<(typeof client.schedulers)[":id"]["$get"], 200>;
  const assign = (body: Body): Scheduler => body;
  assert.equal(typeof assign, "function");
});

test("AppType から PUT /schedulers/:id の json の型が引ける", () => {
  // validateBody が入力の型を捨てると json が unknown になり、ここが tsc で落ちる。実行時は何もしない。
  const client = hc<AppType>("http://localhost");
  type Json = InferRequestType<
    (typeof client.schedulers)[":id"]["$put"]
  >["json"];
  type IsUnknown<T> = unknown extends T ? true : false;
  const notUnknown: IsUnknown<Json> = false;
  assert.equal(notUnknown, false);
});
