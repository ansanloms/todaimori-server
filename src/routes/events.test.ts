import { jest, onTestFinished, spyOn, test, expect } from "bun:test";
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
  until,
} from "../testing/app.ts";
import { MAX_PENDING_WRITES } from "./events.ts";

test("GET /events は 200 と text/event-stream を返す", async () => {
  const { app } = setup();
  const { res, reader } = await connect(app);

  expect(res.status).toBe(200);
  expect(res.headers.get("content-type") ?? "").toMatch(/^text\/event-stream/);

  await reader.cancel();
});

test("GET /events は接続で 1 行、切断で 1 行を info で出し、切断の行は 1 回だけ出る", async () => {
  const { app, logger } = setup();
  const { reader } = await connect(app);

  // debug の行 (再現) は数えない。
  expect(logger.linesOf("info").length).toBe(1);
  expect(logger.linesOf("info")[0]?.msg).toBe("要求を処理した。");
  expect(logger.linesOf("info")[0]?.context["url.path"]).toBe("/events");
  expect(logger.linesOf("info")[0]?.context["http.response.status_code"]).toBe(
    200,
  );

  await reader.cancel();
  // abort の通知を待つ。
  await until(() => logger.linesOf("info").length >= 2);
  // 二重に出ないことを、少し回してから確かめる。
  for (let i = 0; i < 5; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }

  expect(logger.linesOf("info").length).toBe(2);
  const line = logger.linesOf("info")[1];
  expect(line?.msg).toBe("イベントの購読が切れた。");
  expect(line?.context["url.path"]).toBe("/events");
  expect(typeof line?.context["todaimori.subscription.duration_ms"]).toBe(
    "number",
  );
  expect(line?.context["todaimori.subscription.close_reason"]).toBe("client");
});

test("server を止めて閉じた切断の行には、その理由を添える", async () => {
  const { app, logger, streams } = setup();
  const { reader } = await connect(app);

  await streams.closeAll();
  await reader.cancel();
  const isClosed = (line: { msg: string }) =>
    line.msg === "イベントの購読が切れた。";
  await until(() => logger.lines.some(isClosed));
  // 二重に出ないことを、少し回してから確かめる。
  for (let i = 0; i < 5; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }

  const closed = logger.lines.filter(
    (line) => line.msg === "イベントの購読が切れた。",
  );
  expect(closed.length).toBe(1);
  expect(closed[0]?.context["todaimori.subscription.close_reason"]).toBe(
    "server-close",
  );
});

test("GET /events は再現が失敗すると、失敗を logger に出し、console.error には出さず、接続を閉じる", async () => {
  const consoleError = spyOn(console, "error").mockImplementation(() => {});
  onTestFinished(() => consoleError.mockRestore());
  const { app, logger, conversations, subscriptions } = setup();
  const thrown = new Error("再現に失敗した。");
  // setup の conversations は app と同じ object なので、差し替えが app に届く。
  conversations.running = async () => {
    throw thrown;
  };

  const { reader } = await connect(app);
  // 接続が閉じれば、body は終わる。
  expect((await reader.read()).done).toBe(true);
  await until(() => logger.errors().length > 0);

  expect(consoleError.mock.calls.length).toBe(0);
  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0]?.msg).toBe("イベントの購読の再現に失敗した。");
  expect(logger.errors()[0]?.context["url.path"]).toBe("/events");
  expect(logger.errors()[0]?.context.err).toBe(thrown);
  const closed = logger.lines.filter(
    (line) => line.msg === "イベントの購読が切れた。",
  );
  expect(closed.length).toBe(1);
  expect(closed[0]?.context["todaimori.subscription.close_reason"]).toBe(
    "replay-failed",
  );
  expect(subscriptions()).toBe(0);
});

test("GET /events は再現の後に想定しない例外が起きても、後始末をして、失敗と切断を 1 行ずつ出し、接続を閉じる", async () => {
  const consoleError = spyOn(console, "error").mockImplementation(() => {});
  onTestFinished(() => consoleError.mockRestore());
  const clearIntervalMock = spyOn(globalThis, "clearInterval");
  onTestFinished(() => clearIntervalMock.mockRestore());
  const { app, logger, conversations, events, streams, subscriptions } =
    setup();
  // streams の登録が、後始末で外れるかを数える。
  let registered = 0;
  const register = streams.register.bind(streams);
  const registerSpy = spyOn(streams, "register").mockImplementation(
    (...args) => {
      const unregister = register(...args);
      registered += 1;
      return () => {
        registered -= 1;
        unregister();
      };
    },
  );
  onTestFinished(() => registerSpy.mockRestore());
  // 再現を止めておき、その間に JSON にできない event を流す。再現の後に溜めた分を書くときに投げる。
  const { promise: gate, resolve: open } = Promise.withResolvers<void>();
  conversations.running = async () => {
    await gate;
    return [];
  };

  const { reader } = await connect(app);
  await until(() => subscriptions() === 1);
  expect(registered).toBe(1);
  events.publish({ bad: 1n } as never);
  open();
  // 接続が閉じれば、body は終わる。
  expect((await reader.read()).done).toBe(true);
  await until(() => logger.errors().length > 0);

  expect(consoleError.mock.calls.length).toBe(0);
  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0]?.msg).toBe(
    "イベントの購読の処理で想定しない例外が起きた。",
  );
  expect(logger.errors()[0]?.context["url.path"]).toBe("/events");
  expect(logger.errors()[0]?.context.err).toBeInstanceOf(TypeError);
  const closed = logger.lines.filter(
    (line) => line.msg === "イベントの購読が切れた。",
  );
  expect(closed.length).toBe(1);
  expect(closed[0]?.context["todaimori.subscription.close_reason"]).toBe(
    "error",
  );
  // 切断の行が先、失敗の行が後。再現の失敗と同じ順。
  expect(
    logger.lines.indexOf(closed[0]!) <
      logger.lines.indexOf(logger.errors()[0]!),
  ).toBe(true);
  expect(subscriptions()).toBe(0);
  expect(registered).toBe(0);
  expect(clearIntervalMock.mock.calls.length).toBeGreaterThanOrEqual(1);
  // 登録が外れているので、closeAll は何も閉じず、切断の行も増えない。
  await streams.closeAll();
  expect(
    logger.lines.filter((line) => line.msg === "イベントの購読が切れた。")
      .length,
  ).toBe(1);
});

test("HEAD /events は 200 と text/event-stream を返し、購読も timer も残さない", async () => {
  const setIntervalMock = spyOn(globalThis, "setInterval");
  onTestFinished(() => setIntervalMock.mockRestore());
  const { app, subscriptions } = setup();

  const res = await app.request("/events", { method: "HEAD" });

  expect(res.status).toBe(200);
  expect(res.headers.get("content-type") ?? "").toMatch(/^text\/event-stream/);
  expect(await res.text()).toBe("");
  await new Promise((resolve) => setImmediate(resolve));
  expect(subscriptions()).toBe(0);
  expect(setIntervalMock.mock.calls.length).toBe(0);
});

test("15 秒経つと keep-alive のコメント行が届く", async () => {
  jest.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  onTestFinished(() => void jest.useRealTimers());
  const { app } = setup();
  const { reader } = await connect(app);

  const received = readEvent(reader);
  jest.advanceTimersByTime(15000);

  expect(await received).toBe(": keep-alive\n\n");

  await reader.cancel();
});

test("切断すると keep-alive の timer を止める", async () => {
  const clearIntervalMock = spyOn(globalThis, "clearInterval");
  onTestFinished(() => clearIntervalMock.mockRestore());
  const { app } = setup();
  const { reader } = await connect(app);
  expect(clearIntervalMock.mock.calls.length).toBe(0);

  await reader.cancel();
  // onAbort の処理が回るのを待つ。
  await new Promise((resolve) => setImmediate(resolve));

  expect(clearIntervalMock.mock.calls.length).toBe(1);
});

test("切断すると購読が外れ、残った接続には発火が届く", async () => {
  const { app, schedulers, subscriptions } = setup();
  await schedulers.put(scheduler.id, scheduler);
  const a = await connect(app);
  const b = await connect(app);
  expect(subscriptions()).toBe(2);

  await a.reader.cancel();
  // onAbort の処理が回るのを待つ。
  await new Promise((resolve) => setImmediate(resolve));
  expect(subscriptions()).toBe(1);

  const receivedB = readEvent(b.reader);
  expect((await trigger(app, scheduler.id)).status).toBe(204);
  expect(await receivedB).toBe(TRIGGERED);
  // 切断した側の reader は閉じている。
  expect(await a.reader.read()).toStrictEqual({ done: true, value: undefined });

  await b.reader.cancel();
  await new Promise((resolve) => setImmediate(resolve));
  expect(subscriptions()).toBe(0);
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

  expect(await next()).toStrictEqual({
    type: "conversation.running",
    conversation: { id: "chat:1", config },
  });
  // 再現の後の出来事は、再現の後に流れる。
  open();
  const created = await next();
  expect(created.type).toBe("message.created");
  expect((await next()).type).toBe("conversation.idle");
  await reader.cancel();
});

test("GET /events は接続直後の conversation.running に、実行中の入力の correlationId を載せる", async () => {
  const { app, gate } = setup();
  gate.wait = new Promise<void>(() => {});
  await putConversation(app, "chat:1", { config });
  await putConversation(app, "chat:2", { config });
  await postInput(app, "chat:1", { text: "こんにちは", correlationId: "id-1" });
  await postInput(app, "chat:2", { text: "こんにちは" });

  const { reader } = await connect(app);
  const next = jsonEvents(reader);
  const replayed = [await next(), await next()];

  expect(
    replayed.find((event) => event.conversation.id === "chat:1"),
  ).toStrictEqual({
    type: "conversation.running",
    conversation: { id: "chat:1", config },
    correlationId: "id-1",
  });
  expect(
    replayed.find((event) => event.conversation.id === "chat:2"),
  ).toStrictEqual({
    type: "conversation.running",
    conversation: { id: "chat:2", config },
  });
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

  expect(replayed.map((event) => event.type).sort()).toStrictEqual([
    "approval.requested",
    "conversation.running",
    "question.requested",
  ]);
  const running = replayed.find(
    (event) => event.type === "conversation.running",
  );
  expect(running.conversation.id).toBe("chat:2");
  expect(
    replayed.find((event) => event.type === "approval.requested").approval,
  ).toStrictEqual(approvals[0]);
  expect(
    replayed.find((event) => event.type === "question.requested").question,
  ).toStrictEqual(questions[0]);
  await reader.cancel();
});

test("読まない接続に上限を超えて流すと、購読が外れ、reader は終端に達する", async () => {
  const { app, events, subscriptions, logger } = setup();
  const { reader } = await connect(app);
  expect(subscriptions()).toBe(1);

  for (let i = 0; i <= MAX_PENDING_WRITES + 1; i += 1) {
    events.publish({
      type: "scheduler.triggered",
      scheduler,
      trigger: "manual",
    });
  }
  await new Promise((resolve) => setImmediate(resolve));
  expect(subscriptions()).toBe(0);
  const warns = logger.linesOf("warn");
  expect(warns.length).toBe(1);
  expect(warns[0]?.msg).toBe(
    "送れていない書き込みが上限を超えたので購読を切った。",
  );
  expect(warns[0]?.context["url.path"]).toBe("/events");
  expect(warns[0]?.context["todaimori.subscription.pending_count"]).toBe(
    MAX_PENDING_WRITES + 1,
  );

  // 既に流れた分を読むと、終端に達する。溜まっていた残りは届かない。
  for (;;) {
    const { done } = await reader.read();
    if (done) {
      break;
    }
  }
});

test("読まない接続でも、送れていない書き込みが上限ちょうどなら切らず、1 件増えると切る", async () => {
  const { app, events, subscriptions } = setup();
  const { reader } = await connect(app);
  const publish = () =>
    events.publish({
      type: "scheduler.triggered",
      scheduler,
      trigger: "manual",
    });

  // 同期に流す間は、書き込みが 1 件も解決しない。
  for (let i = 0; i < MAX_PENDING_WRITES; i += 1) {
    publish();
  }
  expect(subscriptions()).toBe(1);

  publish();
  expect(subscriptions()).toBe(0);

  await reader.cancel();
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
    expect(await received).toBe(TRIGGERED);
  }
  expect(subscriptions()).toBe(1);

  await reader.cancel();
});

// 実 server のテストで、socket を詰まらせるための event の大きさと件数。
const FILL_BYTES = 500_000;
const FILL_COUNT = 16;

// context の skip() を使うための test。
const testWithContext = test.extend({});

testWithContext(
  "実際の server でも、読まずに buffer を埋めた client が居て、closeAll の後に server.close が上限内に終わる",
  async ({ skip }) => {
    const closeTimeoutMs = 200;
    const { events, streams, dispose, closesWithin, isStalled } =
      await listenWithStalledClient({ closeTimeoutMs });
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
        skip("socket が詰まらない host のため、前提を満たせない");
      }

      // 前提として、close が上限まで掛かった (上限の経路を通った) ことを確かめる。
      const started = performance.now();
      await streams.closeAll();
      expect(performance.now() - started).toBeGreaterThanOrEqual(
        closeTimeoutMs - 10,
      );

      expect(await closesWithin(2_000)).toBe("closed");
    } finally {
      dispose();
    }
  },
);

test("実際の server で、読まない client の未送信が上限を超えて切られた後も、closeAll と server.close が終わる", async () => {
  const { events, streams, subscriptions, dispose, closesWithin } =
    await listenWithStalledClient({ closeTimeoutMs: 200 });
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
    expect(subscriptions()).toBe(0);

    await streams.closeAll();

    expect(await closesWithin(2_000)).toBe("closed");
  } finally {
    dispose();
  }
});

test("再現で書けた分の数を debug で出す", async () => {
  const { app, logger, gate, conversations } = setup();
  await putConversation(app, "a", { config });
  gate.wait = new Promise(() => {});
  await conversations.input("a", "x");
  await conversations.input("a", "y");
  const { reader } = await connect(app);
  const replay = logger
    .linesOf("debug")
    .find((line) => line.msg === "購読の直後に状態を流し直した。");
  expect(replay?.context["todaimori.subscription.replay_count"]).toBe(1);
  await reader.cancel();
});
