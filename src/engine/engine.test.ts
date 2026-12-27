import { mock, onTestFinished, spyOn, test, expect } from "bun:test";
import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { EngineEvent } from "./engine.ts";
import { silentLogger } from "../logging/logging.ts";
import type { Logger } from "../logging/logging.ts";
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

// query が messages を返すときの、createClaudeEngine の run の event の列。
function runEvents(
  messages: AsyncIterable<SDKMessage>,
  sessionId?: string,
  logger: Logger = silentLogger,
): AsyncIterable<EngineEvent> {
  onTestFinished(() => void fakeSdk.query.mockClear());
  fakeSdk.query.mockImplementationOnce(() =>
    Object.assign(messages, { close() {} }),
  );
  return createClaudeEngine({ ...deps, logger }).run({
    ...runInput(new AbortController().signal),
    sessionId,
  });
}

async function collectRaw(
  messages: AsyncIterable<SDKMessage>,
  previousSessionId?: string,
): Promise<EngineEvent[]> {
  return drain(runEvents(messages, previousSessionId));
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
    expect(typeof event.messageId).toBe("string");
    expect(event.messageId).not.toBe("");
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

  expect(events).toStrictEqual([
    { type: "session", sessionId: "s1" },
    { type: "text", messageId: "<id>", text: "こんにちは" },
  ]);
});

test("resume した session_id と同じなら session を出さず、違えば出す", async () => {
  const same = await collect(stream(result(success)), "s1");
  const other = await collect(stream(result(success, "s2")), "s1");

  expect(same).toStrictEqual([]);
  expect(other).toStrictEqual([{ type: "session", sessionId: "s2" }]);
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

  expect(events).toStrictEqual([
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

  expect(events).toStrictEqual([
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

  expect(
    events.map((event) => event.type === "text" && event.text),
  ).toStrictEqual(["本体の文"]);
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

  await expect(
    (async () => {
      for await (const event of runEvents(
        stream(
          assistantWithError("Please run /login", "authentication_failed"),
          assistant([text("本体の文")]),
          result(success),
        ),
        "s1",
      )) {
        events.push(event);
      }
    })(),
  ).rejects.toThrow(/authentication_failed/);

  expect(
    events.map((event) => event.type === "text" && event.text),
  ).toStrictEqual(["本体の文"]);
});

test("error を持つ assistant message の後に result の失敗が来たら、result の失敗だけを throw する", async () => {
  const error = await collect(
    stream(
      assistantWithError("x", "authentication_failed"),
      result({ subtype: "error_during_execution", errors: ["壊れた"] }),
    ),
    "s1",
  ).then(
    () => {
      throw new Error("例外が投げられなかった。");
    },
    (e: unknown) => e as Error,
  );
  expect(error.message).toMatch(/error_during_execution: 壊れた/);
  expect(error.message).not.toMatch(/authentication_failed/);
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

  expect(events).toStrictEqual([]);
});

test("error の result は stream を最後まで回してから throw する", async () => {
  const seen: string[] = [];
  async function* messages() {
    yield result({ subtype: "error_during_execution", errors: ["壊れた"] });
    seen.push("result の後");
    yield assistant([text("後の文")]);
  }
  const events: EngineEvent[] = [];

  await expect(
    (async () => {
      for await (const event of runEvents(messages(), "s1")) {
        events.push(event);
      }
    })(),
  ).rejects.toThrow(/error_during_execution: 壊れた/);

  expect(seen).toStrictEqual(["result の後"]);
  expect(
    events.map((event) => event.type === "text" && event.text),
  ).toStrictEqual(["後の文"]);
});

test("is_error が true の success も失敗にする", async () => {
  const marker = "SECRET-MARKER";
  const error = await collect(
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
  ).then(
    () => {
      throw new Error("例外が投げられなかった。");
    },
    (e: unknown) => e as Error,
  );
  expect(error.message).toMatch(/api_error/);
  expect(error.message).toMatch(/401/);
  expect(error.message.includes(marker)).toBeFalsy();
});

test("is_error の success に api_error_status が無ければ「不明」と「なし」と書く", async () => {
  await expect(
    collect(
      stream(result({ subtype: "success", is_error: true, result: "x" })),
      "s1",
    ),
  ).rejects.toThrow(/不明.*なし/);
});

test("error の result の後に SDK が throw したら、その throw だけが抜ける", async () => {
  const thrown = new Error("process exited");
  async function* messages() {
    yield result({ subtype: "error_during_execution", errors: [] });
    throw thrown;
  }

  const error = await collect(messages(), "s1").then(
    () => {
      throw new Error("例外が投げられなかった。");
    },
    (e: unknown) => e as Error,
  );
  expect(error.name).toBe(thrown.name);
  expect(error.message).toBe(thrown.message);
});

const deps = { cwd: "/work", configDir: "/conf", logger: silentLogger };
const baseConfig = { model: "m", effort: "high" } as ConversationConfig;

// run が query に渡す options。
async function queryOptions(input: {
  config: ConversationConfig;
  sessionId?: string;
}): Promise<Options> {
  onTestFinished(() => void fakeSdk.query.mockClear());
  fakeSdk.query.mockImplementationOnce(() =>
    Object.assign(stream(), { close() {} }),
  );
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(new AbortController().signal),
      ...input,
    }),
  );
  return (fakeSdk.query.mock.calls.at(-1)![0] as { options: Options }).options;
}

test("run: config.systemPrompt が無ければ append を持たない", async () => {
  const options = await queryOptions({ config: baseConfig });

  expect(options.systemPrompt).toStrictEqual({
    type: "preset",
    preset: "claude_code",
    snapshot: false,
  });
});

test("run: config.systemPrompt があれば append に付く", async () => {
  const options = await queryOptions({
    config: { ...baseConfig, systemPrompt: "追加" },
  });

  expect(options.systemPrompt).toStrictEqual({
    type: "preset",
    preset: "claude_code",
    snapshot: false,
    append: "追加",
  });
});

test("run: permissionMode を付けるとその値が届き、allowDangerouslySkipPermissions は付かない", async () => {
  const options = await queryOptions({
    config: { ...baseConfig, permissionMode: "acceptEdits" },
  });

  expect(options.permissionMode).toBe("acceptEdits");
  expect("allowDangerouslySkipPermissions" in options).toBe(false);
});

test("run: bypassPermissions では allowDangerouslySkipPermissions を true にする", async () => {
  const options = await queryOptions({
    config: { ...baseConfig, permissionMode: "bypassPermissions" },
  });

  expect(options.permissionMode).toBe("bypassPermissions");
  expect(options.allowDangerouslySkipPermissions).toBe(true);
});

test("run: permissionMode が無ければ default を渡し、allowDangerouslySkipPermissions は付かない", async () => {
  const options = await queryOptions({ config: baseConfig });

  expect(options.permissionMode).toBe("default");
  expect("allowDangerouslySkipPermissions" in options).toBe(false);
});

test("run: resume は sessionId があるときだけ付く", async () => {
  const without = await queryOptions({ config: baseConfig });
  const withId = await queryOptions({
    config: baseConfig,
    sessionId: "s9",
  });

  expect("resume" in without).toBe(false);
  expect(withId.resume).toBe("s9");
});

test("run: cwd・model・effort・権限・env・canUseTool を渡す", async () => {
  const options = await queryOptions({ config: baseConfig });

  expect(options.cwd).toBe("/work");
  expect(options.model).toBe("m");
  expect(options.effort).toBe("high");
  expect(options.settingSources).toStrictEqual(["user", "project"]);
  expect(options.permissionMode).toBe("default");
  expect(options.env?.CLAUDE_CONFIG_DIR).toBe("/conf");
  const [key, value] = Object.entries(process.env).find(
    ([, v]) => v !== undefined,
  )!;
  expect(options.env?.[key]).toBe(value);
  expect(typeof options.canUseTool).toBe("function");
});

// SDK を差し替えた createClaudeEngine。
// 偽物の export は、engine.ts が SDK から値として import するもの (query・deleteSession) に合わせる。
// 偽物に無い export は本物の SDK のものが使われるので、engine.ts が SDK から値の import を増やしたら偽物にも足す。
const fakeSdk = {
  query: mock((_args: unknown): unknown => {
    throw new Error("query が設定されていない");
  }),
  deleteSession: mock(async (_sessionId: string, _options: unknown) => {}),
};
mock.module("@anthropic-ai/claude-agent-sdk", () => fakeSdk);
const { createClaudeEngine } = await import("./engine.ts");

// close されるまで終わらない message の列を持つ、query の戻り値。
function fakeQuery(...messages: SDKMessage[]) {
  const closed = Promise.withResolvers<void>();
  const close = mock(() => closed.resolve());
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

test("run: 実行中に abort されると messages.close() が呼ばれ、event の列が正常に終わる", async () => {
  onTestFinished(() => void fakeSdk.query.mockClear());
  const messages = fakeQuery(assistant([text("途中")]));
  fakeSdk.query.mockImplementationOnce(() => messages);
  const controller = new AbortController();
  const engine = createClaudeEngine(deps);

  const events: EngineEvent[] = [];
  for await (const event of engine.run(runInput(controller.signal))) {
    events.push(event);
    if (event.type === "text") {
      expect(messages.close.mock.calls.length).toBe(0);
      controller.abort();
    }
  }

  expect(messages.close.mock.calls.length).toBe(1);
  expect(events.map((event) => event.type)).toStrictEqual(["session", "text"]);
  expect(events[1].type === "text" && events[1].text).toBe("途中");
});

test("run: files が無ければ query の prompt は string で、あれば user message 1 件の AsyncIterable になる", async () => {
  onTestFinished(() => void fakeSdk.query.mockClear());
  const controller = new AbortController();
  const closed = () => {
    const messages = fakeQuery();
    messages.close();
    return messages;
  };
  fakeSdk.query.mockImplementationOnce(closed);
  await drain(createClaudeEngine(deps).run(runInput(controller.signal)));
  const plain = fakeSdk.query.mock.calls[0]![0] as {
    prompt: unknown;
  };
  expect(plain.prompt).toBe("こんにちは");

  fakeSdk.query.mockImplementationOnce(closed);
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(controller.signal),
      files: [],
    }),
  );
  const empty = fakeSdk.query.mock.calls[1]![0] as {
    prompt: unknown;
  };
  expect(empty.prompt).toBe("こんにちは");

  fakeSdk.query.mockImplementationOnce(closed);
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(controller.signal),
      files: [
        { mediaType: "application/pdf", data: "PPPP" },
        { mediaType: "image/png", data: "IIII" },
      ],
    }),
  );
  const { prompt } = fakeSdk.query.mock.calls[2]![0] as {
    prompt: AsyncIterable<unknown>;
  };
  expect(typeof prompt).not.toBe("string");
  const sent: unknown[] = [];
  for await (const message of prompt) {
    sent.push(message);
  }
  expect(sent).toStrictEqual([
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

test("run: synthetic が true なら、files が無くても isSynthetic 付きの user message 1 件の AsyncIterable になる", async () => {
  onTestFinished(() => void fakeSdk.query.mockClear());
  const controller = new AbortController();
  const closed = () => {
    const messages = fakeQuery();
    messages.close();
    return messages;
  };
  const sentOf = async (call: number) => {
    const { prompt } = fakeSdk.query.mock.calls[call]![0] as {
      prompt: AsyncIterable<unknown>;
    };
    expect(typeof prompt).not.toBe("string");
    const sent: unknown[] = [];
    for await (const message of prompt) {
      sent.push(message);
    }
    return sent;
  };

  fakeSdk.query.mockImplementationOnce(closed);
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(controller.signal),
      synthetic: true,
    }),
  );
  expect(await sentOf(0)).toStrictEqual([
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

  fakeSdk.query.mockImplementationOnce(closed);
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(controller.signal),
      files: [{ mediaType: "image/png", data: "IIII" }],
      synthetic: true,
    }),
  );
  expect(await sentOf(1)).toStrictEqual([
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

  fakeSdk.query.mockImplementationOnce(closed);
  await drain(
    createClaudeEngine(deps).run({
      ...runInput(controller.signal),
      synthetic: false,
    }),
  );
  const plain = fakeSdk.query.mock.calls[2]![0] as {
    prompt: unknown;
  };
  expect(plain.prompt).toBe("こんにちは");
});

test("run: 開始前に abort 済みなら、listener を足さずにすぐ messages.close() を呼ぶ", async () => {
  onTestFinished(() => void fakeSdk.query.mockClear());
  const messages = fakeQuery();
  fakeSdk.query.mockImplementationOnce(() => messages);
  const controller = new AbortController();
  controller.abort();
  const add = spyOn(controller.signal, "addEventListener");
  onTestFinished(() => add.mockRestore());

  const events = await drain(
    createClaudeEngine(deps).run(runInput(controller.signal)),
  );

  expect(events).toStrictEqual([]);
  expect(messages.close.mock.calls.length).toBe(1);
  expect(add.mock.calls.length).toBe(0);
});

test("run: 終わった後は abort の listener が外れ、abort しても messages.close() は呼ばれない", async () => {
  onTestFinished(() => void fakeSdk.query.mockClear());
  const messages = fakeQuery(result(success));
  // 列が自分で終わるように、最初から close 済みにする。
  messages.close();
  messages.close.mockClear();
  fakeSdk.query.mockImplementationOnce(() => messages);
  const controller = new AbortController();
  const add = spyOn(controller.signal, "addEventListener");
  onTestFinished(() => add.mockRestore());
  const remove = spyOn(controller.signal, "removeEventListener");
  onTestFinished(() => remove.mockRestore());

  await drain(createClaudeEngine(deps).run(runInput(controller.signal)));

  expect(add.mock.calls.length).toBe(1);
  expect(remove.mock.calls.length).toBe(1);
  expect(add.mock.calls[0]![0]).toBe("abort");
  expect(remove.mock.calls[0]![1]).toBe(add.mock.calls[0]![1]);
  controller.abort();
  expect(messages.close.mock.calls.length).toBe(0);
});

test("run: 列が失敗して終わっても abort の listener が外れる", async () => {
  onTestFinished(() => void fakeSdk.query.mockClear());
  const messages = fakeQuery(
    result({ subtype: "error_during_execution", errors: ["壊れた"] }),
  );
  messages.close();
  fakeSdk.query.mockImplementationOnce(() => messages);
  const controller = new AbortController();
  const remove = spyOn(controller.signal, "removeEventListener");
  onTestFinished(() => remove.mockRestore());

  await expect(
    drain(createClaudeEngine(deps).run(runInput(controller.signal))),
  ).rejects.toThrow(/error_during_execution/);

  expect(remove.mock.calls.length).toBe(1);
});

test("forget: session ID と cwd を deleteSession に渡し、失敗はそのまま throw する", async () => {
  onTestFinished(() => void fakeSdk.deleteSession.mockClear());
  const engine = createClaudeEngine(deps);

  await engine.forget("s9");
  expect(fakeSdk.deleteSession.mock.calls[0]!).toStrictEqual([
    "s9",
    { dir: "/work" },
  ]);

  const failure = new Error("delete failed");
  fakeSdk.deleteSession.mockImplementationOnce(async () => {
    throw failure;
  });
  const error = await engine.forget("s9").then(
    () => {
      throw new Error("例外が投げられなかった。");
    },
    (e: unknown) => e as Error,
  );
  expect(error.name).toBe(failure.name);
  expect(error.message).toBe(failure.message);
});

test("run: result が来たら debug で結果の要約を出し、SDK の message 1 件ごとには出さない", async () => {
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
  await drain(runEvents(messages, undefined, logger));
  expect(
    logger.lines.map((line) => [line.level, line.msg, line.context]),
  ).toStrictEqual([
    [
      "debug",
      "SDK の実行を始めた。",
      {
        "todaimori.engine.session.id": undefined,
        "todaimori.conversation.model": "m",
        "todaimori.input.file_count": 0,
      },
    ],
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
  ]);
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

  expect(events.length).toBe(3);
  const [first, second, created] = events;
  expect(first.type).toBe("delta");
  expect(second.type).toBe("delta");
  expect(created.type).toBe("text");
  expect(first.type === "delta" && first.text).toBe("宿まで");
  expect(second.type === "delta" && second.text).toBe("あと 40 km だ。");
  expect(typeof (created as { messageId: string }).messageId).toBe("string");
  expect((first as { messageId: string }).messageId).toBe(
    (created as { messageId: string }).messageId,
  );
  expect((second as { messageId: string }).messageId).toBe(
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
    expect(events.map((event) => event.type)).toStrictEqual([
      "delta",
      "delta",
      "text",
      "text",
    ]);
    const [a, b, textA, textB] = ids(events);
    expect(a).not.toBe(b);
    expect(textA).toBe(a);
    expect(textB).toBe(b);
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

  expect(events).toStrictEqual([
    { type: "delta", messageId: "<id>", text: "本体の断片" },
  ]);
});

test("stream_event が無ければ、text だけを今までどおり出す", async () => {
  const events = await collect(
    stream(assistant([text("文")]), result(success)),
    "s1",
  );

  expect(events).toStrictEqual([
    { type: "text", messageId: "<id>", text: "文" },
  ]);
});

test("run: includePartialMessages を true にする", async () => {
  const options = await queryOptions({ config: baseConfig });

  expect(options.includePartialMessages).toBe(true);
});
