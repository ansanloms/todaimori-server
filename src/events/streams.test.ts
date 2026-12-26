import assert from "node:assert/strict";
import { jest, onTestFinished, test } from "bun:test";
import {
  config,
  connect,
  jsonEvents,
  scheduler,
  setup,
} from "../testing/app.ts";
import { recordingLogger } from "../testing/logger.ts";
import { createEventStreams } from "./streams.ts";

test("EventStreams.closeAll は流したイベントを読ませてから接続を閉じ、購読を外す", async () => {
  const { app, events, streams, subscriptions } = setup();
  const a = await connect(app);
  const b = await connect(app);
  const nextA = jsonEvents(a.reader);
  const nextB = jsonEvents(b.reader);
  const conversation = { id: "chat:1", config };
  // 再現が終わって、流す状態になるまで待つ。
  events.publish({ type: "conversation.updated", conversation });
  assert.equal((await nextA()).type, "conversation.updated");
  assert.equal((await nextB()).type, "conversation.updated");
  events.publish({ type: "conversation.idle", conversation });
  events.publish({ type: "conversation.running", conversation });

  // 流し切りは client が読むまで終わらないので、読みながら待つ。
  const closing = streams.closeAll();

  for (const next of [nextA, nextB]) {
    assert.equal((await next()).type, "conversation.idle");
    assert.equal((await next()).type, "conversation.running");
  }
  for (const { reader } of [a, b]) {
    assert.equal((await reader.read()).done, true);
  }
  await closing;
  assert.equal(subscriptions(), 0);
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

  assert.equal((await reader.read()).done, true);
  assert.equal(subscriptions(), 0);
});

test("EventStreams.closeAll は読まない接続が居ても、上限で打ち切って終わり、購読を外す", async () => {
  // 上限を短くした一覧を使う。
  const { app, events, streams, subscriptions, logger } = setup(undefined, {
    closeTimeoutMs: 50,
  });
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
  assert.equal(subscriptions(), 1);

  await streams.closeAll();

  assert.equal(subscriptions(), 0);
  assert.deepEqual(
    logger.linesOf("warn").map((line) => [line.msg, line.context]),
    [
      [
        "上限内に閉じなかったので SSE の接続を打ち切った。",
        { "todaimori.subscription.close_timeout_ms": 50 },
      ],
    ],
  );
  assert.equal(
    logger.linesOf("info").at(-1)?.context["todaimori.subscription.count"],
    1,
  );
  // 打ち切られた接続は、既に流れた分を読むと終端に達する。
  for (;;) {
    const { done } = await reader.read();
    if (done) {
      break;
    }
  }
});

test("EventStreams.closeAll は close が失敗した接続が在っても終わり、理由を出力し、ほかの接続は閉じる", async () => {
  const logger = recordingLogger();
  const streams = createEventStreams({ logger });
  const closed: string[] = [];
  const failure = new Error("close 失敗");
  streams.register(
    () => Promise.reject(failure),
    () => {},
  );
  streams.register(
    () => {
      closed.push("ok");
      return Promise.resolve();
    },
    () => {},
  );

  await streams.closeAll();

  assert.deepEqual(closed, ["ok"]);
  assert.equal(logger.errors().length, 1);
  assert.equal(logger.errors()[0]?.msg, "SSE の接続を閉じる処理に失敗した。");
  assert.equal(logger.errors()[0]?.context.err, failure);
});

test("EventStreams.closeAll は closeTimeoutMs を省くと、既定の 5000ms が過ぎたら abort する", async () => {
  jest.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => void jest.useRealTimers());
  const streams = createEventStreams({ logger: recordingLogger() });
  let aborted = false;
  streams.register(
    () => new Promise<void>(() => {}),
    () => {
      aborted = true;
    },
  );

  const closing = streams.closeAll();
  await new Promise((resolve) => setImmediate(resolve));
  jest.advanceTimersByTime(4_999);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(aborted, false);

  jest.advanceTimersByTime(1);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(aborted, true);
  await closing;
});

test("EventStreams.closeAll は closeTimeoutMs の指定で、その時間が過ぎたら abort する", async () => {
  jest.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => void jest.useRealTimers());
  const streams = createEventStreams({
    closeTimeoutMs: 10,
    logger: recordingLogger(),
  });
  let aborted = false;
  streams.register(
    () => new Promise<void>(() => {}),
    () => {
      aborted = true;
    },
  );

  const closing = streams.closeAll();
  await new Promise((resolve) => setImmediate(resolve));
  jest.advanceTimersByTime(9);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(aborted, false);

  jest.advanceTimersByTime(1);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(aborted, true);
  await closing;
});

test("EventStreams.closeAll は上限を超えた接続の abort が投げても終わり、理由を出力する", async () => {
  const logger = recordingLogger();
  const streams = createEventStreams({ closeTimeoutMs: 10, logger });
  const failure = new Error("abort 失敗");
  streams.register(
    () => new Promise<void>(() => {}),
    () => {
      throw failure;
    },
  );

  await streams.closeAll();

  assert.equal(logger.errors().length, 1);
  assert.equal(logger.errors()[0]?.msg, "SSE の接続を閉じる処理に失敗した。");
  assert.equal(logger.errors()[0]?.context.err, failure);
});

test("EventStreams.closeAll は close が同期に投げる接続が在っても終わり、理由を出力する", async () => {
  const logger = recordingLogger();
  const streams = createEventStreams({ logger });
  const failure = new Error("close 同期失敗");
  streams.register(
    () => {
      throw failure;
    },
    () => {},
  );

  await streams.closeAll();

  assert.equal(logger.errors().length, 1);
  assert.equal(logger.errors()[0]?.msg, "SSE の接続を閉じる処理に失敗した。");
  assert.equal(logger.errors()[0]?.context.err, failure);
});

test("EventStreams.closeAll は上限を超えて abort された後に close が失敗したら、理由を 1 回出力する", async () => {
  const logger = recordingLogger();
  const streams = createEventStreams({ closeTimeoutMs: 10, logger });
  const failure = new Error("遅れた close 失敗");
  let fail: (err: Error) => void = () => {};
  let aborted = false;
  streams.register(
    () =>
      new Promise<void>((_, reject) => {
        fail = reject;
      }),
    () => {
      aborted = true;
    },
  );

  await streams.closeAll();
  assert.equal(aborted, true);
  assert.equal(logger.errors().length, 0);
  fail(failure);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(logger.errors().length, 1);
  assert.equal(
    logger.errors()[0]?.msg,
    "SSE の接続を閉じる処理が、上限を超えた後に失敗した。",
  );
  assert.equal(logger.errors()[0]?.context.err, failure);
});

test("EventStreams.closeAll は上限内に close が失敗したら、理由を 1 回だけ出力する", async () => {
  const logger = recordingLogger();
  const streams = createEventStreams({ closeTimeoutMs: 50, logger });
  const failure = new Error("上限内の close 失敗");
  streams.register(
    () => Promise.reject(failure),
    () => {},
  );

  await streams.closeAll();
  // 上限を過ぎるまで待っても、二重に出ない。
  await new Promise((resolve) => setTimeout(resolve, 100));

  assert.equal(logger.errors().length, 1);
  assert.equal(logger.errors()[0]?.msg, "SSE の接続を閉じる処理に失敗した。");
  assert.equal(logger.errors()[0]?.context.err, failure);
});

test("EventStreams.register は closeAll の後に来た接続の close が失敗したら、理由を出力する", async () => {
  const logger = recordingLogger();
  const streams = createEventStreams({ logger });
  const failure = new Error("close 失敗");
  await streams.closeAll();

  streams.register(
    () => Promise.reject(failure),
    () => {},
  );
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(logger.errors().length, 1);
  assert.equal(
    logger.errors()[0]?.msg,
    "server を止める間に来た SSE の接続を閉じる処理に失敗した。",
  );
  assert.equal(logger.errors()[0]?.context.err, failure);
});
