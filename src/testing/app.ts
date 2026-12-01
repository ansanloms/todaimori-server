import assert from "node:assert/strict";
import { createApp } from "../app.ts";
import {
  createConversations,
  conversationRecordSchema,
} from "../conversations/conversations.ts";
import type { Engine, EngineEvent } from "../engine/engine.ts";
import { createEventStreams } from "../routes/events.ts";
import { createEventHub } from "../events/events.ts";
import type { EventHub } from "../events/events.ts";
import type { Scheduler } from "../schemas/Scheduler.ts";
import { schedulerSchema } from "../schemas/Scheduler.ts";
import { createCollection } from "../store/collection.ts";
import type { Scheduling } from "../scheduling/scheduling.ts";
import { openDatabase } from "../store/database.ts";

export const scheduler: Scheduler = {
  id: "discord:morning-brief",
  input: "今日の予定を教えてほしい。",
  schedule: "0 8 * * *",
  once: false,
};

// answerTimeoutMs は承認と質問の期限。既定は、テストの間に切れない長さにする。
export function setup(answerTimeoutMs = 60_000) {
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
  // script があれば、それが実行の中身になる。run の input から ask.approval・ask.question を呼べる。
  const gate: { wait?: Promise<void> } = {};
  const script: {
    run?: (input: Parameters<Engine["run"]>[0]) => AsyncIterable<EngineEvent>;
  } = {};
  const engine: Engine = {
    run(input) {
      return script.run === undefined ? echo(input) : script.run(input);
    },
    forget: async () => {},
  };
  async function* echo({
    text,
    signal,
  }: Parameters<Engine["run"]>[0]): AsyncGenerator<EngineEvent> {
    // 中断されたら、gate を待たずに列を終える。
    const aborted = new Promise((resolve) =>
      signal.addEventListener("abort", resolve, { once: true }),
    );
    await Promise.race([gate.wait, aborted]);
    if (signal.aborted) {
      return;
    }
    yield { type: "text", text: `echo: ${text}` };
  }
  const conversationStore = createCollection(
    db,
    "conversations",
    conversationRecordSchema,
  );
  const streams = createEventStreams();
  const conversations = createConversations({
    store: conversationStore,
    events,
    engine,
    answerTimeoutMs,
  });
  return {
    app: createApp({ schedulers, events, scheduling, conversations, streams }),
    streams,
    schedulers,
    gate,
    script,
    conversations,
    events,
    calls,
    subscriptions: () => subscriptions,
  };
}

export async function assertProblem(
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

export const INVALID_ID =
  "id は英数字で始まり、英数字と . _ : - だけを含む 128 文字以内の文字列で指定する。";

// SSE の body から、空行 (\n\n) で終わる 1 件分のチャンクまで読む。
export async function readEvent(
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

export async function connect(app: ReturnType<typeof createApp>) {
  const res = await app.request("/events");
  assert.ok(res.body);
  return { res, reader: res.body.getReader() };
}

export function trigger(app: ReturnType<typeof createApp>, id: string) {
  return app.request(`/schedulers/${id}/trigger`, { method: "POST" });
}

export const TRIGGERED = `data: ${JSON.stringify({
  type: "scheduler.triggered",
  scheduler,
  trigger: "manual",
})}\n\n`;

export const config = { model: "haiku", effort: "low" };

export function putConversation(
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

export function postInput(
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
export function jsonEvents(reader: ReadableStreamDefaultReader<Uint8Array>) {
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
