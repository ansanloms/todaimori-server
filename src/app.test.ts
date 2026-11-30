import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { HTTPException } from "hono/http-exception";
import { createApp } from "./app.ts";
import {
  createConversations,
  conversationRecordSchema,
} from "./conversations.ts";
import type { Conversations } from "./conversations.ts";
import type { Engine } from "./engine.ts";
import { createEventHub } from "./events.ts";
import type { EventHub } from "./events.ts";
import type { Scheduler } from "./generated/types/index.ts";
import { schedulerSchema } from "./generated/valibot/index.ts";
import { createCollection } from "./store/collection.ts";
import type { Scheduling } from "./scheduling.ts";
import type { Collection } from "./store/collection.ts";
import { openDatabase } from "./store/database.ts";

const scheduler: Scheduler = {
  id: "discord:morning-brief",
  input: "今日の予定を教えてほしい。",
  schedule: "0 8 * * *",
  once: false,
};

function setup() {
  const db = openDatabase(":memory:");
  const schedulers = createCollection(db, "schedulers", schedulerSchema);
  const hub = createEventHub();
  // 今生きている購読の数を読めるように、hub を包む。
  let subscriptions = 0;
  const events: EventHub = {
    ...hub,
    subscribe: (listener) => {
      const unsubscribe = hub.subscribe(listener);
      subscriptions += 1;
      return () => {
        subscriptions -= 1;
        unsubscribe();
      };
    },
  };
  // set と remove の呼び出しを記録する。
  const calls: string[] = [];
  const scheduling: Scheduling = {
    set: (item) => calls.push(`set:${item.id}`),
    remove: (id) => calls.push(`remove:${id}`),
  };
  // 実行は、入力の本文をそのまま 1 件の文として返す。gate があれば、開くまで実行を止める。
  const gate: { wait?: Promise<void> } = {};
  const engine: Engine = {
    async *run({ text }) {
      await gate.wait;
      yield { type: "text", text: `echo: ${text}` };
    },
  };
  const conversationStore = createCollection(
    db,
    "conversations",
    conversationRecordSchema,
  );
  const conversations = createConversations({
    store: conversationStore,
    events,
    engine,
  });
  return {
    app: createApp({ schedulers, events, scheduling, conversations }),
    schedulers,
    gate,
    events,
    calls,
    subscriptions: () => subscriptions,
  };
}

const unusedConversations: Conversations = {
  put: async () => {
    throw new Error("使わない。");
  },
  input: async () => {
    throw new Error("使わない。");
  },
  running: async () => [],
};

function put(app: ReturnType<typeof createApp>, id: string, body: unknown) {
  return app.request(`/schedulers/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function assertProblem(
  res: Response,
  status: number,
  title: string,
  detail?: string,
) {
  assert.equal(res.status, status);
  assert.match(
    res.headers.get("content-type") ?? "",
    /^application\/problem\+json/,
  );
  assert.deepEqual(await res.json(), {
    type: "about:blank",
    title,
    status,
    ...(detail === undefined ? {} : { detail }),
  });
}

const INVALID_ID =
  "id は英数字で始まり、英数字と . _ : - だけを含む 128 文字以内の文字列で指定する。";
const INVALID_SCHEDULE =
  "schedule は cron の書式 (分・時・日・月・曜日の 5 欄) で指定する。";
const INVALID_BODY = "body が定義に合わない。";
const NOT_FOUND = "指定した定期実行が存在しない。";

test("GET /schedulers は store の中身を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const res = await app.request("/schedulers");

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), [scheduler]);
});

test("GET は保存されている schedule をそのまま返す", async () => {
  const { app, schedulers } = setup();
  const legacy = [
    { id: "a", input: "a", schedule: "0 8 * * MON", once: false },
    { id: "b", input: "b", schedule: " 0 8 * * * ", once: false },
    { id: "c", input: "c", schedule: "0\t8 * * *\t*", once: true },
    { id: "d", input: "d", schedule: "*/60 * * * *", once: false },
    { id: "e", input: "e", schedule: "0 0 31 2 *", once: false },
  ];
  for (const item of legacy) {
    await schedulers.put(item.id, item);
  }

  const list = await app.request("/schedulers");
  assert.equal(list.status, 200);
  assert.deepEqual(await list.json(), legacy);

  for (const item of legacy) {
    const one = await app.request(`/schedulers/${item.id}`);
    assert.equal(one.status, 200);
    assert.deepEqual(await one.json(), item);
  }
});

test("GET /schedulers/{id} は在れば 200、無ければ 404 を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const found = await app.request(`/schedulers/${scheduler.id}`);
  assert.equal(found.status, 200);
  assert.deepEqual(await found.json(), scheduler);

  await assertProblem(
    await app.request("/schedulers/missing"),
    404,
    "Not Found",
    NOT_FOUND,
  );
});

test("GET /schedulers/{id} は不正な ID に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await app.request("/schedulers/-bad"),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

test("PUT /schedulers/{id} は作成で 201、置き換えで 200 を返す", async () => {
  const { app, schedulers } = setup();
  const body = { input: scheduler.input, schedule: scheduler.schedule };

  const created = await put(app, scheduler.id, body);
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), scheduler);

  const replaced = await put(app, scheduler.id, { ...body, once: true });
  assert.equal(replaced.status, 200);
  assert.deepEqual(await replaced.json(), { ...scheduler, once: true });
  assert.deepEqual(await schedulers.get(scheduler.id), {
    ...scheduler,
    once: true,
  });
});

test("PUT /schedulers/{id} は不正な ID に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await put(app, "-bad", { input: "a", schedule: "0 8 * * *" }),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

test("PUT /schedulers/{id} は cron として誤った schedule に 400 を返す", async () => {
  const { app } = setup();

  for (const schedule of ["* * * * * *", "abc"]) {
    await assertProblem(
      await put(app, "a", { input: "a", schedule }),
      400,
      "Bad Request",
      INVALID_SCHEDULE,
    );
  }
});

test("PUT /schedulers/{id} は schedule が無い・文字列でない・空文字の body に body の detail を返す", async () => {
  const { app } = setup();

  for (const body of [
    { input: "a" },
    { input: "a", schedule: 1 },
    { input: "a", schedule: "" },
  ]) {
    await assertProblem(
      await put(app, "a", body),
      400,
      "Bad Request",
      INVALID_BODY,
    );
  }
});

test("PUT /schedulers/{id} は決して来ない式を受け付ける", async () => {
  const { app } = setup();

  const res = await put(app, "a", { input: "a", schedule: "0 0 31 2 *" });

  assert.equal(res.status, 201);
});

test("PUT /schedulers/{id} は定義に合わない body に 400 を返す", async () => {
  const { app } = setup();

  // 未知の項目
  await assertProblem(
    await put(app, "a", { input: "a", schedule: "0 8 * * *", extra: 1 }),
    400,
    "Bad Request",
    INVALID_BODY,
  );
});

test("PUT /schedulers/{id} は壊れた JSON に detail 無しの 400 を返す", async () => {
  const { app } = setup();

  const logged = mock.method(console, "error", () => {});
  let res: Response;
  try {
    res = await put(app, "a", "{");
  } finally {
    logged.mock.restore();
  }

  assert.equal(logged.mock.callCount(), 0);
  await assertProblem(res, 400, "Bad Request");
});

test("PUT /schedulers/{id} は Content-Type が application/json でない要求に detail 無しの 400 を返す", async () => {
  const { app } = setup();
  const body = JSON.stringify({
    input: scheduler.input,
    schedule: scheduler.schedule,
    once: scheduler.once,
  });

  for (const contentType of [
    "text/plain",
    "application/merge-patch+json",
    undefined,
  ]) {
    // 文字列の body は Content-Type を補われるので、バイト列で渡す。
    const req = new Request("http://localhost/schedulers/a", {
      method: "PUT",
      headers: contentType === undefined ? {} : { "Content-Type": contentType },
      body: new TextEncoder().encode(body),
    });
    if (contentType === undefined) {
      assert.equal(req.headers.has("content-type"), false);
    }
    const res = await app.request(req);
    await assertProblem(res, 400, "Bad Request");
  }
  assert.equal((await app.request("/schedulers/a")).status, 404);
});

test("PUT /schedulers/{id} はパラメータ付きや大文字の application/json を受ける", async () => {
  const { app } = setup();
  const body = JSON.stringify({
    input: scheduler.input,
    schedule: scheduler.schedule,
    once: scheduler.once,
  });

  for (const [i, contentType] of [
    "application/json; charset=utf-8",
    "Application/JSON",
  ].entries()) {
    const res = await app.request(`/schedulers/a${i}`, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body,
    });
    assert.equal(res.status, 201);
  }
});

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

test("DELETE /schedulers/{id} は消したら 204、無ければ 404 を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const deleted = await app.request(`/schedulers/${scheduler.id}`, {
    method: "DELETE",
  });
  assert.equal(deleted.status, 204);
  assert.equal(await deleted.text(), "");

  await assertProblem(
    await app.request(`/schedulers/${scheduler.id}`, { method: "DELETE" }),
    404,
    "Not Found",
    NOT_FOUND,
  );
});

test("DELETE /schedulers/{id} は不正な ID に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await app.request("/schedulers/-bad", { method: "DELETE" }),
    400,
    "Bad Request",
    INVALID_ID,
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

test("PUT の後に scheduling.set、DELETE の後に scheduling.remove が呼ばれる", async () => {
  const { app, calls } = setup();

  await put(app, scheduler.id, {
    input: scheduler.input,
    schedule: scheduler.schedule,
  });
  assert.deepEqual(calls, [`set:${scheduler.id}`]);

  await app.request(`/schedulers/${scheduler.id}`, { method: "DELETE" });
  assert.deepEqual(calls, [`set:${scheduler.id}`, `remove:${scheduler.id}`]);
});

test("PUT が 400、DELETE が 404 のときは scheduling を呼ばない", async () => {
  const { app, calls } = setup();

  await put(app, scheduler.id, { input: "a", schedule: "abc" });
  await put(app, "-bad", { input: "a", schedule: "0 8 * * *" });
  await app.request(`/schedulers/${scheduler.id}`, { method: "DELETE" });

  assert.deepEqual(calls, []);
});

// SSE の body から、空行 (\n\n) で終わる 1 件分のチャンクまで読む。
async function readEvent(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  decoder = new TextDecoder(),
): Promise<string> {
  let text = "";
  while (!text.endsWith("\n\n")) {
    const { done, value } = await reader.read();
    assert.equal(done, false);
    text += decoder.decode(value, { stream: true });
  }
  return text;
}

async function connect(app: ReturnType<typeof createApp>) {
  const res = await app.request("/events");
  assert.ok(res.body);
  return { res, reader: res.body.getReader() };
}

function trigger(app: ReturnType<typeof createApp>, id: string) {
  return app.request(`/schedulers/${id}/trigger`, { method: "POST" });
}

const TRIGGERED = `data: ${JSON.stringify({
  type: "scheduler.triggered",
  scheduler,
  trigger: "manual",
})}\n\n`;

test("GET /events は 200 と text/event-stream を返す", async () => {
  const { app } = setup();
  const { res, reader } = await connect(app);

  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /^text\/event-stream/);

  await reader.cancel();
});

test("手での発火は繋がっている client に data だけの行で届く", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);
  const { reader } = await connect(app);

  const received = readEvent(reader);
  const res = await trigger(app, scheduler.id);
  assert.equal(res.status, 204);
  const text = await received;

  assert.equal(text, TRIGGERED);
  assert.doesNotMatch(text, /^(event|id|retry):/m);

  await reader.cancel();
});

test("手での発火は繋がっている全 client に届く", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);
  const a = await connect(app);
  const b = await connect(app);

  const receivedA = readEvent(a.reader);
  const receivedB = readEvent(b.reader);
  assert.equal((await trigger(app, scheduler.id)).status, 204);

  assert.equal(await receivedA, TRIGGERED);
  assert.equal(await receivedB, TRIGGERED);

  await a.reader.cancel();
  await b.reader.cancel();
});

test("誰も繋がっていなくても手での発火は 204 を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const res = await trigger(app, scheduler.id);

  assert.equal(res.status, 204);
  assert.equal(await res.text(), "");
});

test("once が true の定義は手での発火の後も残る", async () => {
  const { app, schedulers } = setup();
  const once: Scheduler = { ...scheduler, once: true };
  await schedulers.put(once.id, once);

  assert.equal((await trigger(app, once.id)).status, 204);

  assert.deepEqual(await schedulers.get(once.id), once);
});

test("手での発火は、定義が無ければ 404、ID が不正なら 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await trigger(app, "missing"),
    404,
    "Not Found",
    NOT_FOUND,
  );
  await assertProblem(
    await trigger(app, "_invalid"),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

test("HEAD /events は 200 と text/event-stream を返し、購読も timer も残さない", async (t) => {
  const setIntervalMock = t.mock.method(globalThis, "setInterval");
  const { app, subscriptions } = setup();

  const res = await app.request("/events", { method: "HEAD" });

  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /^text\/event-stream/);
  assert.equal(await res.text(), "");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(subscriptions(), 0);
  assert.equal(setIntervalMock.mock.callCount(), 0);
});

test("15 秒経つと keep-alive のコメント行が届く", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const { app } = setup();
  const { reader } = await connect(app);

  const received = readEvent(reader);
  t.mock.timers.tick(15000);

  assert.equal(await received, ": keep-alive\n\n");

  await reader.cancel();
});

test("切断すると keep-alive の timer を止める", async (t) => {
  const clearIntervalMock = t.mock.method(globalThis, "clearInterval");
  const { app } = setup();
  const { reader } = await connect(app);
  assert.equal(clearIntervalMock.mock.callCount(), 0);

  await reader.cancel();
  // onAbort の処理が回るのを待つ。
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(clearIntervalMock.mock.callCount(), 1);
});

test("切断すると購読が外れ、残った接続には発火が届く", async () => {
  const { app, schedulers, subscriptions } = setup();
  await schedulers.put(scheduler.id, scheduler);
  const a = await connect(app);
  const b = await connect(app);
  assert.equal(subscriptions(), 2);

  await a.reader.cancel();
  // onAbort の処理が回るのを待つ。
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(subscriptions(), 1);

  const receivedB = readEvent(b.reader);
  assert.equal((await trigger(app, scheduler.id)).status, 204);
  assert.equal(await receivedB, TRIGGERED);
  // 切断した側の reader は閉じている。
  assert.deepEqual(await a.reader.read(), { done: true, value: undefined });

  await b.reader.cancel();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(subscriptions(), 0);
});

const config = { model: "haiku", effort: "low" };
const INVALID_CONFIG = "config に受け付けられない値または項目がある。";
const INVALID_INPUT_TEXT =
  "text は 1 文字以上の空白以外の文字を含む文字列で指定する。";
const CONVERSATION_NOT_FOUND = "指定した会話が存在しない。";

function putConversation(
  app: ReturnType<typeof createApp>,
  id: string,
  body: unknown,
) {
  return app.request(`/conversations/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function postInput(
  app: ReturnType<typeof createApp>,
  id: string,
  body: unknown,
) {
  return app.request(`/conversations/${id}/inputs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

// 1 件ずつ JSON に読む。1 回の read に複数件が入っても取りこぼさない。
function jsonEvents(reader: ReadableStreamDefaultReader<Uint8Array>) {
  const decoder = new TextDecoder();
  let rest = "";
  return async () => {
    while (!rest.includes("\n\n")) {
      const { done, value } = await reader.read();
      assert.equal(done, false);
      rest += decoder.decode(value, { stream: true });
    }
    const end = rest.indexOf("\n\n");
    const chunk = rest.slice(0, end);
    rest = rest.slice(end + 2);
    return JSON.parse(chunk.replace(/^data: /, ""));
  };
}

test("PUT /conversations/{id} は作成で 201、置き換えで 200 を返す", async () => {
  const { app } = setup();

  const created = await putConversation(app, "chat:1", { config });
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), { id: "chat:1", config });

  const replaced = await putConversation(app, "chat:1", {
    config: { ...config, effort: "high" },
  });
  assert.equal(replaced.status, 200);
  assert.deepEqual(await replaced.json(), {
    id: "chat:1",
    config: { ...config, effort: "high" },
  });
});

test("PUT /conversations/{id} は不正な ID・config・未知の項目に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await putConversation(app, "-bad", { config }),
    400,
    "Bad Request",
    INVALID_ID,
  );
  for (const body of [
    {},
    { config: { model: "haiku" } },
    { config: { model: "", effort: "low" } },
    { config: { ...config, systemPrompt: "  " } },
    { config, extra: 1 },
  ]) {
    await assertProblem(
      await putConversation(app, "chat:1", body),
      400,
      "Bad Request",
      INVALID_CONFIG,
    );
  }
});

test("PUT /conversations/{id} は SDK が受けない effort に 400 を返し、会話を作らない", async () => {
  const { app } = setup();

  await assertProblem(
    await putConversation(app, "chat:1", {
      config: { ...config, effort: "turbo" },
    }),
    400,
    "Bad Request",
    INVALID_CONFIG,
  );
  const input = await postInput(app, "chat:1", { text: "hi" });
  assert.equal(input.status, 404);
});

test("PUT /conversations/{id} は config の中の未知の項目に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await putConversation(app, "chat:1", {
      config: { ...config, temperature: 1 },
    }),
    400,
    "Bad Request",
    INVALID_CONFIG,
  );
});

test("PUT /conversations/{id} は壊れた JSON と Content-Type 違いに detail 無しの 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await putConversation(app, "chat:1", "{"),
    400,
    "Bad Request",
  );
  const res = await app.request("/conversations/chat:1", {
    method: "PUT",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ config }),
  });
  await assertProblem(res, 400, "Bad Request");
});

test("POST /conversations/{id}/inputs は在る会話に 202 と空の body を返す", async () => {
  const { app } = setup();
  await putConversation(app, "chat:1", { config });

  const res = await postInput(app, "chat:1", { text: "こんにちは" });

  assert.equal(res.status, 202);
  assert.equal(await res.text(), "");
});

test("POST /conversations/{id}/inputs は無い会話に 404 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await postInput(app, "chat:1", { text: "こんにちは" }),
    404,
    "Not Found",
    CONVERSATION_NOT_FOUND,
  );
});

test("POST /conversations/{id}/inputs は検査の順序を守り、会話が無くても形の不正は 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await postInput(app, "-bad", { text: "こんにちは" }),
    400,
    "Bad Request",
    INVALID_ID,
  );
  for (const body of [{}, { text: "" }, { text: " \n" }, { text: 1 }]) {
    await assertProblem(
      await postInput(app, "chat:1", body),
      400,
      "Bad Request",
      INVALID_INPUT_TEXT,
    );
  }
  await assertProblem(await postInput(app, "chat:1", "{"), 400, "Bad Request");
  const res = await app.request("/conversations/chat:1/inputs", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ text: "こんにちは" }),
  });
  await assertProblem(res, 400, "Bad Request");
});

test("入力を送ると running、message.created、idle の順に流れる", async () => {
  const { app } = setup();
  const { reader } = await connect(app);
  const next = jsonEvents(reader);
  await putConversation(app, "chat:1", { config });
  const conversation = { id: "chat:1", config };

  await postInput(app, "chat:1", { text: "こんにちは" });

  assert.deepEqual(await next(), {
    type: "conversation.running",
    conversation,
  });
  const created = await next();
  assert.equal(created.type, "message.created");
  assert.deepEqual(created.conversation, conversation);
  assert.equal(created.message.text, "echo: こんにちは");
  assert.deepEqual(await next(), {
    type: "conversation.idle",
    conversation,
  });
  await reader.cancel();
});

test("GET /events は接続直後に、実行中の会話の conversation.running を流す", async () => {
  const { app, gate } = setup();
  let open!: () => void;
  gate.wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  await putConversation(app, "chat:1", { config });
  await putConversation(app, "chat:2", { config });
  await postInput(app, "chat:1", { text: "こんにちは" });

  const { reader } = await connect(app);
  const next = jsonEvents(reader);

  assert.deepEqual(await next(), {
    type: "conversation.running",
    conversation: { id: "chat:1", config },
  });
  // 再現の後の出来事は、再現の後に流れる。
  open();
  const created = await next();
  assert.equal(created.type, "message.created");
  assert.equal((await next()).type, "conversation.idle");
  await reader.cancel();
});
