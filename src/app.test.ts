import assert from "node:assert/strict";
import { test } from "node:test";
import { hc } from "hono/client";
import type { InferRequestType, InferResponseType } from "hono/client";
import { HTTPException } from "hono/http-exception";
import { createApp } from "./app.ts";
import type { AppType } from "./appType.ts";
import type { Conversations } from "./conversations/conversations.ts";
import { createEventStreams } from "./events/streams.ts";
import { createEventHub } from "./events/events.ts";
import { recordingLogger } from "./testing/logger.ts";
import type { Scheduler } from "./schemas/Scheduler.ts";
import type { Collection } from "./store/collection.ts";
import { assertProblem, setup } from "./testing/app.ts";

const unusedConversations: Conversations = {
  put: async () => {
    throw new Error("使わない。");
  },
  get: async () => {
    throw new Error("使わない。");
  },
  input: async () => {
    throw new Error("使わない。");
  },
  post: async () => {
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
  const logger = recordingLogger();
  const app = createApp({
    schedulers,
    events: createEventHub({ logger }),
    scheduling: { set: () => {}, remove: () => {} },
    conversations: unusedConversations,
    streams: createEventStreams({ logger }),
    logger,
  });

  const res = await app.request("/schedulers");

  assert.equal(logger.errors().length, 1);
  assert.equal(logger.errors()[0]?.msg, "要求の処理で想定しない例外が起きた。");
  assert.equal(logger.errors()[0]?.context.err, thrown);
  assert.equal(logger.errors()[0]?.context["http.request.method"], "GET");
  assert.equal(logger.errors()[0]?.context["url.path"], "/schedulers");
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
  const logger = recordingLogger();
  const app = createApp({
    schedulers,
    events: createEventHub({ logger }),
    scheduling: { set: () => {}, remove: () => {} },
    conversations: unusedConversations,
    streams: createEventStreams({ logger }),
    logger,
  });

  const res = await app.request("/schedulers");

  assert.equal(logger.errors().length, 1);
  assert.equal(
    logger.errors()[0]?.msg,
    "要求の処理で 5xx の HTTPException が起きた。",
  );
  assert.equal(logger.errors()[0]?.context.err, thrown);
  assert.equal(logger.errors()[0]?.context["http.request.method"], "GET");
  assert.equal(logger.errors()[0]?.context["url.path"], "/schedulers");
  assert.equal(logger.errors()[0]?.context["http.response.status_code"], 503);
  await assertProblem(res, 503, "Service Unavailable");
});

test("GET /schedulers は store が 500 の HTTPException を投げると原因を記録して返す", async () => {
  const thrown = new HTTPException(500);
  const schedulers: Collection<Scheduler> = {
    get: async () => undefined,
    list: async () => {
      throw thrown;
    },
    put: async () => ({ created: true }),
    delete: async () => false,
  };
  const logger = recordingLogger();
  const app = createApp({
    schedulers,
    events: createEventHub({ logger }),
    scheduling: { set: () => {}, remove: () => {} },
    conversations: unusedConversations,
    streams: createEventStreams({ logger }),
    logger,
  });

  const res = await app.request("/schedulers");

  assert.equal(logger.errors().length, 1);
  assert.equal(logger.errors()[0]?.context["http.response.status_code"], 500);
  await assertProblem(res, 500, "Internal Server Error");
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

test("AppType から approvals の回答の要求の型が引ける", () => {
  type Request = InferRequestType<
    (typeof client.approvals)[":id"]["answer"]["$post"]
  >;
  const probe: Request["json"] = { answer: "deny", comment: "c" };
  const answer: "allow" | "allowAlways" | "deny" = probe.answer;
  // @ts-expect-error 定義に無い answer は渡せない。
  const wrong: Request["json"] = { answer: "unknown" };
  void [answer, wrong];
});

test("AppType から要求の json と query は unknown にならず、body を省くと型エラーになる", () => {
  type Request = InferRequestType<
    (typeof client.approvals)[":id"]["answer"]["$post"]
  >;
  // json が unknown なら true になる。
  const notUnknown: unknown extends Request["json"] ? false : true = true;
  void notUnknown;
  // 型だけを見るので、呼び出しは実行しない。
  const call = () =>
    // @ts-expect-error json が必須で、省くと渡せない。
    client.approvals[":id"].answer.$post({ param: { id: "a" } });
  void call;
});

test("AppType から一覧の query に limit と offset が出る", () => {
  type Request = InferRequestType<typeof client.approvals.$get>;
  const probe: Request = { query: { limit: "1", offset: "0" } };
  const limit: string | string[] | undefined = probe.query?.limit;
  // @ts-expect-error 定義に無い query は渡せない。
  const wrong: Request = { query: { unknown: "1" } };
  void [limit, wrong];
});

test("AppType から 204 と 4xx の応答の型が引ける", () => {
  type Answer = (typeof client.approvals)[":id"]["answer"]["$post"];
  type NoContent = InferResponseType<Answer, 204>;
  type BadRequest = InferResponseType<Answer, 400>;
  const noContent: NoContent = null;
  const badRequest: BadRequest = {
    type: "about:blank",
    title: "Bad Request",
    status: 400,
  };
  // @ts-expect-error 204 の応答に body は無い。
  const wrongNoContent: NoContent = { status: 204 };
  // @ts-expect-error status は number。
  const wrongStatus: BadRequest = { ...badRequest, status: "400" };
  void [noContent, wrongNoContent, wrongStatus];
});

test("AppType の一覧は引数なしで呼べ、json を取る operation は json が必須のまま", () => {
  // 型だけを見るので、呼び出しは実行しない。
  const call = () => [
    client.schedulers.$get(),
    client.approvals.$get(),
    client.questions.$get(),
    client.schedulers.$get({ query: { limit: "10" } }),
  ];
  void call;
  type Put = InferRequestType<(typeof client.schedulers)[":id"]["$put"]>;
  const notUnknown: unknown extends Put["json"] ? false : true = true;
  const callPut = () =>
    // @ts-expect-error json が必須で、省くと渡せない。
    client.schedulers[":id"].$put({ param: { id: "a" } });
  void [notUnknown, callPut];
});

test("要求ごとに 1 行、http.request.method・url.path・http.response.status_code・todaimori.request.duration_ms を info で出す", async () => {
  const { app, logger } = setup();

  const res = await app.request("/schedulers");

  assert.equal(res.status, 200);
  assert.equal(logger.lines.length, 1);
  const line = logger.lines[0];
  assert.equal(line?.level, "info");
  assert.equal(line?.msg, "要求を処理した。");
  assert.equal(line?.context["http.request.method"], "GET");
  assert.equal(line?.context["url.path"], "/schedulers");
  assert.equal(line?.context["http.response.status_code"], 200);
  assert.equal(typeof line?.context["todaimori.request.duration_ms"], "number");
  assert.deepEqual(Object.keys(line?.context ?? {}).sort(), [
    "http.request.method",
    "http.response.status_code",
    "todaimori.request.duration_ms",
    "url.path",
  ]);
});

test("要求の行の path に query を含めない", async () => {
  const { app, logger } = setup();

  await app.request("/schedulers?limit=1");

  assert.equal(logger.lines.length, 1);
  assert.equal(logger.lines[0]?.context["url.path"], "/schedulers");
});

test("定義に無い path (404) でも要求の行を出す", async () => {
  const { app, logger } = setup();

  const res = await app.request("/nope");

  assert.equal(res.status, 404);
  assert.equal(logger.lines.length, 1);
  assert.equal(logger.lines[0]?.level, "info");
  assert.equal(logger.lines[0]?.context["url.path"], "/nope");
  assert.equal(logger.lines[0]?.context["http.response.status_code"], 404);
});

test("不正な body (400) でも要求の行を出す", async () => {
  const { app, logger } = setup();

  const res = await app.request("/schedulers/a", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });

  assert.equal(res.status, 400);
  assert.equal(logger.errors().length, 0);
  // 断った理由の debug の行は別に出る。要求の行は info の 1 行だけ。
  const infos = logger.linesOf("info");
  assert.equal(infos.length, 1);
  assert.equal(infos[0]?.context["http.request.method"], "PUT");
  assert.equal(infos[0]?.context["url.path"], "/schedulers/a");
  assert.equal(infos[0]?.context["http.response.status_code"], 400);
});

test("例外で 500 になった要求は、失敗の行に加えて要求の行も出す", async () => {
  const schedulers: Collection<Scheduler> = {
    get: async () => undefined,
    list: async () => {
      throw new Error("壊れた。");
    },
    put: async () => ({ created: true }),
    delete: async () => false,
  };
  const logger = recordingLogger();
  const app = createApp({
    schedulers,
    events: createEventHub({ logger }),
    scheduling: { set: () => {}, remove: () => {} },
    conversations: unusedConversations,
    streams: createEventStreams({ logger }),
    logger,
  });

  const res = await app.request("/schedulers");

  assert.equal(res.status, 500);
  assert.equal(logger.errors().length, 1);
  const infos = logger.lines.filter((line) => line.level === "info");
  assert.equal(infos.length, 1);
  assert.equal(infos[0]?.msg, "要求を処理した。");
  assert.equal(infos[0]?.context["url.path"], "/schedulers");
  assert.equal(infos[0]?.context["http.response.status_code"], 500);
});
