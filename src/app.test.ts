import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { hc } from "hono/client";
import type { InferResponseType } from "hono/client";
import { HTTPException } from "hono/http-exception";
import { createApp } from "./app.ts";
import type { AppType } from "./app.ts";
import type { Conversations } from "./conversations/conversations.ts";
import { createEventStreams } from "./routes/events.ts";
import { createEventHub } from "./events/events.ts";
import type { Scheduler } from "./schemas/Scheduler.ts";
import type { Collection } from "./store/collection.ts";
import { assertProblem, setup } from "./testing/app.ts";

const unusedConversations: Conversations = {
  put: async () => {
    throw new Error("使わない。");
  },
  input: async () => {
    throw new Error("使わない。");
  },
  close: async () => {
    throw new Error("使わない。");
  },
  stopAll: async () => {
    throw new Error("使わない。");
  },
  stop: async () => {
    throw new Error("使わない。");
  },
  delete: async () => {
    throw new Error("使わない。");
  },
  running: async () => [],
  approvals: async () => {
    throw new Error("使わない。");
  },
  questions: async () => {
    throw new Error("使わない。");
  },
  answerApproval: async () => {
    throw new Error("使わない。");
  },
  answerQuestion: async () => {
    throw new Error("使わない。");
  },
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
    streams: createEventStreams(),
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
    streams: createEventStreams(),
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

// AppType から引いた応答の型が空 (any・unknown・never) に戻ると、
// 誤った型への代入に付けた @ts-expect-error が未使用になり、型検査が落ちる。
const client = hc<AppType>("http://localhost");

test("AppType から schedulers の応答の型が引ける", () => {
  type Schedulers = InferResponseType<typeof client.schedulers.$get, 200>;
  const probe: Schedulers = { count: 0, limit: 0, offset: 0, items: [] };
  const count: number = probe.count;
  // @ts-expect-error count は number。
  const wrong: string = probe.count;
  void [count, wrong];
});

test("AppType から conversations の応答の型が引ける", () => {
  type Conversation = InferResponseType<
    (typeof client.conversations)[":id"]["$put"],
    200
  >;
  const probe: Conversation = {
    id: "a",
    config: { model: "m", effort: "e" },
  };
  const id: string = probe.id;
  // @ts-expect-error id は string。
  const wrong: number = probe.id;
  void [id, wrong];
});

test("AppType から approvals の応答の型が引ける", () => {
  type Approvals = InferResponseType<typeof client.approvals.$get, 200>;
  const probe: Approvals = { count: 0, limit: 0, offset: 0, items: [] };
  const count: number = probe.count;
  // @ts-expect-error count は number。
  const wrong: string = probe.count;
  void [count, wrong];
});

test("AppType から questions の応答の型が引ける", () => {
  type Questions = InferResponseType<typeof client.questions.$get, 200>;
  const probe: Questions = { count: 0, limit: 0, offset: 0, items: [] };
  const count: number = probe.count;
  // @ts-expect-error count は number。
  const wrong: string = probe.count;
  void [count, wrong];
});
