import { jest, mock, onTestFinished, spyOn, test, expect } from "bun:test";
import {
  createConversations,
  conversationRecordSchema,
} from "./conversations.ts";
import type {
  ApprovalAnswer,
  Ask,
  Engine,
  EngineEvent,
  QuestionReply,
} from "../engine/engine.ts";
import { createEventHub } from "../events/events.ts";
import { until } from "../testing/app.ts";
import { recordingLogger } from "../testing/logger.ts";
import type { ConversationConfig } from "../schemas/ConversationConfig.ts";
import type { QuestionItem } from "../schemas/QuestionItem.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import { createCollection } from "../store/collection.ts";
import { openDatabase } from "../store/database.ts";

const config: ConversationConfig = { model: "haiku", effort: "low" };

// failure イベントの failure を取り出す。
function failureOf(event: ServerEvent | undefined) {
  expect(event?.type).toBe("failure");
  return (event as Extract<ServerEvent, { type: "failure" }>).failure;
}

type Call = {
  text: string;
  files?: readonly { mediaType: string; data: string }[];
  synthetic?: boolean;
  config: ConversationConfig;
  sessionId?: string;
  signal: AbortSignal;
  ask: Ask;
};

// 中断されるまで待つ。偽の Engine は中断で列を終える。
function aborted(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
    } else {
      signal.addEventListener("abort", () => resolve(), { once: true });
    }
  });
}

// 中断した後は、列を何も出さずに終える。実際の engine は、中断 (close) の後に列が終わる。
async function* stopAfterAbort(
  events: AsyncIterable<EngineEvent>,
  signal: AbortSignal,
): AsyncGenerator<EngineEvent> {
  for await (const event of events) {
    if (signal.aborted) {
      return;
    }
    yield event;
  }
}

// 実行が中断されたら、答えを待たずに拒否を返す問い合わせにする。実際の engine は、中断した実行の問い合わせにこう返す。
function abortable(ask: Ask, signal: AbortSignal): Ask {
  return {
    approval: (request) =>
      Promise.race([
        ask.approval(request),
        aborted(signal).then(
          () => ({ answer: "deny", comment: "中断した。" }) as const,
        ),
      ]),
    question: (request) =>
      Promise.race([
        ask.question(request),
        aborted(signal).then(() => ({ answer: "decline" }) as const),
      ]),
  };
}

function setup(
  script: (call: Call) => AsyncIterable<EngineEvent> = async function* (call) {
    yield { type: "text", messageId: "m1", text: `echo: ${call.text}` };
  },
  answerTimeoutMs = 60_000,
  now?: () => Temporal.Instant,
) {
  const store = createCollection(
    openDatabase(":memory:"),
    "conversations",
    conversationRecordSchema,
  );
  const logger = recordingLogger();
  const hub = createEventHub({ logger });
  const events: ServerEvent[] = [];
  hub.subscribe((event) => events.push(event));
  const calls: Call[] = [];
  const forgotten: string[] = [];
  const forget = { fail: false };
  const engine: Engine = {
    run(input) {
      calls.push(input);
      return script({ ...input, ask: abortable(input.ask, input.signal) });
    },
    async forget(sessionId) {
      forgotten.push(sessionId);
      if (forget.fail) {
        throw new Error("forget の失敗");
      }
    },
  };
  const conversations = createConversations({
    store,
    events: hub,
    engine,
    answerTimeoutMs,
    logger,
    now,
  });
  return { conversations, store, events, calls, forgotten, forget, logger };
}

// 何も流さず、中断されたら終わる実行。
const untilAborted = (call: Call): AsyncIterable<EngineEvent> => ({
  async *[Symbol.asyncIterator]() {
    await aborted(call.signal);
    yield* [] as EngineEvent[];
  },
});

const types = (events: ServerEvent[]) => events.map((event) => event.type);
const idles = (events: ServerEvent[]) =>
  events.filter((event) => event.type === "conversation.idle").length;

test("put は新規で created を返し、イベントを流さない", async () => {
  const { conversations, store, events } = setup();

  const result = await conversations.put("chat:1", config);

  expect(result).toStrictEqual({
    conversation: { id: "chat:1", config },
    created: true,
  });
  expect(await store.get("chat:1")).toStrictEqual({ config });
  expect(events).toStrictEqual([]);
});

test("get は在る会話の id と config を返し、無い会話には undefined を返す", async () => {
  const { conversations } = setup();
  await conversations.put("chat:1", config);

  expect(await conversations.get("chat:1")).toStrictEqual({
    id: "chat:1",
    config,
  });
  expect(await conversations.get("chat:2")).toBe(undefined);
});

test("put は同じ内容なら何も変えず、イベントを流さない", async () => {
  const { conversations, events } = setup();
  await conversations.put("chat:1", { ...config, systemPrompt: "丁寧に。" });

  const result = await conversations.put("chat:1", {
    ...config,
    systemPrompt: "丁寧に。",
  });

  expect(result.created).toBe(false);
  expect(events).toStrictEqual([]);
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

  expect(result).toStrictEqual({
    conversation: { id: "chat:1", config: next },
    created: false,
  });
  expect(await store.get("chat:1")).toStrictEqual({
    config: next,
    sessionId: "session-1",
  });
  expect(events).toStrictEqual([
    {
      type: "conversation.updated",
      conversation: { id: "chat:1", config: next },
    },
  ]);
});

test("put は permissionMode だけが違えば置き換え、conversation.updated を流す", async () => {
  const { conversations, store, events } = setup();
  await conversations.put("chat:1", config);

  const next: ConversationConfig = { ...config, permissionMode: "plan" };
  const result = await conversations.put("chat:1", next);

  expect(result).toStrictEqual({
    conversation: { id: "chat:1", config: next },
    created: false,
  });
  expect(await store.get("chat:1")).toStrictEqual({ config: next });
  expect(events).toStrictEqual([
    {
      type: "conversation.updated",
      conversation: { id: "chat:1", config: next },
    },
  ]);
});

test("put は同じ permissionMode なら何も変えず、イベントを流さない", async () => {
  const { conversations, store, events } = setup();
  const withMode: ConversationConfig = { ...config, permissionMode: "plan" };
  await conversations.put("chat:1", withMode);

  const result = await conversations.put("chat:1", { ...withMode });

  expect(result.created).toBe(false);
  expect(await store.get("chat:1")).toStrictEqual({ config: withMode });
  expect(events).toStrictEqual([]);
});

test("permissionMode が無いまま保存された会話を読め、実行の config にも permissionMode が無い", async () => {
  const { conversations, store, events, calls } = setup();
  await store.put("chat:1", { config });

  await conversations.input("chat:1", "1");
  await until(() => idles(events) === 1);

  expect(calls[0].config).toStrictEqual(config);
  expect("permissionMode" in calls[0].config).toBe(false);
});

test("input は会話が無ければ notFound を返し、実行しない", async () => {
  const { conversations, events, calls } = setup();

  expect(await conversations.input("chat:1", "こんにちは")).toBe("notFound");

  expect(events).toStrictEqual([]);
  expect(calls).toStrictEqual([]);
});

test("input は running、message.created、idle の順にイベントを流す", async () => {
  const { conversations, events } = setup();
  await conversations.put("chat:1", config);
  const conversation = { id: "chat:1", config };

  expect(await conversations.input("chat:1", "こんにちは")).toBe("accepted");
  await until(() => idles(events) === 1);

  expect(types(events)).toStrictEqual([
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  const created = events[1] as Extract<
    ServerEvent,
    { type: "message.created" }
  >;
  expect(created.type).toBe("message.created");
  expect(created.conversation).toStrictEqual(conversation);
  expect(created.message.text).toBe("echo: こんにちは");
  expect(created.message.id.length).toBeGreaterThan(0);
});

test("input の files は engine に渡り、待たせた入力でも入力ごとに保たれる", async () => {
  const { conversations, events, calls } = setup();
  await conversations.put("chat:1", config);
  const png = [{ mediaType: "image/png", data: "AAAA" }];
  const pdf = [{ mediaType: "application/pdf", data: "BBBB" }];

  await conversations.input("chat:1", "1", png);
  await conversations.input("chat:1", "2");
  await conversations.input("chat:1", "3", pdf);
  await until(() => idles(events) === 3);

  expect(calls.map((call) => [call.text, call.files])).toStrictEqual([
    ["1", png],
    ["2", []],
    ["3", pdf],
  ]);
});

test("input の synthetic は engine に渡り、待たせた入力でも入力ごとに保たれる", async () => {
  const { conversations, events, calls } = setup();
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "1", [], undefined, true);
  await conversations.input("chat:1", "2");
  await conversations.input("chat:1", "3", [], undefined, true);
  await until(() => idles(events) === 3);

  expect(calls.map((call) => [call.text, call.synthetic])).toStrictEqual([
    ["1", true],
    ["2", undefined],
    ["3", true],
  ]);
});

test("text は 1 件ごとに message.created になり、id が異なる", async () => {
  const { conversations, events } = setup(async function* () {
    yield { type: "text", messageId: "m1", text: "1 つ目" };
    yield { type: "text", messageId: "m2", text: "2 つ目" };
  });
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "こんにちは");
  await until(() => idles(events) === 1);

  const created = events.filter((event) => event.type === "message.created");
  expect(created.map((event) => event.message.text)).toStrictEqual([
    "1 つ目",
    "2 つ目",
  ]);
  expect(created[0].message.id).not.toBe(created[1].message.id);
});

test("delta は message.delta として流れ、続く message.created と message.id が同じになる", async () => {
  const { conversations, events, logger } = setup(async function* () {
    yield { type: "delta", messageId: "m1", text: "こん" };
    yield { type: "delta", messageId: "m1", text: "にちは" };
    yield { type: "text", messageId: "m1", text: "こんにちは" };
  });
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "やあ", [], "corr-1");
  await until(() => idles(events) === 1);

  expect(types(events)).toStrictEqual([
    "conversation.running",
    "message.delta",
    "message.delta",
    "message.created",
    "conversation.idle",
  ]);
  const [, first, second, created] = events as [
    ServerEvent,
    Extract<ServerEvent, { type: "message.delta" }>,
    Extract<ServerEvent, { type: "message.delta" }>,
    Extract<ServerEvent, { type: "message.created" }>,
  ];
  expect(first.type).toBe("message.delta");
  expect(second.type).toBe("message.delta");
  expect(created.type).toBe("message.created");
  expect(first.message).toStrictEqual({ id: "m1" });
  expect(first.text).toBe("こん");
  expect(second.text).toBe("にちは");
  expect(first.correlationId).toBe("corr-1");
  expect(created.message.id).toBe("m1");
  // 断片はログに出さない。応答を流した行は message.created の 1 件だけである。
  expect(
    logger.lines.filter((line) => line.msg === "応答を流した。").length,
  ).toBe(1);
});

test("複数の入力は 1 件ずつ直列に実行し、idle の後に次の running が流れる", async () => {
  const { conversations, events, calls } = setup();
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "1");
  await conversations.input("chat:1", "2");
  await conversations.input("chat:1", "3");
  await until(() => idles(events) === 3);

  expect(calls.map((call) => call.text)).toStrictEqual(["1", "2", "3"]);
  expect(types(events)).toStrictEqual(
    Array(3)
      .fill(["conversation.running", "message.created", "conversation.idle"])
      .flat(),
  );
});

test("失敗すると failure、idle の順に流し、原因の文と ID を載せ、待ち行列を続ける", async () => {
  const thrown = new Error("boom");
  const { conversations, events, calls, logger } = setup(
    async function* (call) {
      if (call.text === "1") {
        throw thrown;
      }
      yield { type: "text", messageId: "m1", text: "ok" };
    },
  );
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "1");
  await conversations.input("chat:1", "2");
  await until(() => idles(events) === 2);
  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0].msg).toBe("会話の実行に失敗した。");
  expect(logger.errors()[0].context["todaimori.conversation.id"]).toBe(
    "chat:1",
  );
  expect(logger.errors()[0].context.err).toBe(thrown);

  expect(types(events)).toStrictEqual([
    "conversation.running",
    "failure",
    "conversation.idle",
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  const failure = failureOf(events[1]);
  expect(events[1]).toStrictEqual({
    type: "failure",
    conversation: { id: "chat:1", config },
    failure: {
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
      detail: "boom",
    },
  });
  expect("instance" in failure).toBe(false);
  expect(calls.length).toBe(2);
});

// 失敗させて、流れた failure を返す。
async function failWith(thrown: unknown) {
  const { conversations, events } = setup(async function* () {
    yield* [] as EngineEvent[];
    throw thrown;
  });
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await until(() => idles(events) === 1);
  return failureOf(events[1]);
}

test("failure の detail は 1000 文字を超えると切り、末尾に … を付ける", async () => {
  const failure = await failWith(new Error("a".repeat(1500)));
  expect(failure.detail).toBe(`${"a".repeat(999)}…`);
  expect(failure.detail?.length).toBe(1000);
});

test("failure の detail は 1000 文字ちょうどなら切らない", async () => {
  const failure = await failWith(new Error("a".repeat(1000)));
  expect(failure.detail).toBe("a".repeat(1000));
});

test("failure の detail は、サロゲートペアの途中で切らない", async () => {
  // 998 文字の後に絵文字 (2 code unit) が 999 番目と 1000 番目に掛かる。
  const failure = await failWith(
    new Error(`${"a".repeat(998)}😀${"b".repeat(10)}`),
  );
  expect(failure.detail).toBe(`${"a".repeat(998)}…`);
  expect(failure.detail?.isWellFormed()).toBe(true);
});

test("failure の detail は、Error でない値が投げられたら、その文字列になる", async () => {
  const failure = await failWith("plain text");
  expect(failure.detail).toBe("plain text");
});

test("failure の detail は、文が空の Error では付けない", async () => {
  const failure = await failWith(new Error(""));
  expect("detail" in failure).toBe(false);
});

test("failure の detail は、文字列にできない値 (null prototype) が投げられたら付けない", async () => {
  const failure = await failWith(Object.create(null));
  expect("detail" in failure).toBe(false);
});

test("failure の detail は、toString が例外を投げる値が投げられたら付けない", async () => {
  const failure = await failWith({
    toString() {
      throw new Error("toString failed");
    },
  });
  expect("detail" in failure).toBe(false);
});

test("failure の detail は、message の getter が例外を投げる Error では付けない", async () => {
  const err = new Error("boom");
  Object.defineProperty(err, "message", {
    get() {
      throw new Error("message failed");
    },
  });
  const failure = await failWith(err);
  expect("detail" in failure).toBe(false);
});

test("failure の detail は、message が文字列でない Error (undefined) では付けない", async () => {
  const failure = await failWith(
    Object.assign(new Error(), { message: undefined }),
  );
  expect("detail" in failure).toBe(false);
});

test("failure の detail は、message が文字列でない Error (数値) では付けない", async () => {
  const failure = await failWith(Object.assign(new Error(), { message: 42 }));
  expect("detail" in failure).toBe(false);
});

test("session を保存し、次の実行へ渡す", async () => {
  const { conversations, store, events, calls } = setup(async function* () {
    yield { type: "session", sessionId: "session-1" };
    yield { type: "text", messageId: "m1", text: "ok" };
  });
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "1");
  await until(() => idles(events) === 1);
  await conversations.input("chat:1", "2");
  await until(() => idles(events) === 2);

  expect(calls[0].sessionId).toBe(undefined);
  expect(calls[1].sessionId).toBe("session-1");
  expect(await store.get("chat:1")).toStrictEqual({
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
    yield { type: "text", messageId: "m1", text: "ok" };
  });
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await conversations.input("chat:1", "2");
  await until(() => events.length === 1);

  const next = { model: "sonnet", effort: "high" };
  await conversations.put("chat:1", next);
  open();
  await until(() => idles(events) === 2);

  expect(calls[0].config).toStrictEqual(config);
  expect(calls[1].config).toStrictEqual(next);
  // 流れた時点の現行の設定が載る。
  expect(types(events).slice(0, 3)).toStrictEqual([
    "conversation.running",
    "conversation.updated",
    "message.created",
  ]);
  expect(
    events[2].type === "message.created" && events[2].conversation.config,
  ).toStrictEqual(next);
});

test("running は実行中の会話だけを返す", async () => {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const { conversations, events } = setup(async function* () {
    await gate;
    yield { type: "text", messageId: "m1", text: "ok" };
  });
  await conversations.put("chat:1", config);
  await conversations.put("chat:2", config);

  expect(await conversations.running()).toStrictEqual([]);
  await conversations.input("chat:1", "1");
  expect(await conversations.running()).toStrictEqual([
    { conversation: { id: "chat:1", config } },
  ]);

  open();
  await until(() => idles(events) === 1);
  expect(await conversations.running()).toStrictEqual([]);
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
    yield { type: "text", messageId: "m1", text: "ok" };
  });
  await conversations.put("chat:1", config);
  await conversations.put("chat:2", config);

  await conversations.input("chat:1", "slow");
  await conversations.input("chat:2", "fast");
  await until(() => idles(events) === 1);

  const [idle] = events.filter((event) => event.type === "conversation.idle");
  expect(idle.conversation.id).toBe("chat:2");
  open();
  await until(() => idles(events) === 2);
});

test("stop は実行中の実行を中断し、failure を流さず idle を流し終えてから true を返す", async () => {
  const { conversations, events, calls } = setup(untilAborted);
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await until(() => calls.length === 1);

  expect(await conversations.stop("chat:1")).toBe(true);

  expect(types(events)).toStrictEqual([
    "conversation.running",
    "conversation.idle",
  ]);
  expect(await conversations.running()).toStrictEqual([]);
});

test("stop は中断した後に engine が例外を投げても、failure を流さない", async () => {
  const { conversations, events, calls, logger } = setup(
    async function* (call) {
      await aborted(call.signal);
      yield* [] as EngineEvent[];
      throw new Error("中断の後の失敗");
    },
  );
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await until(() => calls.length === 1);

  expect(await conversations.stop("chat:1")).toBe(true);

  expect(logger.errors().length).toBe(1);
  expect(types(events)).toStrictEqual([
    "conversation.running",
    "conversation.idle",
  ]);
});

test("stop は待たせた入力を捨て、実行しない", async () => {
  const { conversations, events, calls } = setup(untilAborted);
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await conversations.input("chat:1", "2");
  await conversations.input("chat:1", "3");
  await until(() => calls.length === 1);

  await conversations.stop("chat:1");
  await new Promise((resolve) => setImmediate(resolve));

  expect(calls.map((call) => call.text)).toStrictEqual(["1"]);
  expect(idles(events)).toBe(1);
});

test("stop は idle の会話では何も流さずに true を返す", async () => {
  const { conversations, events } = setup();
  await conversations.put("chat:1", config);

  expect(await conversations.stop("chat:1")).toBe(true);

  expect(events).toStrictEqual([]);
});

test("post は会話が無ければ false を返し、何も流さない", async () => {
  const { conversations, events, calls } = setup();

  expect(await conversations.post("chat:1", "こんにちは")).toBe(false);

  expect(events).toStrictEqual([]);
  expect(calls).toStrictEqual([]);
});

test("post は在れば true を返し、message.posted を 1 件流して engine を呼ばない", async () => {
  const { conversations, events, calls } = setup();
  await conversations.put("chat:1", config);

  expect(await conversations.post("chat:1", "こんにちは")).toBe(true);

  expect(events.length).toBe(1);
  const posted = events[0] as Extract<ServerEvent, { type: "message.posted" }>;
  expect(posted.type).toBe("message.posted");
  expect(posted.conversation).toStrictEqual({ id: "chat:1", config });
  expect(posted.message.text).toBe("こんにちは");
  expect(posted.message.id.length).toBeGreaterThan(0);
  expect(calls).toStrictEqual([]);
});

test("post は close の後でも true を返して流す", async () => {
  const { conversations, events } = setup();
  await conversations.put("chat:1", config);
  await conversations.close();

  expect(await conversations.post("chat:1", "こんにちは")).toBe(true);

  expect(types(events)).toStrictEqual(["message.posted"]);
});

test("stop は会話が無ければ false を返す", async () => {
  const { conversations, events } = setup();

  expect(await conversations.stop("chat:1")).toBe(false);

  expect(events).toStrictEqual([]);
});

test("stop を続けて 2 回呼んでも、idle は 1 回だけ流れる", async () => {
  const { conversations, events, calls } = setup(untilAborted);
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await until(() => calls.length === 1);

  const results = await Promise.all([
    conversations.stop("chat:1"),
    conversations.stop("chat:1"),
  ]);

  expect(results).toStrictEqual([true, true]);
  expect(types(events)).toStrictEqual([
    "conversation.running",
    "conversation.idle",
  ]);
});

test("実行を始める前に stop が来たら、engine を呼ばずに running、idle を流す", async () => {
  const { conversations, events, calls } = setup();
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "1");
  await conversations.stop("chat:1");

  expect(calls).toStrictEqual([]);
  expect(types(events)).toStrictEqual([
    "conversation.running",
    "conversation.idle",
  ]);
});

test("stop の後の入力は実行され、sessionId を引き継ぐ", async () => {
  const { conversations, store, events, calls } = setup(async function* (call) {
    yield { type: "session", sessionId: "session-1" };
    if (call.text === "1") {
      await aborted(call.signal);
      return;
    }
    yield { type: "text", messageId: "m1", text: "ok" };
  });
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await until(() => calls.length === 1);
  await new Promise((resolve) => setImmediate(resolve));

  await conversations.stop("chat:1");
  await conversations.input("chat:1", "2");
  await until(() => idles(events) === 2);

  expect(calls[1].sessionId).toBe("session-1");
  expect(calls[1].signal.aborted).toBe(false);
  expect(await store.get("chat:1")).toStrictEqual({
    config,
    sessionId: "session-1",
  });
  expect(events.some((event) => event.type === "failure")).toBe(false);
});

test("delete は実行中の会話を中断し、idle・failure を流さず、記録を消す", async () => {
  const { conversations, store, events, calls, logger } = setup(untilAborted);
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await conversations.input("chat:1", "2");
  await until(() => calls.length === 1);

  expect(await conversations.delete("chat:1")).toBe(true);

  expect(types(events)).toStrictEqual(["conversation.running"]);
  expect(calls.length).toBe(1);
  expect(await store.get("chat:1")).toBe(undefined);
  expect(await conversations.running()).toStrictEqual([]);
  expect(logger.errors()).toStrictEqual([]);
});

test("delete は記録の sessionId と、中断した実行が受け取った sessionId で forget を呼ぶ", async () => {
  const { conversations, store, forgotten, calls } = setup(
    async function* (call) {
      await aborted(call.signal);
      yield { type: "session", sessionId: "session-2" };
    },
  );
  await conversations.put("chat:1", config);
  await store.put("chat:1", { config, sessionId: "session-1" });
  await conversations.input("chat:1", "1");
  await until(() => calls.length === 1);
  await new Promise((resolve) => setImmediate(resolve));

  await conversations.delete("chat:1");

  expect(forgotten).toStrictEqual(["session-1", "session-2"]);
});

test("delete は sessionId が無ければ forget を呼ばない", async () => {
  const { conversations, forgotten } = setup();
  await conversations.put("chat:1", config);

  expect(await conversations.delete("chat:1")).toBe(true);

  expect(forgotten).toStrictEqual([]);
});

test("forget が失敗しても delete は true を返す", async () => {
  const { conversations, store, forgotten, forget, logger } = setup();
  await conversations.put("chat:1", config);
  await store.put("chat:1", { config, sessionId: "session-1" });
  forget.fail = true;

  expect(await conversations.delete("chat:1")).toBe(true);
  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0].msg).toBe("engine の session を消すのに失敗した。");
  expect(logger.errors()[0].context["todaimori.conversation.id"]).toBe(
    "chat:1",
  );

  expect(forgotten).toStrictEqual(["session-1"]);
  expect(await store.get("chat:1")).toBe(undefined);
});

test("delete の後の入力は notFound を、stop と delete は false を返す", async () => {
  const { conversations, calls } = setup();
  await conversations.put("chat:1", config);
  await conversations.delete("chat:1");

  expect(await conversations.input("chat:1", "1")).toBe("notFound");
  expect(await conversations.stop("chat:1")).toBe(false);
  expect(await conversations.delete("chat:1")).toBe(false);
  expect(calls).toStrictEqual([]);
});

test("delete の後に同じ ID で作り直した会話は、sessionId 無しで入力を実行し、古い実行に書き込まれない", async () => {
  const { conversations, store, events, calls } = setup(async function* (call) {
    if (call.text === "old") {
      yield { type: "session", sessionId: "old-session" };
      await aborted(call.signal);
      // 中断の後に届いた session は、新しい会話の記録に書かない。
      yield { type: "session", sessionId: "late-session" };
      return;
    }
    yield { type: "text", messageId: "m1", text: "ok" };
  });
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "old");
  await until(() => calls.length === 1);
  await new Promise((resolve) => setImmediate(resolve));

  const deleting = conversations.delete("chat:1");
  // 削除が記録を消して実行を中断するまで待つ。
  await until(() => calls[0].signal.aborted);
  const created = await conversations.put("chat:1", config);
  expect(created.created).toBe(true);
  await conversations.input("chat:1", "new");
  await deleting;
  await until(() => calls.length === 2);
  await until(() => idles(events) === 1);

  expect(calls[1].text).toBe("new");
  expect(calls[1].sessionId).toBe(undefined);
  expect(await store.get("chat:1")).toStrictEqual({ config });
  expect(types(events)).toStrictEqual([
    "conversation.running",
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
});

test("store の削除が失敗したら、実行を中断せず、例外を呼び出し元へ出す", async () => {
  const { conversations, store, events, calls } = setup(untilAborted);
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await until(() => calls.length === 1);
  const failing = spyOn(store, "delete").mockImplementation(async () => {
    throw new Error("削除の失敗");
  });

  try {
    await expect(conversations.delete("chat:1")).rejects.toThrow(/削除の失敗/);
  } finally {
    failing.mockRestore();
  }

  expect(calls[0].signal.aborted).toBe(false);
  expect(await conversations.running()).toStrictEqual([
    { conversation: { id: "chat:1", config } },
  ]);
  expect(types(events)).toStrictEqual(["conversation.running"]);
  expect(await store.get("chat:1")).toStrictEqual({ config });
});

test("stop の完了を待たずに delete を呼んでも、両方 true を返し、failure を流さず、記録が消える", async () => {
  const { conversations, store, events, calls } = setup(untilAborted);
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await until(() => calls.length === 1);

  const [stopped, deleted] = await Promise.all([
    conversations.stop("chat:1"),
    conversations.delete("chat:1"),
  ]);

  expect(stopped).toBe(true);
  expect(deleted).toBe(true);
  expect(events.some((event) => event.type === "failure")).toBe(false);
  expect(await store.get("chat:1")).toBe(undefined);
  expect(await conversations.running()).toStrictEqual([]);
});

test("実行を始める前に delete が来たら、engine を呼ばず、何も流さない", async () => {
  const { conversations, store, events, calls, logger } = setup();
  await conversations.put("chat:1", config);
  // 実行の最初の publish (store.get の 2 回目) を止め、その間に delete を通す。
  const original = store.get.bind(store);
  let gets = 0;
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const getSpy = spyOn(store, "get").mockImplementation(async (id: string) => {
    gets += 1;
    if (gets === 2) {
      await gate;
    }
    return original(id);
  });
  onTestFinished(() => getSpy.mockRestore());

  await conversations.input("chat:1", "1");
  const deleting = conversations.delete("chat:1");
  await new Promise((resolve) => setImmediate(resolve));
  release();

  expect(await deleting).toBe(true);
  expect(calls).toStrictEqual([]);
  expect(types(events)).toStrictEqual([]);
  expect(await original("chat:1")).toBe(undefined);
  expect(logger.errors()).toStrictEqual([]);
});

// 承認と質問の待ち。

const tool = {
  toolName: "Bash",
  input: { command: "ls" },
  rules: ["Bash(ls)"],
};
const item: QuestionItem = {
  question: "どちらにするか。",
  header: "選択",
  options: [
    { label: "a", description: "A" },
    { label: "b", description: "B" },
  ],
  multiSelect: false,
};
const multiItem: QuestionItem = { ...item, multiSelect: true };

// 流れたイベントを「種別」または「種別:理由」にする。
const kinds = (events: ServerEvent[]) =>
  events.map((event) =>
    "reason" in event ? `${event.type}:${event.reason}` : event.type,
  );

// 承認を 1 件求め、答えを記録して 1 件の文を返す実行。
function askApproval(answers: ApprovalAnswer[]) {
  return async function* (call: Call): AsyncGenerator<EngineEvent> {
    answers.push(await call.ask.approval(tool));
    yield { type: "text", messageId: "m1", text: "done" };
  };
}

// requested のイベントが n 件流れるまで待つ。
const requestedCount = (events: ServerEvent[]) =>
  events.filter(
    (event) =>
      event.type === "approval.requested" ||
      event.type === "question.requested",
  ).length;

// setTimeout を mock し、tick と同じ量だけ進む時計を返す。
function mockClock(startMs: number) {
  jest.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => void jest.useRealTimers());
  let ms = startMs;
  return {
    now: () => Temporal.Instant.fromEpochMilliseconds(ms),
    tick(amount: number) {
      ms += amount;
      jest.advanceTimersByTime(amount);
    },
  };
}

async function startWaiting(
  script: (call: Call) => AsyncIterable<EngineEvent>,
  options: {
    requested?: number;
    answerTimeoutMs?: number;
    correlationId?: string;
    now?: () => Temporal.Instant;
  } = {},
) {
  const s = setup(
    (call) => stopAfterAbort(script(call), call.signal),
    options.answerTimeoutMs,
    options.now,
  );
  await s.conversations.put("chat:1", config);
  await s.conversations.input("chat:1", "1", [], options.correlationId);
  await until(() => requestedCount(s.events) >= (options.requested ?? 1));
  return s;
}

const approvalIds = async (c: ReturnType<typeof setup>["conversations"]) =>
  (await c.approvals()).map((approval) => approval.id);

test("承認を求めると approval.requested を流し、答え待ちの会話は running に含めない", async () => {
  const answers: ApprovalAnswer[] = [];
  const { conversations, events } = await startWaiting(askApproval(answers));

  expect(kinds(events)).toStrictEqual([
    "conversation.running",
    "approval.requested",
  ]);
  const [approval] = await conversations.approvals();
  expect(approval.toolName).toBe("Bash");
  expect(approval.rules).toStrictEqual(["Bash(ls)"]);
  expect(approval.description).toBe(undefined);
  expect(approval.conversation).toStrictEqual({ id: "chat:1", config });
  expect(events[1]).toStrictEqual({ type: "approval.requested", approval });
  expect(await conversations.running()).toStrictEqual([]);
  expect(answers).toStrictEqual([]);
});

test("allow は approval.resolved、conversation.running の順に流し、engine に許可を返す", async () => {
  const answers: ApprovalAnswer[] = [];
  const { conversations, events } = await startWaiting(askApproval(answers));
  const [id] = await approvalIds(conversations);

  expect(
    await conversations.answerApproval(id, { answer: "allow" }),
  ).toStrictEqual({
    status: "answered",
  });
  await until(() => idles(events) === 1);

  expect(kinds(events)).toStrictEqual([
    "conversation.running",
    "approval.requested",
    "approval.resolved",
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  expect(answers).toStrictEqual([{ answer: "allow" }]);
  expect(await conversations.approvals()).toStrictEqual([]);
});

test("allowAlways は engine に allowAlways を返す", async () => {
  const answers: ApprovalAnswer[] = [];
  const { conversations, events } = await startWaiting(askApproval(answers));
  const [id] = await approvalIds(conversations);

  await conversations.answerApproval(id, { answer: "allowAlways" });
  await until(() => idles(events) === 1);

  expect(answers).toStrictEqual([{ answer: "allowAlways" }]);
});

test("rules の無い承認への allowAlways は rulesMissing を返し、承認を消さない", async () => {
  const { conversations, events } = await startWaiting(async function* (call) {
    await call.ask.approval({ toolName: "Write", input: {} });
    yield* [] as EngineEvent[];
  });
  const [id] = await approvalIds(conversations);

  expect(
    await conversations.answerApproval(id, { answer: "allowAlways" }),
  ).toStrictEqual({ status: "rulesMissing" });
  expect(await approvalIds(conversations)).toStrictEqual([id]);
  expect(kinds(events)).toStrictEqual([
    "conversation.running",
    "approval.requested",
  ]);

  expect(
    await conversations.answerApproval(id, { answer: "allow" }),
  ).toStrictEqual({
    status: "answered",
  });
});

test("comment 付きの deny は approval.rejected (declined・comment 付き)、conversation.running の順に流し、理由を engine に返す", async () => {
  const answers: ApprovalAnswer[] = [];
  const { conversations, events } = await startWaiting(askApproval(answers));
  const [id] = await approvalIds(conversations);

  await conversations.answerApproval(id, { answer: "deny", comment: "だめ" });
  await until(() => idles(events) === 1);

  expect(kinds(events)).toStrictEqual([
    "conversation.running",
    "approval.requested",
    "approval.rejected:declined",
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  const rejected = events[2];
  expect("comment" in rejected && rejected.comment).toBe("だめ");
  expect(answers).toStrictEqual([{ answer: "deny", comment: "だめ" }]);
});

test("comment の無い deny は実行を終え、ほかの待ちを cancelled で打ち切り、idle を流し、待たせた入力は続けて実行する", async () => {
  const { conversations, events, calls } = await startWaiting(
    async function* (call) {
      if (call.text === "1") {
        await Promise.all([
          call.ask.approval(tool),
          call.ask.approval(tool),
          call.ask.question({ questions: [item] }),
        ]);
        yield { type: "text", messageId: "m1", text: "届かない" };
      } else {
        yield { type: "text", messageId: "m1", text: "next" };
      }
    },
    { requested: 3 },
  );
  await conversations.input("chat:1", "2");
  const [first] = await approvalIds(conversations);

  expect(
    await conversations.answerApproval(first, { answer: "deny" }),
  ).toStrictEqual({ status: "answered" });
  await until(() => idles(events) === 2);

  expect(kinds(events).slice(4)).toStrictEqual([
    "approval.rejected:declined",
    "approval.rejected:cancelled",
    "question.rejected:cancelled",
    "conversation.idle",
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  const rejected = events[4];
  expect("approval" in rejected && rejected.approval.id).toBe(first);
  expect("comment" in rejected).toBe(false);
  expect(calls.map((call) => call.text)).toStrictEqual(["1", "2"]);
  expect(await conversations.approvals()).toStrictEqual([]);
  expect(await conversations.questions()).toStrictEqual([]);
});

test("待ちが残っていれば答えの後に conversation.running を流さず、最後の答えの後に流す", async () => {
  const { conversations, events } = await startWaiting(
    async function* (call) {
      await Promise.all([call.ask.approval(tool), call.ask.approval(tool)]);
      yield* [] as EngineEvent[];
    },
    { requested: 2 },
  );
  const [a, b] = await approvalIds(conversations);

  await conversations.answerApproval(a, { answer: "allow" });
  expect(kinds(events).slice(3)).toStrictEqual(["approval.resolved"]);
  expect(await conversations.running()).toStrictEqual([]);

  await conversations.answerApproval(b, { answer: "allow" });
  expect(kinds(events).slice(3)).toStrictEqual([
    "approval.resolved",
    "approval.resolved",
    "conversation.running",
  ]);
  await until(() => idles(events) === 1);
  expect((await conversations.running()).length).toStrictEqual(0);
});

test("同じ承認への 2 つ目の答えと、無い ID への答えは notFound を返す", async () => {
  const { conversations, events } = await startWaiting(askApproval([]));
  const [id] = await approvalIds(conversations);

  const [first, second] = await Promise.all([
    conversations.answerApproval(id, { answer: "allow" }),
    conversations.answerApproval(id, { answer: "deny" }),
  ]);

  expect([first, second]).toStrictEqual([
    { status: "answered" },
    { status: "notFound" },
  ]);
  expect(
    await conversations.answerApproval("x", { answer: "allow" }),
  ).toStrictEqual({
    status: "notFound",
  });
  expect(
    await conversations.answerQuestion(id, { answer: "decline" }),
  ).toStrictEqual({
    status: "notFound",
  });
  await until(() => idles(events) === 1);
  expect(kinds(events).filter((k) => k === "approval.resolved").length).toBe(1);
});

test("期限が切れると approval.rejected (expired)、idle の順に流し、期限の時刻を載せる", async () => {
  const clock = mockClock(1_000_000);
  const { conversations, events } = await startWaiting(askApproval([]), {
    answerTimeoutMs: 1000,
    now: clock.now,
  });
  const [approval] = await conversations.approvals();
  expect(approval.requestedAt).toBe(
    Temporal.Instant.fromEpochMilliseconds(1_000_000).toString({
      smallestUnit: "millisecond",
    }),
  );
  expect(approval.expiresAt).toBe(
    Temporal.Instant.fromEpochMilliseconds(1_001_000).toString({
      smallestUnit: "millisecond",
    }),
  );

  clock.tick(999);
  await new Promise((resolve) => setImmediate(resolve));
  expect(events.length).toBe(2);

  clock.tick(1);
  await until(() => idles(events) === 1);

  expect(kinds(events)).toStrictEqual([
    "conversation.running",
    "approval.requested",
    "approval.rejected:expired",
    "conversation.idle",
  ]);
  expect(await conversations.approvals()).toStrictEqual([]);
});

test("answerTimeoutMs が整数でなくても承認を求められ、expiresAt は ms に切り捨てる", async () => {
  const clock = mockClock(1_000_000);
  const { conversations } = await startWaiting(askApproval([]), {
    answerTimeoutMs: 1000.9999999999999,
    now: clock.now,
  });
  const [approval] = await conversations.approvals();
  expect(approval.expiresAt).toBe(
    Temporal.Instant.fromEpochMilliseconds(1_001_000).toString({
      smallestUnit: "millisecond",
    }),
  );
});

test("期限切れで、ほかの待ちは cancelled で打ち切られ、待たせた入力は続けて実行する", async () => {
  const clock = mockClock(0);
  const { conversations, events, calls } = await startWaiting(
    async function* (call) {
      if (call.text === "1") {
        await Promise.all([
          call.ask.approval(tool),
          call.ask.question({ questions: [item] }),
        ]);
      }
      yield { type: "text", messageId: "m1", text: "next" };
    },
    { requested: 2, answerTimeoutMs: 1000, now: clock.now },
  );
  await conversations.input("chat:1", "2");

  clock.tick(1000);
  await until(() => idles(events) === 2);

  expect(kinds(events).slice(3)).toStrictEqual([
    "approval.rejected:expired",
    "question.rejected:cancelled",
    "conversation.idle",
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  expect(calls.length).toBe(2);
});

test("答えた承認の timer は消え、期限が過ぎても何も流れない", async () => {
  const clock = mockClock(0);
  const { conversations, events } = await startWaiting(askApproval([]), {
    answerTimeoutMs: 1000,
    now: clock.now,
  });
  const [id] = await approvalIds(conversations);
  await conversations.answerApproval(id, { answer: "allow" });
  await until(() => idles(events) === 1);
  const before = events.length;

  clock.tick(5000);
  await new Promise((resolve) => setImmediate(resolve));

  expect(events.length).toBe(before);
});

test("答えと期限切れが重なっても、先に確定した方だけが効く", async () => {
  const clock = mockClock(0);
  const answers: ApprovalAnswer[] = [];
  const { conversations, events } = await startWaiting(askApproval(answers), {
    answerTimeoutMs: 1000,
    now: clock.now,
  });
  const [id] = await approvalIds(conversations);

  const answering = conversations.answerApproval(id, { answer: "allow" });
  clock.tick(1000);
  await answering;
  await until(() => idles(events) === 1);

  expect(kinds(events)).toStrictEqual([
    "conversation.running",
    "approval.requested",
    "approval.resolved",
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  expect(answers).toStrictEqual([{ answer: "allow" }]);
});

test("質問への reply は question.resolved (answers 付き)、conversation.running の順に流し、答えを engine に返す", async () => {
  const replies: QuestionReply[] = [];
  const { conversations, events } = await startWaiting(async function* (call) {
    replies.push(await call.ask.question({ questions: [item, multiItem] }));
    yield { type: "text", messageId: "m1", text: "done" };
  });
  const [question] = await conversations.questions();
  expect(events[1]).toStrictEqual({ type: "question.requested", question });
  const answers = [{ labels: ["a"] }, { labels: ["a", "b"], text: "他" }];

  expect(
    await conversations.answerQuestion(question.id, {
      answer: "reply",
      answers,
    }),
  ).toStrictEqual({ status: "answered" });
  await until(() => idles(events) === 1);

  expect(kinds(events).slice(2)).toStrictEqual([
    "question.resolved",
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  const resolved = events[2];
  expect("answers" in resolved && resolved.answers).toStrictEqual(answers);
  expect(replies).toStrictEqual([{ answer: "reply", answers }]);
});

test("reply の中身が合わなければ種別を返し、質問を消さない", async () => {
  const { conversations } = await startWaiting(async function* (call) {
    await call.ask.question({ questions: [item, multiItem] });
    yield* [] as EngineEvent[];
  });
  const [{ id }] = await conversations.questions();
  const reply = (answers: { labels?: string[]; text?: string }[]) =>
    conversations.answerQuestion(id, { answer: "reply", answers });

  expect(await reply([{ labels: ["a"] }])).toStrictEqual({
    status: "invalid",
    reason: "countMismatch",
  });
  expect(await reply([{ labels: ["x"] }, { text: "t" }])).toStrictEqual({
    status: "invalid",
    reason: "labelUnknown",
  });
  expect(
    await reply([{ labels: ["a"] }, { labels: ["a", "x"] }]),
  ).toStrictEqual({
    status: "invalid",
    reason: "labelUnknown",
  });
  expect(await reply([{ labels: ["a", "b"] }, { text: "t" }])).toStrictEqual({
    status: "invalid",
    reason: "selectionInvalid",
  });
  expect(
    await reply([{ labels: ["a"], text: "t" }, { text: "t" }]),
  ).toStrictEqual({
    status: "invalid",
    reason: "selectionInvalid",
  });
  expect((await conversations.questions()).length).toBe(1);
  expect(
    await reply([{ text: "t" }, { labels: ["a"], text: "t" }]),
  ).toStrictEqual({
    status: "answered",
  });
});

test("decline は question.rejected (declined・comment 付き) を流し、実行は続く", async () => {
  const replies: QuestionReply[] = [];
  const { conversations, events } = await startWaiting(async function* (call) {
    replies.push(await call.ask.question({ questions: [item] }));
    yield { type: "text", messageId: "m1", text: "done" };
  });
  const [{ id }] = await conversations.questions();

  await conversations.answerQuestion(id, {
    answer: "decline",
    comment: "不要",
  });
  await until(() => idles(events) === 1);

  expect(kinds(events).slice(2)).toStrictEqual([
    "question.rejected:declined",
    "conversation.running",
    "message.created",
    "conversation.idle",
  ]);
  const rejected = events[2];
  expect("comment" in rejected && rejected.comment).toBe("不要");
  expect(replies).toStrictEqual([{ answer: "decline", comment: "不要" }]);
});

test("comment の無い decline は comment を載せない", async () => {
  const { conversations, events } = await startWaiting(async function* (call) {
    await call.ask.question({ questions: [item] });
    yield* [] as EngineEvent[];
  });
  const [{ id }] = await conversations.questions();

  await conversations.answerQuestion(id, { answer: "decline" });
  await until(() => idles(events) === 1);

  expect("comment" in events[2]).toBe(false);
});

test("質問の期限切れは question.rejected (expired)、idle の順に流す", async () => {
  const clock = mockClock(0);
  const { events } = await startWaiting(
    async function* (call) {
      await call.ask.question({ questions: [item] });
      yield* [] as EngineEvent[];
    },
    { answerTimeoutMs: 1000, now: clock.now },
  );

  clock.tick(1000);
  await until(() => idles(events) === 1);

  expect(kinds(events).slice(2)).toStrictEqual([
    "question.rejected:expired",
    "conversation.idle",
  ]);
});

test("stop は待ちを cancelled で打ち切ってから idle を流し、待たせた入力を捨てる", async () => {
  const { conversations, events, calls } = await startWaiting(
    async function* (call) {
      await Promise.all([
        call.ask.approval(tool),
        call.ask.question({ questions: [item] }),
      ]);
      yield* [] as EngineEvent[];
    },
    { requested: 2 },
  );
  await conversations.input("chat:1", "2");

  expect(await conversations.stop("chat:1")).toBe(true);

  expect(kinds(events).slice(3)).toStrictEqual([
    "approval.rejected:cancelled",
    "question.rejected:cancelled",
    "conversation.idle",
  ]);
  expect(calls.length).toBe(1);
  expect(await conversations.approvals()).toStrictEqual([]);
  expect(await conversations.questions()).toStrictEqual([]);
});

test("stop が待ちを打ち切った後の答えは notFound を返す", async () => {
  const { conversations, events } = await startWaiting(askApproval([]));
  const [id] = await approvalIds(conversations);

  const stopping = conversations.stop("chat:1");
  await until(() => kinds(events).includes("approval.rejected:cancelled"));
  const answered = await conversations.answerApproval(id, { answer: "allow" });
  await stopping;

  expect(answered).toStrictEqual({ status: "notFound" });
  expect(kinds(events).slice(2)).toStrictEqual([
    "approval.rejected:cancelled",
    "conversation.idle",
  ]);
});

test("stop の後に engine が承認を求めても、何も流れず、答えは返らず、承認は作られない", async () => {
  const { conversations, events, calls } = await startWaiting(
    async function* (call) {
      await call.ask.approval(tool);
      yield* [] as EngineEvent[];
    },
  );
  await conversations.stop("chat:1");
  const before = events.length;

  // engine が受け取った問い合わせそのもの (中断で拒否を返す包みの外) に求める。
  let settled = false;
  void calls[0].ask.approval(tool).then(() => {
    settled = true;
  });
  await new Promise((resolve) => setImmediate(resolve));

  expect(settled).toBe(false);
  expect(events.length).toBe(before);
  expect(await conversations.approvals()).toStrictEqual([]);
});

test("delete は待ちを cancelled で打ち切り、消す前の会話を載せ、idle を流さない", async () => {
  const { conversations, events, store } = await startWaiting(
    async function* (call) {
      await Promise.all([
        call.ask.approval(tool),
        call.ask.question({ questions: [item] }),
      ]);
      yield* [] as EngineEvent[];
    },
    { requested: 2 },
  );

  expect(await conversations.delete("chat:1")).toBe(true);

  expect(kinds(events).slice(3)).toStrictEqual([
    "approval.rejected:cancelled",
    "question.rejected:cancelled",
  ]);
  const rejected = events[3];
  expect(
    "approval" in rejected && rejected.approval.conversation,
  ).toStrictEqual({
    id: "chat:1",
    config,
  });
  expect(idles(events)).toBe(0);
  expect(await store.get("chat:1")).toBe(undefined);
  expect(await conversations.approvals()).toStrictEqual([]);
  expect(await conversations.questions()).toStrictEqual([]);
});

test("待ちが在る間に実行が失敗すると、failure、cancelled、idle の順に流す", async () => {
  const thrown = new Error("secret");
  const { events, logger } = await startWaiting(
    async function* (call) {
      void call.ask.approval(tool);
      void call.ask.question({ questions: [item] });
      await new Promise((resolve) => setImmediate(resolve));
      await new Promise((resolve) => setImmediate(resolve));
      yield* [] as EngineEvent[];
      throw thrown;
    },
    { requested: 2 },
  );
  await until(() => idles(events) === 1);

  expect(kinds(events).slice(3)).toStrictEqual([
    "failure",
    "approval.rejected:cancelled",
    "question.rejected:cancelled",
    "conversation.idle",
  ]);
  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0].msg).toBe("会話の実行に失敗した。");
  expect(logger.errors()[0].context["todaimori.conversation.id"]).toBe(
    "chat:1",
  );
  expect(logger.errors()[0].context.err).toBe(thrown);
});

test("approvals と questions は全会話の待ちを requestedAt の古い順、同時刻は id のバイト列の昇順で返す", async () => {
  const clock = mockClock(0);
  const { conversations, events } = setup(
    async function* (call) {
      await call.ask.approval(tool);
      yield* [] as EngineEvent[];
    },
    undefined,
    clock.now,
  );
  for (const id of ["chat:1", "chat:2", "chat:3"]) {
    await conversations.put(id, config);
  }
  await conversations.input("chat:1", "x");
  await until(() => requestedCount(events) === 1);
  clock.tick(10);
  await conversations.input("chat:2", "x");
  await conversations.input("chat:3", "x");
  await until(() => requestedCount(events) === 3);

  const list = await conversations.approvals();
  const times = list.map((approval) => approval.requestedAt);
  expect(list[0].conversation.id).toBe("chat:1");
  expect(times).toStrictEqual([...times].sort());
  const sameTime = list.slice(1).map((approval) => approval.id);
  expect(sameTime).toStrictEqual(
    [...sameTime].sort((a, b) =>
      Buffer.compare(Buffer.from(a), Buffer.from(b)),
    ),
  );
  expect(await conversations.questions()).toStrictEqual([]);
});

test("一覧の conversation は返す時点の内容で、config を置き換えると変わる", async () => {
  const { conversations } = await startWaiting(askApproval([]));

  await conversations.put("chat:1", { ...config, effort: "high" });

  const [approval] = await conversations.approvals();
  expect(approval.conversation.config.effort).toBe("high");
});

test("答えを適用した後にイベントの発行が失敗しても、answered を返し、engine に答えが渡る", async () => {
  try {
    const answers: ApprovalAnswer[] = [];
    const { conversations, store, logger } = await startWaiting(
      askApproval(answers),
    );
    const [id] = await approvalIds(conversations);
    spyOn(store, "get").mockImplementation(async () => {
      throw new Error("読み取りの失敗");
    });

    const result = await conversations.answerApproval(id, { answer: "allow" });

    expect(result).toStrictEqual({ status: "answered" });
    await until(() => answers.length === 1);
    expect(answers).toStrictEqual([{ answer: "allow" }]);
    const failed = logger
      .errors()
      .filter(
        (line) =>
          line.msg ===
          "答えのイベントを流すのに失敗した。答えは適用済みで続ける。",
      );
    expect(failed.length).toBe(1);
    expect(failed[0].context["todaimori.conversation.id"]).toBe("chat:1");
    expect(failed[0].context["todaimori.approval.id"]).toBe(id);
  } finally {
    mock.restore();
  }
});

test("理由の無い拒否は、発行が失敗しても、実行を中断して answered を返す", async () => {
  try {
    const { conversations, store, calls, logger } = await startWaiting(
      askApproval([]),
    );
    const [id] = await approvalIds(conversations);
    spyOn(store, "get").mockImplementation(async () => {
      throw new Error("読み取りの失敗");
    });

    expect(
      await conversations.answerApproval(id, { answer: "deny" }),
    ).toStrictEqual({
      status: "answered",
    });
    expect(calls[0].signal.aborted).toBe(true);
    const failed = logger
      .errors()
      .filter(
        (line) =>
          line.msg ===
          "拒否と、ほかの待ちの打ち切りのイベントを流すのに失敗した。中断は適用済みで続ける。",
      );
    expect(failed.length).toBe(1);
    expect(failed[0].context["todaimori.conversation.id"]).toBe("chat:1");
    expect(failed[0].context["todaimori.approval.id"]).toBe(id);
  } finally {
    mock.restore();
  }
});

test("質問が待っている間の stop は question.rejected を cancelled で流してから idle を流す", async () => {
  const { conversations, events } = await startWaiting(async function* (call) {
    await call.ask.question({ questions: [item] });
    yield* [] as EngineEvent[];
  });

  await conversations.stop("chat:1");

  expect(kinds(events).slice(2)).toStrictEqual([
    "question.rejected:cancelled",
    "conversation.idle",
  ]);
});

test("質問が待っている間の delete は question.rejected を cancelled で流し、idle を流さない。後の答えは notFound", async () => {
  const { conversations, events } = await startWaiting(
    async function* (call) {
      await Promise.all([
        call.ask.approval(tool),
        call.ask.question({ questions: [item] }),
      ]);
      yield* [] as EngineEvent[];
    },
    { requested: 2 },
  );
  const [approvalId] = await approvalIds(conversations);
  const [question] = await conversations.questions();

  await conversations.delete("chat:1");

  expect(kinds(events).slice(3)).toStrictEqual([
    "approval.rejected:cancelled",
    "question.rejected:cancelled",
  ]);
  expect(idles(events)).toBe(0);
  expect(
    await conversations.answerApproval(approvalId, { answer: "allow" }),
  ).toStrictEqual({ status: "notFound" });
  expect(
    await conversations.answerQuestion(question.id, { answer: "decline" }),
  ).toStrictEqual({ status: "notFound" });
});

test("質問が待っている間に実行が失敗すると、failure、question.rejected、idle の順に流す", async () => {
  const { events, logger } = await startWaiting(async function* (call) {
    void call.ask.question({ questions: [item] });
    await new Promise((resolve) => setImmediate(resolve));
    yield* [] as EngineEvent[];
    throw new Error("secret");
  });
  await until(() => idles(events) === 1);

  expect(kinds(events).slice(2)).toStrictEqual([
    "failure",
    "question.rejected:cancelled",
    "conversation.idle",
  ]);
  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0].msg).toBe("会話の実行に失敗した。");
  expect(logger.errors()[0].context["todaimori.conversation.id"]).toBe(
    "chat:1",
  );
});

test("close の後の input は closing を返し、実行を始めない", async () => {
  const { conversations, events, calls } = setup();
  await conversations.put("chat:1", config);
  await conversations.close();

  expect(await conversations.input("chat:1", "1")).toBe("closing");
  expect(await conversations.input("chat:2", "1")).toBe("notFound");

  expect(events).toStrictEqual([]);
  expect(calls).toStrictEqual([]);
});

test("close は実行中が無ければすぐ解決し、2 回呼んでもよい", async () => {
  const { conversations } = setup();
  await conversations.put("chat:1", config);

  await conversations.close();
  await conversations.close();
});

test("close は待たせた入力を捨て、実行中の実行が終わってから解決する", async () => {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const { conversations, events, calls } = setup(async function* (call) {
    await gate;
    yield { type: "text", messageId: "m1", text: `echo: ${call.text}` };
  });
  await conversations.put("chat:1", config);
  await conversations.input("chat:1", "1");
  await conversations.input("chat:1", "2");
  await until(() => calls.length === 1);

  let closed = false;
  const closing = conversations.close().then(() => {
    closed = true;
  });
  await new Promise((resolve) => setImmediate(resolve));
  expect(closed).toBe(false);

  open();
  await closing;

  expect(closed).toBe(true);
  expect(calls.map((call) => call.text)).toStrictEqual(["1"]);
  expect(idles(events)).toBe(1);
  expect(await conversations.running()).toStrictEqual([]);
});

test("close の間も、承認に答えられ、実行が続いて終わる", async () => {
  const answers: ApprovalAnswer[] = [];
  const { conversations, events } = await startWaiting(askApproval(answers));
  const [id] = await approvalIds(conversations);

  let closed = false;
  const closing = conversations.close().then(() => {
    closed = true;
  });
  await new Promise((resolve) => setImmediate(resolve));
  expect(closed).toBe(false);
  expect(await approvalIds(conversations)).toStrictEqual([id]);

  expect(
    await conversations.answerApproval(id, { answer: "allow" }),
  ).toStrictEqual({ status: "answered" });
  await closing;

  expect(answers).toStrictEqual([{ answer: "allow" }]);
  expect(idles(events)).toBe(1);
  expect(
    events.some(
      (event) =>
        event.type === "message.created" && event.message.text === "done",
    ),
  ).toBeTruthy();
});

test("stopAll は全会話の実行を中断し、idle を流し終えてから解決する", async () => {
  const { conversations, events, calls } = setup(untilAborted);
  for (const id of ["chat:1", "chat:2", "chat:3"]) {
    await conversations.put(id, config);
  }
  await conversations.input("chat:1", "1");
  await conversations.input("chat:1", "2");
  await conversations.input("chat:2", "1");
  await until(() => calls.length === 2);

  await conversations.stopAll();

  expect(idles(events)).toBe(2);
  expect(calls.length).toBe(2);
  expect(await conversations.running()).toStrictEqual([]);
});

test("correlationId は入力ごとに、running・message.created・failure・idle に載り、engine には渡らない", async () => {
  const { conversations, events, calls } = setup(async function* (call) {
    if (call.text === "bad") {
      throw new Error("失敗");
    }
    yield { type: "text", messageId: "m1", text: "ok" };
  });
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "a", [], "id-a");
  await conversations.input("chat:1", "bad", [], "id-bad");
  await conversations.input("chat:1", "c");
  await until(() => idles(events) === 3);

  expect(
    events
      .filter((event) => event.type !== "conversation.updated")
      .map((event) => [
        event.type,
        "correlationId" in event ? event.correlationId : undefined,
      ]),
  ).toStrictEqual([
    ["conversation.running", "id-a"],
    ["message.created", "id-a"],
    ["conversation.idle", "id-a"],
    ["conversation.running", "id-bad"],
    ["failure", "id-bad"],
    ["conversation.idle", "id-bad"],
    ["conversation.running", undefined],
    ["message.created", undefined],
    ["conversation.idle", undefined],
  ]);
  // 付けなかった入力のイベントには、キー自体が無い。
  expect("correlationId" in events[events.length - 1]).toBe(false);
  for (const call of calls) {
    expect("correlationId" in call).toBe(false);
  }
});

test("running は実行中の入力の correlationId を返す", async () => {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  const { conversations, events } = setup(async function* () {
    await gate;
    yield { type: "text", messageId: "m1", text: "ok" };
  });
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "1", [], "id-1");
  expect(await conversations.running()).toStrictEqual([
    { conversation: { id: "chat:1", config }, correlationId: "id-1" },
  ]);

  open();
  await until(() => idles(events) === 1);
});

test("承認からの再開の conversation.running に correlationId が載り、approval.* には載らない", async () => {
  const answers: ApprovalAnswer[] = [];
  const { conversations, events } = await startWaiting(askApproval(answers), {
    correlationId: "id-1",
  });
  const [id] = await approvalIds(conversations);

  await conversations.answerApproval(id, { answer: "allow" });
  await until(() => idles(events) === 1);

  expect(
    events.map((event) => [
      event.type,
      "correlationId" in event ? event.correlationId : undefined,
    ]),
  ).toStrictEqual([
    ["conversation.running", "id-1"],
    ["approval.requested", undefined],
    ["approval.resolved", undefined],
    ["conversation.running", "id-1"],
    ["message.created", "id-1"],
    ["conversation.idle", "id-1"],
  ]);
});

test("質問からの再開の conversation.running に correlationId が載る", async () => {
  const { conversations, events } = await startWaiting(
    async function* (call) {
      await call.ask.question({ questions: [item] });
      yield { type: "text", messageId: "m1", text: "done" };
    },
    { correlationId: "id-q" },
  );
  const [question] = await conversations.questions();

  await conversations.answerQuestion(question.id, {
    answer: "reply",
    answers: [{ labels: ["a"] }],
  });
  await until(() => idles(events) === 1);

  const runnings = events.filter(
    (event) => event.type === "conversation.running",
  );
  expect(runnings.map((event) => event.correlationId)).toStrictEqual([
    "id-q",
    "id-q",
  ]);
});

test("input は correlationId を info の「入力を受け付けた。」に載せ、無ければ載せない", async () => {
  const { conversations, events, logger } = setup();
  await conversations.put("chat:1", config);

  await conversations.input("chat:1", "1", [], "id-1");
  await conversations.input("chat:1", "2");
  await until(() => idles(events) === 2);

  const accepted = logger
    .linesOf("info")
    .filter((line) => line.msg === "入力を受け付けた。");
  expect(accepted[0].context["todaimori.input.correlation_id"]).toBe("id-1");
  expect("todaimori.input.correlation_id" in accepted[1].context).toBe(false);
});
