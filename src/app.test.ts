import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { HTTPException } from "hono/http-exception";
import { createApp } from "./app.ts";
import type { Conversations } from "./conversations/conversations.ts";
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
