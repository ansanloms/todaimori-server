import assert from "node:assert/strict";
import { test } from "node:test";
import {
  config,
  connect,
  jsonEvents,
  scheduler,
  setup,
} from "../testing/app.ts";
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
  const { app, events, streams, subscriptions } = setup(
    undefined,
    createEventStreams({ closeTimeoutMs: 50 }),
  );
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
  // 打ち切られた接続は、既に流れた分を読むと終端に達する。
  for (;;) {
    const { done } = await reader.read();
    if (done) {
      break;
    }
  }
});
