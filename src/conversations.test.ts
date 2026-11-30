import assert from "node:assert/strict";
import { mock, test } from "node:test";
import {
  createConversations,
  conversationRecordSchema,
} from "./conversations.ts";
import type { Engine, EngineEvent } from "./engine.ts";
import { createEventHub } from "./events.ts";
import type { ConversationConfig } from "./schemas/ConversationConfig.ts";
import type { ServerEvent } from "./schemas/ServerEvent.ts";
import { createCollection } from "./store/collection.ts";
import { openDatabase } from "./store/database.ts";

const config: ConversationConfig = { model: "haiku", effort: "low" };

type Call = { text: string; config: ConversationConfig; sessionId?: string };

function setup(
  script: (call: Call) => AsyncIterable<EngineEvent> = async function* (call) {
    yield { type: "text", text: `echo: ${call.text}` };
  },
) {
  const store = createCollection(
    openDatabase(":memory:"),
    "conversations",
    conversationRecordSchema,
  );
  const hub = createEventHub();
  const events: ServerEvent[] = [];
  hub.subscribe((event) => events.push(event));
  const calls: Call[] = [];
  const engine: Engine = {
    run(input) {
      calls.push(input);
      return script(input);
    },
  };
  const conversations = createConversations({ store, events: hub, engine });
  return { conversations, store, events, calls };
}

// 条件が満ちるまで、イベントループを回して待つ。
async function until(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 1000 && !condition(); i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.ok(condition(), "条件が満ちなかった。");
}

const types = (events: ServerEvent[]) => events.map((event) => event.type);
const idles = (events: ServerEvent[]) =>
  events.filter((event) => event.type === "conversation.idle").length;

test("put は新規で created を返し、イベントを流さない", async () => {
  const { conversations, store, events } = setup();

  const result = await conversations.put("chat:1", config);

  assert.deepEqual(result, {
    conversation: { id: "chat:1", config },
    created: true,
  });
  assert.deepEqual(await store.get("chat:1"), { config });
  assert.deepEqual(events, []);
});

test("put は同じ内容なら何も変えず、イベントを流さない", async () => {
  const { conversations, events } = setup();
  await conversations.put("chat:1", { ...config, systemPrompt: "丁寧に。" });

  const result = await conversations.put("chat:1", {
    ...config,
    systemPrompt: "丁寧に。",
  });

  assert.equal(result.created, false);
  assert.deepEqual(events, []);
});

test("put は内容が違えば config を丸ごと置き換え、sessionId を残して conversation.updated を流す", async () => {
  const { conversations, store, events } = setup();
  await conversations.put("chat:1", { ...config, systemPrompt: "丁寧に。" });
  await store.put("chat:1", {
    config: { ...config, systemPrompt: "丁寧に。" },
    sessionId: "session-1",
  });

  const next = { model: "haiku", effort: "high" };
  const result = await conversations.put("chat:1", next);

  assert.deepEqual(result, {
    conversation: { id: "chat:1", config: next },
    created: false,
  });
  assert.deepEqual(await store.get("chat:1"), {
    config: next,
    sessionId: "session-1",
  });
  assert.deepEqual(events, [
    {
      type: "conversation.updated",
      conversation: { id: "chat:1", config: next },
    },
  ]);
});

test("input は会話が無ければ false を返し、実行しない", async () => {
  const { conversations, events, calls } = setup();

  assert.equal(await conversations.input("chat:1", "こんにちは"), false);

  assert.deepEqual(events, []);
  assert.deepEqual(calls, []);
});

test("input は running、message.created、idle の順にイベントを流す", async () => {
  const { conversations, events } = setup();
  await conversations.put("chat:1", config);
  const conversation = { id: "chat:1", config };

  assert.equal(await conversations.input("chat:1", "こんにちは"), true);
  await until(() => idles(events) === 1);

  assert.deepEqual(types(events), [
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  const created = events[1];
  assert.equal(created.type, "message.created");
  assert.deepEqual(created.conversation, conversation);
  assert.equal(created.message.text, "echo: こんにちは");
  assert.ok(created.message.id.length > 0);
});

test("text は 1 件ごとに message.created になり、id が異なる", async () => {
  const { conversations, events } = setup(async function* () {
    yield { type: "text", text: "1 つ目" };
    yield { type: "text", text: "2 つ目" };
  });
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "こんにちは");
  await until(() => idles(events) === 1);

  const created = events.filter((event) => event.type === "message.created");
  assert.deepEqual(
    created.map((event) => event.message.text),
    ["1 つ目", "2 つ目"],
  );
  assert.notEqual(created[0].message.id, created[1].message.id);
});

test("複数の入力は 1 件ずつ直列に実行し、idle の後に次の running が流れる", async () => {
  const { conversations, events, calls } = setup();
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "1");
  await conversations.input("chat:1", "2");
  await conversations.input("chat:1", "3");
  await until(() => idles(events) === 3);

  assert.deepEqual(
    calls.map((call) => call.text),
    ["1", "2", "3"],
  );
  assert.deepEqual(
    types(events),
    Array(3)
      .fill(["conversation.running", "message.created", "conversation.idle"])
      .flat(),
  );
});

test("失敗すると failure、idle の順に流し、原因を出さず、待ち行列を続ける", async () => {
  const thrown = new Error("secret");
  const { conversations, events, calls } = setup(async function* (call) {
    if (call.text === "1") {
      throw thrown;
    }
    yield { type: "text", text: "ok" };
  });
  await conversations.put("chat:1", config);

  const logged = mock.method(console, "error", () => {});
  try {
    await conversations.input("chat:1", "1");
    await conversations.input("chat:1", "2");
    await until(() => idles(events) === 2);
    assert.equal(logged.mock.callCount(), 1);
    assert.equal(logged.mock.calls[0].arguments[0], thrown);
  } finally {
    logged.mock.restore();
  }

  assert.deepEqual(types(events), [
    "conversation.running",
    "failure",
    "conversation.idle",
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  assert.deepEqual(events[1], {
    type: "failure",
    conversation: { id: "chat:1", config },
    failure: {
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
    },
  });
  assert.equal(calls.length, 2);
});

test("session を保存し、次の実行へ渡す", async () => {
  const { conversations, store, events, calls } = setup(async function* () {
    yield { type: "session", sessionId: "session-1" };
    yield { type: "text", text: "ok" };
  });
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "1");
  await until(() => idles(events) === 1);
  await conversations.input("chat:1", "2");
  await until(() => idles(events) === 2);

  assert.equal(calls[0].sessionId, undefined);
  assert.equal(calls[1].sessionId, "session-1");
  assert.deepEqual(await store.get("chat:1"), {
    config,
    sessionId: "session-1",
  });
});

test("実行中の put は、その実行を元の設定のまま続け、次の実行から新しい設定を使う", async () => {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const { conversations, events, calls } = setup(async function* (call) {
    if (call.text === "1") {
      await gate;
    }
    yield { type: "text", text: "ok" };
  });
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await conversations.input("chat:1", "2");
  await until(() => events.length === 1);

  const next = { model: "sonnet", effort: "high" };
  await conversations.put("chat:1", next);
  open();
  await until(() => idles(events) === 2);

  assert.deepEqual(calls[0].config, config);
  assert.deepEqual(calls[1].config, next);
  // 流れた時点の現行の設定が載る。
  assert.deepEqual(types(events).slice(0, 3), [
    "conversation.running",
    "conversation.updated",
    "message.created",
  ]);
  assert.deepEqual(
    events[2].type === "message.created" && events[2].conversation.config,
    next,
  );
});

test("running は実行中の会話だけを返す", async () => {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const { conversations, events } = setup(async function* () {
    await gate;
    yield { type: "text", text: "ok" };
  });
  await conversations.put("chat:1", config);
  await conversations.put("chat:2", config);

  assert.deepEqual(await conversations.running(), []);
  await conversations.input("chat:1", "1");
  assert.deepEqual(await conversations.running(), [{ id: "chat:1", config }]);

  open();
  await until(() => idles(events) === 1);
  assert.deepEqual(await conversations.running(), []);
});

test("会話ごとに並んで動く", async () => {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const { conversations, events } = setup(async function* (call) {
    if (call.text === "slow") {
      await gate;
    }
    yield { type: "text", text: "ok" };
  });
  await conversations.put("chat:1", config);
  await conversations.put("chat:2", config);

  await conversations.input("chat:1", "slow");
  await conversations.input("chat:2", "fast");
  await until(() => idles(events) === 1);

  const [idle] = events.filter((event) => event.type === "conversation.idle");
  assert.equal(idle.conversation.id, "chat:2");
  open();
  await until(() => idles(events) === 2);
});
