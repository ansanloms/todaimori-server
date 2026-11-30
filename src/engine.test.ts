import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { buildQueryOptions, exitOf, toEngineEvents } from "./engine.ts";
import type { EngineEvent } from "./engine.ts";
import type { ConversationConfig } from "./schemas/ConversationConfig.ts";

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

async function collect(
  messages: AsyncIterable<SDKMessage>,
  previousSessionId?: string,
): Promise<EngineEvent[]> {
  const events: EngineEvent[] = [];
  for await (const event of toEngineEvents(messages, previousSessionId)) {
    events.push(event);
  }
  return events;
}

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
    { type: "text", text: "こんにちは" },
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
    { type: "text", text: "1 つ目" },
    { type: "text", text: "2 つ目" },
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
    { type: "text", text: "調べる。" },
    { type: "text", text: "読んだ。" },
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

  assert.deepEqual(events, [{ type: "text", text: "本体の文" }]);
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

  assert.deepEqual(events, [{ type: "text", text: "本体の文" }]);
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
  assert.deepEqual(events, [{ type: "text", text: "後の文" }]);
});

test("is_error が true の success も失敗にする", async () => {
  await assert.rejects(
    collect(
      stream(
        result({ subtype: "success", is_error: true, result: "API error" }),
      ),
      "s1",
    ),
    /API error/,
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

const deps = { cwd: "/work", configDir: "/conf" };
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
  assert.deepEqual(options.settingSources, ["user"]);
  assert.equal(options.permissionMode, "default");
  assert.equal(options.env?.CLAUDE_CONFIG_DIR, "/conf");
  const [key, value] = Object.entries(process.env).find(
    ([, v]) => v !== undefined,
  )!;
  assert.equal(options.env?.[key], value);
  assert.equal("canUseTool" in options, false);
});

// 解けたかどうかを、次の macrotask まで待って確かめる。
async function settled(promise: Promise<void>): Promise<boolean> {
  let done = false;
  void promise.then(() => {
    done = true;
  });
  await new Promise((resolve) => setImmediate(resolve));
  return done;
}

function fakeChild(pid?: number) {
  return Object.assign(new EventEmitter(), { pid });
}

test("exitOf: exit で解ける", async () => {
  const child = fakeChild(1);
  const p = exitOf(child);
  assert.equal(await settled(p), false);
  child.emit("exit");
  assert.equal(await settled(p), true);
});

test("exitOf: pid が在る子の error では解けず、その後の exit で解ける", async () => {
  const child = fakeChild(1);
  const p = exitOf(child);
  child.emit("error", new Error("abort"));
  assert.equal(await settled(p), false);
  child.emit("exit");
  assert.equal(await settled(p), true);
});

test("exitOf: pid が無い子の error で解ける", async () => {
  const child = fakeChild();
  const p = exitOf(child);
  child.emit("error", new Error("spawn failed"));
  assert.equal(await settled(p), true);
});
