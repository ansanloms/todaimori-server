import assert from "node:assert/strict";
import { test } from "node:test";
import type { EngineEvent } from "../engine/engine.ts";
import {
  TRIGGERED,
  config,
  connect,
  jsonEvents,
  listenWithStalledClient,
  postInput,
  putConversation,
  readEvent,
  scheduler,
  setup,
  trigger,
} from "../testing/app.ts";
import { MAX_PENDING_WRITES, createEventStreams } from "./events.ts";

test("GET /events は 200 と text/event-stream を返す", async () => {
  const { app } = setup();
  const { res, reader } = await connect(app);

  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /^text\/event-stream/);

  await reader.cancel();
});

test("HEAD /events は 200 と text/event-stream を返し、購読も timer も残さない", async (t) => {
  const setIntervalMock = t.mock.method(globalThis, "setInterval");
  const { app, subscriptions } = setup();

  const res = await app.request("/events", { method: "HEAD" });

  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /^text\/event-stream/);
  assert.equal(await res.text(), "");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(subscriptions(), 0);
  assert.equal(setIntervalMock.mock.callCount(), 0);
});

test("15 秒経つと keep-alive のコメント行が届く", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const { app } = setup();
  const { reader } = await connect(app);

  const received = readEvent(reader);
  t.mock.timers.tick(15000);

  assert.equal(await received, ": keep-alive\n\n");

  await reader.cancel();
});

test("切断すると keep-alive の timer を止める", async (t) => {
  const clearIntervalMock = t.mock.method(globalThis, "clearInterval");
  const { app } = setup();
  const { reader } = await connect(app);
  assert.equal(clearIntervalMock.mock.callCount(), 0);

  await reader.cancel();
  // onAbort の処理が回るのを待つ。
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(clearIntervalMock.mock.callCount(), 1);
});

test("切断すると購読が外れ、残った接続には発火が届く", async () => {
  const { app, schedulers, subscriptions } = setup();
  await schedulers.put(scheduler.id, scheduler);
  const a = await connect(app);
  const b = await connect(app);
  assert.equal(subscriptions(), 2);

  await a.reader.cancel();
  // onAbort の処理が回るのを待つ。
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(subscriptions(), 1);

  const receivedB = readEvent(b.reader);
  assert.equal((await trigger(app, scheduler.id)).status, 204);
  assert.equal(await receivedB, TRIGGERED);
  // 切断した側の reader は閉じている。
  assert.deepEqual(await a.reader.read(), { done: true, value: undefined });

  await b.reader.cancel();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(subscriptions(), 0);
});

test("GET /events は接続直後に、実行中の会話の conversation.running を流す", async () => {
  const { app, gate } = setup();
  let open!: () => void;
  gate.wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  await putConversation(app, "chat:1", { config });
  await putConversation(app, "chat:2", { config });
  await postInput(app, "chat:1", { text: "こんにちは" });

  const { reader } = await connect(app);
  const next = jsonEvents(reader);

  assert.deepEqual(await next(), {
    type: "conversation.running",
    conversation: { id: "chat:1", config },
  });
  // 再現の後の出来事は、再現の後に流れる。
  open();
  const created = await next();
  assert.equal(created.type, "message.created");
  assert.equal((await next()).type, "conversation.idle");
  await reader.cancel();
});

test("GET /events は接続直後に、待っている承認と質問の requested を流し、答え待ちの会話の conversation.running は流さない", async () => {
  const { app, script } = setup();
  script.run = async function* (call) {
    const aborted = new Promise((resolve) =>
      call.signal.addEventListener("abort", resolve, { once: true }),
    );
    if (call.text === "ask") {
      await Promise.race([
        Promise.all([
          call.ask.approval({ toolName: "Bash", input: {}, rules: ["Bash"] }),
          call.ask.question({
            questions: [
              {
                question: "q",
                header: "h",
                options: [
                  { label: "a", description: "" },
                  { label: "b", description: "" },
                ],
                multiSelect: false,
              },
            ],
          }),
        ]),
        aborted,
      ]);
    } else {
      await aborted;
    }
    yield* [] as EngineEvent[];
  };
  await putConversation(app, "chat:1", { config });
  await putConversation(app, "chat:2", { config });
  await postInput(app, "chat:1", { text: "ask" });
  await postInput(app, "chat:2", { text: "run" });
  const [approvals, questions] = [[], []] as unknown[][];
  for (
    let i = 0;
    i < 1000 && (approvals.length < 1 || questions.length < 1);
    i += 1
  ) {
    approvals.splice(
      0,
      1,
      ...(
        (await (await app.request("/approvals")).json()) as { items: unknown[] }
      ).items,
    );
    questions.splice(
      0,
      1,
      ...(
        (await (await app.request("/questions")).json()) as { items: unknown[] }
      ).items,
    );
    await new Promise((resolve) => setImmediate(resolve));
  }

  const { reader } = await connect(app);
  const next = jsonEvents(reader);
  const replayed = [await next(), await next(), await next()];

  assert.deepEqual(replayed.map((event) => event.type).sort(), [
    "approval.requested",
    "conversation.running",
    "question.requested",
  ]);
  const running = replayed.find(
    (event) => event.type === "conversation.running",
  );
  assert.equal(running.conversation.id, "chat:2");
  assert.deepEqual(
    replayed.find((event) => event.type === "approval.requested").approval,
    approvals[0],
  );
  assert.deepEqual(
    replayed.find((event) => event.type === "question.requested").question,
    questions[0],
  );
  await reader.cancel();
});

test("読まない接続に上限を超えて流すと、購読が外れ、reader は終端に達する", async () => {
  const { app, events, subscriptions } = setup();
  const { reader } = await connect(app);
  assert.equal(subscriptions(), 1);

  for (let i = 0; i <= MAX_PENDING_WRITES + 1; i += 1) {
    events.publish({
      type: "scheduler.triggered",
      scheduler,
      trigger: "manual",
    });
  }
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(subscriptions(), 0);

  // 既に流れた分を読むと、終端に達する。溜まっていた残りは届かない。
  for (;;) {
    const { done } = await reader.read();
    if (done) {
      break;
    }
  }
});

test("読む接続は、上限を超える件数を流しても切れない", async () => {
  const { app, events, subscriptions } = setup();
  const { reader } = await connect(app);

  for (let i = 0; i < MAX_PENDING_WRITES * 2; i += 1) {
    const received = readEvent(reader);
    events.publish({
      type: "scheduler.triggered",
      scheduler,
      trigger: "manual",
    });
    assert.equal(await received, TRIGGERED);
  }
  assert.equal(subscriptions(), 1);

  await reader.cancel();
});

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

// 実 server のテストで、socket を詰まらせるための event の大きさと件数。
const FILL_BYTES = 500_000;
const FILL_COUNT = 16;

test("実際の server でも、読まずに buffer を埋めた client が居て、closeAll の後に server.close が上限内に終わる", async (t) => {
  const closeTimeoutMs = 200;
  const { events, streams, dispose, closesWithin, isStalled } =
    await listenWithStalledClient(createEventStreams({ closeTimeoutMs }));
  try {
    // socket の buffer に収まらない量を流し、closeAll の時点で stream の未送信を残す。
    const big = { ...scheduler, input: "x".repeat(FILL_BYTES) };
    for (let i = 0; i < FILL_COUNT; i += 1) {
      events.publish({
        type: "scheduler.triggered",
        scheduler: big,
        trigger: "manual",
      });
    }

    for (let i = 0; i < 5; i += 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    // 前提。server の応答が drain 待ちで、socket が詰まっている。詰まらない host では飛ばす。
    if (!isStalled()) {
      t.skip("socket が詰まらない host のため、前提を満たせない");
      return;
    }

    // 前提として、close が上限まで掛かった (上限の経路を通った) ことを確かめる。
    const started = Date.now();
    await streams.closeAll();
    assert.ok(Date.now() - started >= closeTimeoutMs - 10);

    assert.equal(await closesWithin(2_000), "closed");
  } finally {
    dispose();
  }
});

test("実際の server で、読まない client の未送信が上限を超えて切られた後も、closeAll と server.close が終わる", async () => {
  const { events, streams, subscriptions, dispose, closesWithin } =
    await listenWithStalledClient(createEventStreams({ closeTimeoutMs: 200 }));
  try {
    // 先に大きい event で socket を詰まらせ、node の応答が drain を待つ状態にする。
    // これが無いと、上限を超えて abort しただけで応答が終わり、socket を破棄する処理を入れなくても通ってしまう。
    const big = { ...scheduler, input: "x".repeat(FILL_BYTES) };
    for (let i = 0; i < FILL_COUNT; i += 1) {
      events.publish({
        type: "scheduler.triggered",
        scheduler: big,
        trigger: "manual",
      });
      await new Promise((resolve) => setImmediate(resolve));
    }
    for (let i = 0; i <= MAX_PENDING_WRITES + 1; i += 1) {
      events.publish({
        type: "scheduler.triggered",
        scheduler,
        trigger: "manual",
      });
    }
    // 上限を超えて切られると、購読が外れる。
    assert.equal(subscriptions(), 0);

    await streams.closeAll();

    assert.equal(await closesWithin(2_000), "closed");
  } finally {
    dispose();
  }
});
