import { expect } from "bun:test";
import { connect as tcpConnect } from "node:net";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { serve } from "@hono/node-server";
import { createApp } from "../app.ts";
import {
  createConversations,
  conversationRecordSchema,
} from "../conversations/conversations.ts";
import type { Engine, EngineEvent } from "../engine/engine.ts";
import { recordingLogger } from "./logger.ts";
import type { LogLevel } from "../logLevel.ts";
import { createEventStreams } from "../events/streams.ts";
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
// streams は SSE の接続の一覧で、返す logger で作る。closeTimeoutMs で上限を変えられる (既定は streams の既定値)。
export function setup(
  answerTimeoutMs = 60_000,
  streamOptions: { closeTimeoutMs?: number } = {},
  // logger の水準の下限。既定は、全部覚える DEBUG。
  logLevel: LogLevel = "DEBUG",
) {
  const logger = recordingLogger(logLevel);
  const streams = createEventStreams({ ...streamOptions, logger });
  const db = openDatabase(":memory:");
  const schedulers = createCollection(db, "schedulers", schedulerSchema);
  const hub = createEventHub({ logger });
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
  // engine に届いた入力。test が text・files を読む。
  const runs: Parameters<Engine["run"]>[0][] = [];
  const engine: Engine = {
    run(input) {
      runs.push(input);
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
    yield { type: "text", messageId: "m1", text: `echo: ${text}` };
  }
  const conversationStore = createCollection(
    db,
    "conversations",
    conversationRecordSchema,
  );
  const conversations = createConversations({
    store: conversationStore,
    events,
    engine,
    answerTimeoutMs,
    logger,
  });
  return {
    app: createApp({
      schedulers,
      events,
      scheduling,
      conversations,
      streams,
      logger,
    }),
    streams,
    logger,
    schedulers,
    gate,
    script,
    runs,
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
  expect(res.status).toBe(status);
  expect(res.headers.get("content-type") ?? "").toMatch(
    /^application\/problem\+json/,
  );
  expect(await res.json()).toStrictEqual({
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
  reader: Pick<ReadableStreamDefaultReader<Uint8Array>, "read">,
  decoder = new TextDecoder(),
): Promise<string> {
  let text = "";
  while (!text.endsWith("\n\n")) {
    const { done, value } = await reader.read();
    expect(done).toBe(false);
    text += decoder.decode(value, { stream: true });
  }
  return text;
}

export async function connect(app: ReturnType<typeof createApp>) {
  const res = await app.request("/events");
  expect(res.body).toBeTruthy();
  return { res, reader: res.body!.getReader() };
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

// JSON (body が文字列ならそのまま) を送る。
export function sendJson(
  app: ReturnType<typeof createApp>,
  method: string,
  path: string,
  body: unknown,
  init: RequestInit = {},
) {
  return app.request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
    ...init,
  });
}

export function putConversation(
  app: ReturnType<typeof createApp>,
  id: string,
  body: unknown,
) {
  return sendJson(app, "PUT", `/conversations/${id}`, body);
}

export function postInput(
  app: ReturnType<typeof createApp>,
  id: string,
  body: unknown,
) {
  return sendJson(app, "POST", `/conversations/${id}/inputs`, body);
}

export function postMessage(
  app: ReturnType<typeof createApp>,
  id: string,
  body: unknown,
) {
  return sendJson(app, "POST", `/conversations/${id}/messages`, body);
}

// 条件が満たされるまで、event loop を回して待つ。1000 回まわし、かつ 1 秒経ったら打ち切る。
// 回数だけだと、速い runtime では短い期限が切れる前に回り切る。
export async function until(
  condition: () => boolean,
  message = "条件が満ちなかった。",
): Promise<void> {
  const deadline = performance.now() + 1000;
  for (
    let i = 0;
    !condition() && (i < 1000 || performance.now() < deadline);
    i += 1
  ) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  expect(condition(), message).toBeTruthy();
}

// 一覧 (path) が n 件以上になるまで GET を取り直し、その items を返す。
export async function itemsOf<T>(
  app: ReturnType<typeof createApp>,
  path: string,
  n: number,
  message: string,
): Promise<T[]> {
  for (let i = 0; i < 1000; i += 1) {
    const { items } = (await (await app.request(path)).json()) as {
      items: T[];
    };
    if (items.length >= n) {
      return items;
    }
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error(message);
}

// 1 件ずつ JSON に読む。1 回の read に複数件が入っても取りこぼさない。
export function jsonEvents(
  reader: Pick<ReadableStreamDefaultReader<Uint8Array>, "read">,
) {
  const decoder = new TextDecoder();
  let rest = "";
  return async () => {
    while (!rest.includes("\n\n")) {
      const { done, value } = await reader.read();
      expect(done).toBe(false);
      rest += decoder.decode(value, { stream: true });
    }
    const end = rest.indexOf("\n\n");
    const chunk = rest.slice(0, end);
    rest = rest.slice(end + 2);
    return JSON.parse(chunk.replace(/^data: /, ""));
  };
}

// 実際の node の server を立て、/events に繋いだ後に読むのを止めた client を作る。
// server は port 0 で待ち受ける。dispose で server と socket を必ず閉じる。
export async function listenWithStalledClient(
  streamOptions: { closeTimeoutMs?: number } = {},
) {
  const ctx = setup(undefined, streamOptions);
  const server = serve({
    fetch: ctx.app.fetch,
    port: 0,
    hostname: "127.0.0.1",
  });
  const responses: ServerResponse[] = [];
  server.on("request", (_req: IncomingMessage, res: ServerResponse) =>
    responses.push(res),
  );
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  const socket = tcpConnect(port, "127.0.0.1");
  socket.on("error", () => {});
  // 読んだ分を溜める。resume の後に届いた分も含む。
  const received = { text: "" };
  socket.setEncoding("latin1");
  socket.on("data", (chunk: string) => {
    received.text += chunk;
    // chunked の終端まで読んだら、curl 等と同じく client から閉じる。
    if (received.text.endsWith("0\r\n\r\n")) {
      socket.end();
    }
  });
  await new Promise((resolve) => socket.once("connect", resolve));
  socket.write("GET /events HTTP/1.1\r\nHost: x\r\n\r\n");
  await new Promise((resolve) => socket.once("data", resolve));
  // 読むのを止める。server が書いた分は socket の buffer に溜まる。
  socket.pause();
  const dispose = () => {
    socket.destroy();
    server.close();
    if ("closeAllConnections" in server) {
      server.closeAllConnections();
    }
  };
  // server の応答が、書き込みの drain 待ちか。client が読まず、buffer が詰まっている状態を表す。
  // Bun では socket の writableNeedDrain が立たないので、応答の方を見る。
  const isStalled = () => responses.some((res) => res.writableNeedDrain);
  // server.close の callback が、ms の間に走るか。
  const closesWithin = async (ms: number) => {
    const closed = new Promise<void>((resolve) =>
      server.close(() => resolve()),
    );
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<string>((resolve) => {
      timer = setTimeout(() => resolve("pending"), ms);
    });
    try {
      return await Promise.race([closed.then(() => "closed"), timeout]);
    } finally {
      clearTimeout(timer);
    }
  };
  return { ...ctx, server, socket, received, dispose, closesWithin, isStalled };
}
