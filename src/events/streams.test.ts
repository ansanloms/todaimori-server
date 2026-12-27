import { jest, onTestFinished, test, expect } from "bun:test";
import {
  config,
  connect,
  jsonEvents,
  scheduler,
  setup,
} from "../testing/app.ts";
import { recordingLogger } from "../testing/logger.ts";
import { createEventStreams } from "./streams.ts";
import { tick } from "../testing/tick.ts";

test("EventStreams.closeAll は流したイベントを読ませてから接続を閉じ、購読を外す", async () => {
  const { app, events, streams, subscriptions } = setup();
  const a = await connect(app);
  const b = await connect(app);
  const nextA = jsonEvents(a.reader);
  const nextB = jsonEvents(b.reader);
  const conversation = { id: "chat:1", config };
  // 再現が終わって、流す状態になるまで待つ。
  events.publish({ type: "conversation.updated", conversation });
  expect((await nextA()).type).toBe("conversation.updated");
  expect((await nextB()).type).toBe("conversation.updated");
  events.publish({ type: "conversation.idle", conversation });
  events.publish({ type: "conversation.running", conversation });

  // 流し切りは client が読むまで終わらないので、読みながら待つ。
  const closing = streams.closeAll();

  for (const next of [nextA, nextB]) {
    expect((await next()).type).toBe("conversation.idle");
    expect((await next()).type).toBe("conversation.running");
  }
  for (const { reader } of [a, b]) {
    expect((await reader.read()).done).toBe(true);
  }
  await closing;
  expect(subscriptions()).toBe(0);
});

test("EventStreams.closeAll は接続が無ければすぐ解決する", async () => {
  const { streams } = setup();

  await streams.closeAll();
});

test("EventStreams.closeAll の後に繋いだ接続は、その場で閉じられ、購読が外れる", async () => {
  const { app, streams, subscriptions } = setup();
  await streams.closeAll();
  // 2 回呼んでも壊れない。
  await streams.closeAll();

  const { reader } = await connect(app);

  expect((await reader.read()).done).toBe(true);
  expect(subscriptions()).toBe(0);
});

test("EventStreams.closeAll は読まない接続が居る間は終わらず、読まれたら終わる", async () => {
  const { app, events, streams, subscriptions, logger } = setup();
  // 繋いだまま読まない。流し切りも close も、読まれるまで終わらない。
  const { reader } = await connect(app);
  events.publish({
    type: "scheduler.triggered",
    scheduler,
    trigger: "manual",
  });
  events.publish({
    type: "scheduler.triggered",
    scheduler,
    trigger: "manual",
  });
  expect(subscriptions()).toBe(1);

  let closed = false;
  const closing = streams.closeAll().then(() => {
    closed = true;
  });
  await tick();
  // 購読は、流し切りを待たずに外れる。
  expect(subscriptions()).toBe(0);
  expect(closed).toBe(false);

  for (;;) {
    const { done } = await reader.read();
    if (done) {
      break;
    }
  }
  await closing;
  expect(
    logger.linesOf("info").at(-1)?.context["todaimori.subscription.count"],
  ).toBe(1);
});

test("EventStreams.closeAll は接続ごとの上限を持たず、close が終わるまで待つ", async () => {
  jest.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => void jest.useRealTimers());
  const streams = createEventStreams({ logger: recordingLogger() });
  const gate = Promise.withResolvers<void>();
  streams.register(() => gate.promise);

  let closed = false;
  const closing = streams.closeAll().then(() => {
    closed = true;
  });
  await tick();
  jest.advanceTimersByTime(60_000);
  await tick();
  expect(closed).toBe(false);

  gate.resolve();
  await closing;
});

test("EventStreams.closeAll は close が失敗した接続が在っても終わり、理由を出力し、ほかの接続は閉じる", async () => {
  const logger = recordingLogger();
  const streams = createEventStreams({ logger });
  const closed: string[] = [];
  const failure = new Error("close 失敗");
  streams.register(() => Promise.reject(failure));
  streams.register(() => {
    closed.push("ok");
    return Promise.resolve();
  });

  await streams.closeAll();

  expect(closed).toStrictEqual(["ok"]);
  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0]?.msg).toBe("SSE の接続を閉じる処理に失敗した。");
  expect(logger.errors()[0]?.context.err).toBe(failure);
});

test("EventStreams.closeAll は close が同期に投げる接続が在っても終わり、理由を出力する", async () => {
  const logger = recordingLogger();
  const streams = createEventStreams({ logger });
  const failure = new Error("close 同期失敗");
  streams.register(() => {
    throw failure;
  });

  await streams.closeAll();

  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0]?.msg).toBe("SSE の接続を閉じる処理に失敗した。");
  expect(logger.errors()[0]?.context.err).toBe(failure);
});

test("EventStreams.register は closeAll の後に来た接続の close が失敗したら、理由を出力する", async () => {
  const logger = recordingLogger();
  const streams = createEventStreams({ logger });
  const failure = new Error("close 失敗");
  await streams.closeAll();

  streams.register(() => Promise.reject(failure));
  await tick();

  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0]?.msg).toBe(
    "server を止める間に来た SSE の接続を閉じる処理に失敗した。",
  );
  expect(logger.errors()[0]?.context.err).toBe(failure);
});
