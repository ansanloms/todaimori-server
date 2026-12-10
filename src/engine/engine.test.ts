import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { mock, test } from "node:test";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { buildQueryOptions, toEngineEvents } from "./engine.ts";
import type { EngineEvent } from "./engine.ts";
import { silentLogger } from "../logging/logging.ts";
import { recordingLogger } from "../testing/logger.ts";
import type { ConversationConfig } from "../schemas/ConversationConfig.ts";

// SDK の message のうち、写しが読む項目だけを持つ偽物を作る。
function fake(message: object): SDKMessage {
  return message as SDKMessage;
}

function assistant(
  content: object[],
  parentToolUseId: string | null = null,
  sessionId = "s1",
) {
  return fake({
    type: "assistant",
    message: { content },
    parent_tool_use_id: parentToolUseId,
    session_id: sessionId,
  });
}

function result(fields: object, sessionId = "s1") {
  return fake({ type: "result", session_id: sessionId, ...fields });
}

async function* stream(...messages: SDKMessage[]) {
  yield* messages;
}

async function collectRaw(
  messages: AsyncIterable<SDKMessage>,
  previousSessionId?: string,
): Promise<EngineEvent[]> {
  const events: EngineEvent[] = [];
  for await (const event of toEngineEvents(messages, previousSessionId)) {
    events.push(event);
  }
  return events;
}

// messageId が空でない文字列であることを確かめ、比べやすいよう "<id>" に置き換える。
async function collect(
  messages: AsyncIterable<SDKMessage>,
  previousSessionId?: string,
): Promise<EngineEvent[]> {
  return (await collectRaw(messages, previousSessionId)).map((event) => {
    if (event.type === "session") {
      return event;
    }
    assert.equal(typeof event.messageId, "string");
    assert.notEqual(event.messageId, "");
    return { ...event, messageId: "<id>" };
  });
}

function streamEvent(event: object, parentToolUseId: string | null = null) {
  return fake({
    type: "stream_event",
    event,
    parent_tool_use_id: parentToolUseId,
    session_id: "s1",
  });
}

const blockStart = (index: number, type = "text") =>
  streamEvent({ type: "content_block_start", index, content_block: { type } });
const blockDelta = (index: number, delta: object) =>
  streamEvent({ type: "content_block_delta", index, delta });
const textDelta = (index: number, value: string) =>
  blockDelta(index, { type: "text_delta", text: value });

const text = (value: string) => ({ type: "text", text: value });
const success = { subtype: "success", is_error: false, result: "" };

test("session_id が最初に現れたとき session を出し、同じ値では繰り返さない", async () => {
  const events = await collect(
    stream(
      fake({ type: "system", subtype: "init", session_id: "s1" }),
      assistant([text("こんにちは")]),
      result(success),
    ),
  );

  assert.deepEqual(events, [
    { type: "session", sessionId: "s1" },
    { type: "text", messageId: "<id>", text: "こんにちは" },
  ]);
});

test("resume した session_id と同じなら session を出さず、違えば出す", async () => {
  const same = await collect(stream(result(success)), "s1");
  const other = await collect(stream(result(success, "s2")), "s1");

  assert.deepEqual(same, []);
  assert.deepEqual(other, [{ type: "session", sessionId: "s2" }]);
});

test("text block を 1 つずつ text として出し、空の text と他の block は出さない", async () => {
  const events = await collect(
    stream(
      assistant([text("1 つ目"), { type: "thinking", thinking: "考え中" }]),
      assistant([text(""), text("2 つ目")]),
      result(success),
    ),
    "s1",
  );

  assert.deepEqual(events, [
    { type: "text", messageId: "<id>", text: "1 つ目" },
    { type: "text", messageId: "<id>", text: "2 つ目" },
  ]);
});

test("tool を挟んでも、文の block だけを出す", async () => {
  const events = await collect(
    stream(
      assistant([
        text("調べる。"),
        { type: "tool_use", id: "t1", name: "Read" },
      ]),
      fake({ type: "user", parent_tool_use_id: null, session_id: "s1" }),
      assistant([text("読んだ。")]),
      result(success),
    ),
    "s1",
  );

  assert.deepEqual(events, [
    { type: "text", messageId: "<id>", text: "調べる。" },
    { type: "text", messageId: "<id>", text: "読んだ。" },
  ]);
});

test("subagent の中の文は出さない", async () => {
  const events = await collect(
    stream(
      assistant([text("subagent の文")], "toolu_1"),
      assistant([text("本体の文")]),
      result(success),
    ),
    "s1",
  );

  assert.deepEqual(
    events.map((event) => event.type === "text" && event.text),
    ["本体の文"],
  );
});

function assistantWithError(textValue: string, error: string) {
  return fake({
    type: "assistant",
    message: { content: [text(textValue)] },
    parent_tool_use_id: null,
    error,
    session_id: "s1",
  });
}

test("error を持つ assistant message の文は出さず、成功の result でも最後に throw する", async () => {
  const events: EngineEvent[] = [];

  await assert.rejects(async () => {
    for await (const event of toEngineEvents(
      stream(
        assistantWithError("Please run /login", "authentication_failed"),
        assistant([text("本体の文")]),
        result(success),
      ),
      "s1",
    )) {
      events.push(event);
    }
  }, /authentication_failed/);

  assert.deepEqual(
    events.map((event) => event.type === "text" && event.text),
    ["本体の文"],
  );
});

test("error を持つ assistant message の後に result の失敗が来たら、result の失敗だけを throw する", async () => {
  await assert.rejects(
    collect(
      stream(
        assistantWithError("x", "authentication_failed"),
        result({ subtype: "error_during_execution", errors: ["壊れた"] }),
      ),
      "s1",
    ),
    (err: Error) =>
      /error_during_execution: 壊れた/.test(err.message) &&
      !/authentication_failed/.test(err.message),
  );
});

test("subagent の中の error 付きの message は失敗にしない", async () => {
  const events = await collect(
    stream(
      fake({
        type: "assistant",
        message: { content: [text("subagent の文")] },
        parent_tool_use_id: "toolu_1",
        error: "unknown",
        session_id: "s1",
      }),
      result(success),
    ),
    "s1",
  );

  assert.deepEqual(events, []);
});

test("error の result は stream を最後まで回してから throw する", async () => {
  const seen: string[] = [];
  async function* messages() {
    yield result({ subtype: "error_during_execution", errors: ["壊れた"] });
    seen.push("result の後");
    yield assistant([text("後の文")]);
  }
  const events: EngineEvent[] = [];

  await assert.rejects(async () => {
    for await (const event of toEngineEvents(messages(), "s1")) {
      events.push(event);
    }
  }, /error_during_execution: 壊れた/);

  assert.deepEqual(seen, ["result の後"]);
  assert.deepEqual(
    events.map((event) => event.type === "text" && event.text),
    ["後の文"],
  );
});

test("is_error が true の success も失敗にする", async () => {
  const marker = "SECRET-MARKER";
  await assert.rejects(
    collect(
      stream(
        result({
          subtype: "success",
          is_error: true,
          result: marker,
          api_error_status: 401,
          terminal_reason: "api_error",
        }),
      ),
      "s1",
    ),
    (error: Error) => {
      assert.match(error.message, /api_error/);
      assert.match(error.message, /401/);
      assert.ok(!error.message.includes(marker));
      return true;
    },
  );
});

test("is_error の success に api_error_status が無ければ「不明」と「なし」と書く", async () => {
  await assert.rejects(
    collect(
      stream(result({ subtype: "success", is_error: true, result: "x" })),
      "s1",
    ),
    /不明.*なし/,
  );
});

test("error の result の後に SDK が throw したら、その throw だけが抜ける", async () => {
  const thrown = new Error("process exited");
  async function* messages() {
    yield result({ subtype: "error_during_execution", errors: [] });
    throw thrown;
  }

  await assert.rejects(collect(messages(), "s1"), thrown);
});

const deps = { cwd: "/work", configDir: "/conf", logger: silentLogger };
const baseConfig = { model: "m", effort: "high" } as ConversationConfig;

test("buildQueryOptions: config.systemPrompt が無ければ append を持たない", () => {
  const options = buildQueryOptions(deps, { config: baseConfig });

  assert.deepEqual(options.systemPrompt, {
    type: "preset",
    preset: "claude_code",
    snapshot: false,
  });
});

test("buildQueryOptions: config.systemPrompt があれば append に付く", () => {
  const options = buildQueryOptions(deps, {
    config: { ...baseConfig, systemPrompt: "追加" },
  });

  assert.deepEqual(options.systemPrompt, {
    type: "preset",
    preset: "claude_code",
    snapshot: false,
    append: "追加",
  });
});

test("buildQueryOptions: permissionMode を付けるとその値が届き、allowDangerouslySkipPermissions は付かない", () => {
  const options = buildQueryOptions(deps, {
    config: { ...baseConfig, permissionMode: "acceptEdits" },
  });

  assert.equal(options.permissionMode, "acceptEdits");
  assert.equal("allowDangerouslySkipPermissions" in options, false);
});

test("buildQueryOptions: bypassPermissions では allowDangerouslySkipPermissions を true にする", () => {
  const options = buildQueryOptions(deps, {
    config: { ...baseConfig, permissionMode: "bypassPermissions" },
  });

  assert.equal(options.permissionMode, "bypassPermissions");
  assert.equal(options.allowDangerouslySkipPermissions, true);
});

test("buildQueryOptions: permissionMode が無ければ default を渡し、allowDangerouslySkipPermissions は付かない", () => {
  const options = buildQueryOptions(deps, { config: baseConfig });

  assert.equal(options.permissionMode, "default");
  assert.equal("allowDangerouslySkipPermissions" in options, false);
});

test("buildQueryOptions: resume は sessionId があるときだけ付く", () => {
  const without = buildQueryOptions(deps, { config: baseConfig });
  const withId = buildQueryOptions(deps, {
    config: baseConfig,
    sessionId: "s9",
  });

  assert.equal("resume" in without, false);
  assert.equal(withId.resume, "s9");
});

test("buildQueryOptions: cwd・model・effort・権限・env を渡し、canUseTool は持たない", () => {
  const options = buildQueryOptions(deps, { config: baseConfig });

  assert.equal(options.cwd, "/work");
  assert.equal(options.model, "m");
  assert.equal(options.effort, "high");
  assert.deepEqual(options.settingSources, ["user", "project"]);
  assert.equal(options.permissionMode, "default");
  assert.equal(options.env?.CLAUDE_CONFIG_DIR, "/conf");
  const [key, value] = Object.entries(process.env).find(
    ([, v]) => v !== undefined,
  )!;
  assert.equal(options.env?.[key], value);
  assert.equal("canUseTool" in options, false);
});

// SDK を差し替えた createClaudeEngine。
// mock.module は実験の flag が要るので、解決の hook で SDK を偽物に向けて、query 付きの別 instance として読む。
const SDK = "@anthropic-ai/claude-agent-sdk";
// 偽物の export は、engine.ts が SDK から値として import するもの (query・deleteSession) に合わせる。
// engine.ts が別の値を import すると、この偽物に無い export として読み込みで落ちる。
const fakeSdk = {
  query: mock.fn((_args: unknown): unknown => {
    throw new Error("query が設定されていない");
  }),
  deleteSession: mock.fn(async (_sessionId: string, _options: unknown) => {}),
};
(globalThis as Record<string, unknown>).__fakeSdk = fakeSdk;
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    return specifier === SDK
      ? { url: "fake-sdk:claude-agent-sdk", shortCircuit: true }
      : nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    return url === "fake-sdk:claude-agent-sdk"
      ? {
          format: "module",
          shortCircuit: true,
          source:
            "export const query = (...a) => globalThis.__fakeSdk.query(...a);" +
            "export const deleteSession = (...a) => globalThis.__fakeSdk.deleteSession(...a);",
        }
      : nextLoad(url, context);
  },
});
const { createClaudeEngine } = (await import(
  new URL("./engine.ts?fake-sdk", import.meta.url).href
)) as typeof import("./engine.ts");
hooks.deregister();

// close されるまで終わらない message の列を持つ、query の戻り値。
function fakeQuery(...messages: SDKMessage[]) {
  const closed = Promise.withResolvers<void>();
  const close = mock.fn(() => closed.resolve());
  return {
    close,
    async *[Symbol.asyncIterator]() {
      yield* messages;
      await closed.promise;
    },
  };
}

const ask = {
  approval: async () => ({ answer: "allow" as const }),
  question: async () => ({ answer: "decline" as const }),
};
const runInput = (signal: AbortSignal) => ({
  text: "こんにちは",
  config: baseConfig,
  signal,
  ask,
});

async function drain(events: AsyncIterable<EngineEvent>) {
  const out: EngineEvent[] = [];
  for await (const event of events) {
    out.push(event);
  }
  return out;
}

test("run: 実行中に abort されると messages.close() が呼ばれ、event の列が正常に終わる", async (t) => {
  t.after(() => fakeSdk.query.mock.resetCalls());
  const messages = fakeQuery(assistant([text("途中")]));
  fakeSdk.query.mock.mockImplementationOnce(() => messages);
  const controller = new AbortController();
  const engine = createClaudeEngine(deps);

  const events: EngineEvent[] = [];
  for await (const event of engine.run(runInput(controller.signal))) {
    events.push(event);
    if (event.type === "text") {
      assert.equal(messages.close.mock.callCount(), 0);
      controller.abort();
    }
  }

  assert.equal(messages.close.mock.callCount(), 1);
  assert.deepEqual(
    events.map((event) => event.type),
    ["session", "text"],
  );
  assert.equal(events[1].type === "text" && events[1].text, "途中");
});

test("run: files が無ければ query の prompt は string で、あれば user message 1 件の AsyncIterable になる", async (t) => {
  t.after(() => fakeSdk.query.mock.resetCalls());
  const controller = new AbortController();
  const closed = () => {
    const messages = fakeQuery();
    messages.close();
    return messages;
  };
  fakeSdk.query.mock.mockImplementationOnce(closed);
  await drain(createClaudeEngine(deps).run(runInput(controller.signal)));
  const plain = fakeSdk.query.mock.calls[0]!.arguments[0] as {
    prompt: unknown;
  };
  assert.equal(plain.prompt, "こんにちは");

  fakeSdk.query.mock.mockImplementationOnce(closed);
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(controller.signal),
      files: [],
    }),
  );
  const empty = fakeSdk.query.mock.calls[1]!.arguments[0] as {
    prompt: unknown;
  };
  assert.equal(empty.prompt, "こんにちは");

  fakeSdk.query.mock.mockImplementationOnce(closed);
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(controller.signal),
      files: [
        { mediaType: "application/pdf", data: "PPPP" },
        { mediaType: "image/png", data: "IIII" },
      ],
    }),
  );
  const { prompt } = fakeSdk.query.mock.calls[2]!.arguments[0] as {
    prompt: AsyncIterable<unknown>;
  };
  assert.notEqual(typeof prompt, "string");
  const sent: unknown[] = [];
  for await (const message of prompt) {
    sent.push(message);
  }
  assert.deepEqual(sent, [
    {
      type: "user",
      message: {
        role: "user",
        content: [
          {
            type: "document",
            source: {
              type: "base64",
              media_type: "application/pdf",
              data: "PPPP",
            },
          },
          {
            type: "image",
            source: { type: "base64", media_type: "image/png", data: "IIII" },
          },
          { type: "text", text: "こんにちは" },
        ],
      },
      parent_tool_use_id: null,
    },
  ]);
});

test("run: synthetic が true なら、files が無くても isSynthetic 付きの user message 1 件の AsyncIterable になる", async (t) => {
  t.after(() => fakeSdk.query.mock.resetCalls());
  const controller = new AbortController();
  const closed = () => {
    const messages = fakeQuery();
    messages.close();
    return messages;
  };
  const sentOf = async (call: number) => {
    const { prompt } = fakeSdk.query.mock.calls[call]!.arguments[0] as {
      prompt: AsyncIterable<unknown>;
    };
    assert.notEqual(typeof prompt, "string");
    const sent: unknown[] = [];
    for await (const message of prompt) {
      sent.push(message);
    }
    return sent;
  };

  fakeSdk.query.mock.mockImplementationOnce(closed);
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(controller.signal),
      synthetic: true,
    }),
  );
  assert.deepEqual(await sentOf(0), [
    {
      type: "user",
      message: {
        role: "user",
        content: [{ type: "text", text: "こんにちは" }],
      },
      parent_tool_use_id: null,
      isSynthetic: true,
    },
  ]);

  fakeSdk.query.mock.mockImplementationOnce(closed);
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(controller.signal),
      files: [{ mediaType: "image/png", data: "IIII" }],
      synthetic: true,
    }),
  );
  assert.deepEqual(await sentOf(1), [
    {
      type: "user",
      message: {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: "image/png", data: "IIII" },
          },
          { type: "text", text: "こんにちは" },
        ],
      },
      parent_tool_use_id: null,
      isSynthetic: true,
    },
  ]);

  fakeSdk.query.mock.mockImplementationOnce(closed);
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(controller.signal),
      synthetic: false,
    }),
  );
  const plain = fakeSdk.query.mock.calls[2]!.arguments[0] as {
    prompt: unknown;
  };
  assert.equal(plain.prompt, "こんにちは");
});

test("run: 開始前に abort 済みなら、listener を足さずにすぐ messages.close() を呼ぶ", async (t) => {
  t.after(() => fakeSdk.query.mock.resetCalls());
  const messages = fakeQuery();
  fakeSdk.query.mock.mockImplementationOnce(() => messages);
  const controller = new AbortController();
  controller.abort();
  const add = mock.method(controller.signal, "addEventListener");

  const events = await drain(
    createClaudeEngine(deps).run(runInput(controller.signal)),
  );

  assert.deepEqual(events, []);
  assert.equal(messages.close.mock.callCount(), 1);
  assert.equal(add.mock.callCount(), 0);
});

test("run: 終わった後は abort の listener が外れ、abort しても messages.close() は呼ばれない", async (t) => {
  t.after(() => fakeSdk.query.mock.resetCalls());
  const messages = fakeQuery(result(success));
  // 列が自分で終わるように、最初から close 済みにする。
  messages.close();
  messages.close.mock.resetCalls();
  fakeSdk.query.mock.mockImplementationOnce(() => messages);
  const controller = new AbortController();
  const add = mock.method(controller.signal, "addEventListener");
  const remove = mock.method(controller.signal, "removeEventListener");

  await drain(createClaudeEngine(deps).run(runInput(controller.signal)));

  assert.equal(add.mock.callCount(), 1);
  assert.equal(remove.mock.callCount(), 1);
  assert.equal(add.mock.calls[0]!.arguments[0], "abort");
  assert.equal(
    remove.mock.calls[0]!.arguments[1],
    add.mock.calls[0]!.arguments[1],
  );
  controller.abort();
  assert.equal(messages.close.mock.callCount(), 0);
});

test("run: 列が失敗して終わっても abort の listener が外れる", async (t) => {
  t.after(() => fakeSdk.query.mock.resetCalls());
  const messages = fakeQuery(
    result({ subtype: "error_during_execution", errors: ["壊れた"] }),
  );
  messages.close();
  fakeSdk.query.mock.mockImplementationOnce(() => messages);
  const controller = new AbortController();
  const remove = mock.method(controller.signal, "removeEventListener");

  await assert.rejects(
    drain(createClaudeEngine(deps).run(runInput(controller.signal))),
    /error_during_execution/,
  );

  assert.equal(remove.mock.callCount(), 1);
});

test("forget: session ID と cwd を deleteSession に渡し、失敗はそのまま throw する", async (t) => {
  t.after(() => fakeSdk.deleteSession.mock.resetCalls());
  const engine = createClaudeEngine(deps);

  await engine.forget("s9");
  assert.deepEqual(fakeSdk.deleteSession.mock.calls[0]!.arguments, [
    "s9",
    { dir: "/work" },
  ]);

  const failure = new Error("delete failed");
  fakeSdk.deleteSession.mock.mockImplementationOnce(async () => {
    throw failure;
  });
  await assert.rejects(engine.forget("s9"), failure);
});

test("toEngineEvents: result が来たら debug で結果の要約を出し、SDK の message 1 件ごとには出さない", async () => {
  const logger = recordingLogger();
  const messages = (async function* () {
    yield assistant([text("a")]);
    yield assistant([text("b")]);
    yield result({
      subtype: "success",
      is_error: false,
      num_turns: 2,
      duration_ms: 1234,
    });
  })();
  for await (const _event of toEngineEvents(messages, undefined, logger)) {
    // 読み切るだけ。
  }
  assert.deepEqual(
    logger.lines.map((line) => [line.level, line.msg, line.context]),
    [
      [
        "debug",
        "SDK の実行が終わった。",
        {
          "todaimori.engine.result.subtype": "success",
          "todaimori.engine.result.num_turns": 2,
          "todaimori.engine.result.duration_ms": 1234,
          "todaimori.engine.result.is_error": false,
        },
      ],
    ],
  );
});

test("stream_event の text_delta を delta として出し、続く text と messageId が同じになる", async () => {
  const events = await collectRaw(
    stream(
      streamEvent({ type: "message_start" }),
      blockStart(0),
      textDelta(0, "宿まで"),
      textDelta(0, "あと 40 km だ。"),
      streamEvent({ type: "content_block_stop", index: 0 }),
      assistant([text("宿まであと 40 km だ。")]),
      result(success),
    ),
    "s1",
  );

  assert.equal(events.length, 3);
  const [first, second, created] = events;
  assert.equal(first.type, "delta");
  assert.equal(second.type, "delta");
  assert.equal(created.type, "text");
  assert.equal(first.type === "delta" && first.text, "宿まで");
  assert.equal(second.type === "delta" && second.text, "あと 40 km だ。");
  assert.equal(typeof (created as { messageId: string }).messageId, "string");
  assert.equal(
    (first as { messageId: string }).messageId,
    (created as { messageId: string }).messageId,
  );
  assert.equal(
    (second as { messageId: string }).messageId,
    (created as { messageId: string }).messageId,
  );
});

test("text block が 2 つある message で、それぞれの delta と text の messageId が対応する", async () => {
  const ids = (events: EngineEvent[]) =>
    events.map((event) => (event.type === "session" ? "" : event.messageId));
  // SDK が block ごとに assistant message を分ける形。
  const split = await collectRaw(
    stream(
      streamEvent({ type: "message_start" }),
      blockStart(0),
      textDelta(0, "A"),
      blockStart(1),
      textDelta(1, "B"),
      assistant([text("A")]),
      assistant([text("B")]),
      result(success),
    ),
    "s1",
  );
  // message 単位でまとめて出す形。
  const merged = await collectRaw(
    stream(
      streamEvent({ type: "message_start" }),
      blockStart(0),
      textDelta(0, "A"),
      blockStart(1),
      textDelta(1, "B"),
      assistant([text("A"), text("B")]),
      result(success),
    ),
    "s1",
  );

  for (const events of [split, merged]) {
    assert.deepEqual(
      events.map((event) => event.type),
      ["delta", "delta", "text", "text"],
    );
    const [a, b, textA, textB] = ids(events);
    assert.notEqual(a, b);
    assert.equal(textA, a);
    assert.equal(textB, b);
  }
});

test("subagent の中の stream_event と、text 以外の delta は出さない", async () => {
  const events = await collect(
    stream(
      streamEvent({ type: "message_start" }, "toolu_1"),
      blockStart(0),
      textDelta(0, "本体の断片"),
      streamEvent(
        {
          type: "content_block_start",
          index: 5,
          content_block: { type: "text" },
        },
        "toolu_1",
      ),
      streamEvent(
        {
          type: "content_block_delta",
          index: 5,
          delta: { type: "text_delta", text: "subagent の断片" },
        },
        "toolu_1",
      ),
      blockStart(1, "thinking"),
      blockDelta(1, { type: "thinking_delta", thinking: "考え中" }),
      blockDelta(0, { type: "text_delta", text: "" }),
      result(success),
    ),
    "s1",
  );

  assert.deepEqual(events, [
    { type: "delta", messageId: "<id>", text: "本体の断片" },
  ]);
});

test("stream_event が無ければ、text だけを今までどおり出す", async () => {
  const events = await collect(
    stream(assistant([text("文")]), result(success)),
    "s1",
  );

  assert.deepEqual(events, [{ type: "text", messageId: "<id>", text: "文" }]);
});

test("buildQueryOptions: includePartialMessages を true にする", () => {
  const options = buildQueryOptions(deps, { config: baseConfig });

  assert.equal(options.includePartialMessages, true);
});
