import { describe, it, jest, onTestFinished, expect } from "bun:test";
import { createShutdown } from "./shutdown.ts";
import { listenWithStalledClient, scheduler, until } from "./testing/app.ts";
import { recordingLogger } from "./testing/logger.ts";

function setup(
  overrides: {
    close?: () => Promise<void>;
    stopAll?: () => Promise<void>;
    closeAll?: () => Promise<void>;
    // server.stop がすぐ解決するか。
    serverStops?: boolean;
    // server.stop(true) が、保留中の server.stop を解決するか。
    forceStopFinishesStop?: boolean;
    connectionsCloseTimeoutMs?: number;
  } = {},
) {
  const calls: string[] = [];
  const exits: number[] = [];
  const logger = recordingLogger();
  // 出た行。
  const errors = logger.lines;
  const listeners = new Map<string, () => void>();
  let pendingStop: (() => void) | undefined;
  const server = {
    stop(closeActiveConnections?: boolean): Promise<void> {
      if (closeActiveConnections) {
        calls.push("server.stop(true)");
        if (overrides.forceStopFinishesStop) {
          pendingStop?.();
        }
        return Promise.resolve();
      }
      calls.push("server.stop");
      if (overrides.serverStops !== false) {
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        pendingStop = resolve;
      });
    },
  };
  const shutdown = createShutdown({
    server,
    scheduling: { stop: () => void calls.push("scheduling.stop") },
    conversations: {
      async close() {
        calls.push("conversations.close");
        await overrides.close?.();
      },
      async stopAll() {
        calls.push("conversations.stopAll");
        await overrides.stopAll?.();
      },
    },
    streams: {
      async closeAll() {
        calls.push("streams.closeAll");
        await overrides.closeAll?.();
      },
    },
    exit: (code) => void exits.push(code),
    on: (signal, listener) => void listeners.set(signal, listener),
    logger,
    connectionsCloseTimeoutMs: overrides.connectionsCloseTimeoutMs,
  });
  // 保留中の server.stop を解決する。保留が無ければ落とす。
  const finishStop = () => {
    expect(pendingStop, "保留中の server.stop が無い。").toBeTruthy();
    pendingStop!();
  };
  return { calls, exits, errors, listeners, shutdown, finishStop };
}

describe("createShutdown", () => {
  it("SIGTERM と SIGINT の受け口を登録する", () => {
    const { listeners } = setup();
    expect([...listeners.keys()].sort()).toStrictEqual(["SIGINT", "SIGTERM"]);
  });

  it("1 回目の signal で、止める処理を順に呼んで 0 で終わる", async () => {
    const { calls, exits, shutdown } = setup();
    await shutdown();
    expect(calls).toStrictEqual([
      "scheduling.stop",
      "conversations.close",
      "server.stop",
      "streams.closeAll",
    ]);
    expect(exits).toStrictEqual([0]);
  });

  it("server.stop が上限内に終われば、server.stop(true) を呼ばない", async () => {
    const { calls, exits, shutdown } = setup({ connectionsCloseTimeoutMs: 20 });
    await shutdown();
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(calls.includes("server.stop(true)")).toBeFalsy();
    expect(exits).toStrictEqual([0]);
  });

  it("server.stop が上限内に終わらなければ、上限の後に server.stop(true) を呼んで 0 で終わる", async () => {
    const { calls, exits, shutdown } = setup({
      serverStops: false,
      forceStopFinishesStop: true,
      connectionsCloseTimeoutMs: 30,
    });
    const started = performance.now();
    await shutdown();
    expect(performance.now() - started).toBeGreaterThanOrEqual(25);
    expect(calls.slice(-2)).toStrictEqual([
      "streams.closeAll",
      "server.stop(true)",
    ]);
    expect(exits).toStrictEqual([0]);
  });

  it("connectionsCloseTimeoutMs の指定は、その値の上限で server.stop(true) を呼ぶ", async () => {
    jest.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onTestFinished(() => void jest.useRealTimers());
    const { calls, shutdown, finishStop } = setup({
      serverStops: false,
      connectionsCloseTimeoutMs: 30,
    });
    const done = shutdown();
    await new Promise((resolve) => setImmediate(resolve));

    jest.advanceTimersByTime(29);
    await new Promise((resolve) => setImmediate(resolve));
    expect(calls.includes("server.stop(true)")).toBeFalsy();

    jest.advanceTimersByTime(1);
    await new Promise((resolve) => setImmediate(resolve));
    expect(calls.includes("server.stop(true)")).toBeTruthy();

    finishStop();
    await done;
  });

  it("connectionsCloseTimeoutMs を省くと、5000ms の上限で server.stop(true) を呼ぶ", async () => {
    jest.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onTestFinished(() => void jest.useRealTimers());
    const { calls, shutdown, finishStop } = setup({
      serverStops: false,
    });
    const done = shutdown();
    await new Promise((resolve) => setImmediate(resolve));

    jest.advanceTimersByTime(4_999);
    await new Promise((resolve) => setImmediate(resolve));
    expect(calls.includes("server.stop(true)")).toBeFalsy();

    jest.advanceTimersByTime(1);
    await new Promise((resolve) => setImmediate(resolve));
    expect(calls.includes("server.stop(true)")).toBeTruthy();

    finishStop();
    await done;
  });

  it("上限を超えて server.stop(true) を呼んでも、最初の server.stop が終わるまで終わらない", async () => {
    jest.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onTestFinished(() => void jest.useRealTimers());
    const { calls, exits, shutdown, finishStop } = setup({
      serverStops: false,
      connectionsCloseTimeoutMs: 30,
    });
    const done = shutdown();
    await new Promise((resolve) => setImmediate(resolve));

    jest.advanceTimersByTime(30);
    await new Promise((resolve) => setImmediate(resolve));
    expect(calls.includes("server.stop(true)")).toBeTruthy();
    expect(exits).toStrictEqual([]);

    finishStop();
    await done;
    expect(exits).toStrictEqual([0]);
  });

  it("server.stop を待っている間に 2 回目の signal が来たら、そちらの経路で 0 で終わる", async () => {
    const { calls, exits, shutdown } = setup({
      serverStops: false,
      connectionsCloseTimeoutMs: 60_000,
    });
    void shutdown();
    await new Promise((resolve) => setImmediate(resolve));
    expect(exits).toStrictEqual([]);

    await shutdown();
    expect(calls.slice(-2)).toStrictEqual([
      "conversations.stopAll",
      "server.stop(true)",
    ]);
    expect(exits).toStrictEqual([0]);
  });

  it("signal の受け口から shutdown が動く", async () => {
    const { calls, exits, listeners } = setup();
    listeners.get("SIGTERM")!();
    await new Promise((resolve) => setImmediate(resolve));
    expect(calls.includes("streams.closeAll")).toBeTruthy();
    expect(exits).toStrictEqual([0]);
  });

  it("実行が終わるまで接続を閉じず、終わってから閉じる", async () => {
    const gate = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({ close: () => gate.promise });
    const done = shutdown();
    await new Promise((resolve) => setImmediate(resolve));
    expect(calls).toStrictEqual(["scheduling.stop", "conversations.close"]);
    expect(exits).toStrictEqual([]);
    gate.resolve();
    await done;
    expect(exits).toStrictEqual([0]);
  });

  it("2 回目の signal で、実行を中断して流し切りを待たずに 0 で終わる", async () => {
    const stuck = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({
      closeAll: () => stuck.promise,
      serverStops: false,
    });
    void shutdown();
    await new Promise((resolve) => setImmediate(resolve));
    expect(exits).toStrictEqual([]);

    await shutdown();
    expect(calls.slice(-2)).toStrictEqual([
      "conversations.stopAll",
      "server.stop(true)",
    ]);
    expect(exits).toStrictEqual([0]);
  });

  it("3 回目以降の signal は、止める処理を呼ばずに 1 で終わる", async () => {
    const stuck = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({
      closeAll: () => stuck.promise,
      serverStops: false,
    });
    void shutdown();
    await shutdown();
    const before = [...calls];
    await shutdown();
    expect(calls).toStrictEqual(before);
    expect(exits).toStrictEqual([0, 1]);
    await shutdown();
    expect(calls).toStrictEqual(before);
    expect(exits).toStrictEqual([0, 1, 1]);
  });

  it("stopAll が終わらなくても、3 回目の signal で待たずに 1 で終わる", async () => {
    const stuck = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({
      closeAll: () => stuck.promise,
      serverStops: false,
      stopAll: () => new Promise<void>(() => {}),
    });
    void shutdown();
    await new Promise((resolve) => setImmediate(resolve));
    void shutdown();
    await new Promise((resolve) => setImmediate(resolve));
    expect(exits).toStrictEqual([]);
    const before = [...calls];

    await shutdown();
    expect(exits).toStrictEqual([1]);
    expect(calls).toStrictEqual(before);
  });

  it("止める処理が失敗したら、エラーを記録して 1 で終わる", async () => {
    const failure = new Error("close failed");
    const { calls, exits, errors, shutdown } = setup({
      close: () => Promise.reject(failure),
    });
    await shutdown();
    expect(errors.filter((line) => line.level === "error")).toStrictEqual([
      {
        level: "error",
        msg: "server を止める処理に失敗した。",
        context: { err: failure },
      },
    ]);
    expect(exits).toStrictEqual([1]);
    expect(calls.includes("server.stop")).toBeFalsy();
  });

  it("2 回目の中断が失敗しても、エラーを記録して 1 で終わる", async () => {
    const failure = new Error("stopAll failed");
    const stuck = Promise.withResolvers<void>();
    const { exits, errors, shutdown } = setup({
      closeAll: () => stuck.promise,
      serverStops: false,
      stopAll: () => Promise.reject(failure),
    });
    void shutdown();
    await shutdown();
    expect(errors.filter((line) => line.level === "error")).toStrictEqual([
      {
        level: "error",
        msg: "server を止める処理に失敗した。",
        context: { err: failure },
      },
    ]);
    expect(exits).toStrictEqual([1]);
  });

  it("createShutdown は streams.closeAll の待ちに上限を付けず、停滞している間は終わらずに待つ", async () => {
    const stuck = Promise.withResolvers<void>();
    const { exits, shutdown } = setup({ closeAll: () => stuck.promise });
    void shutdown();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(exits).toStrictEqual([]);
  });
});

// 実際の server と streams を createShutdown に通す。scheduling と conversations は最小の偽物。
const STREAMS_CLOSE_TIMEOUT_MS = 200;

async function realShutdown(connectionsCloseTimeoutMs: number) {
  const ctx = await listenWithStalledClient({
    closeTimeoutMs: STREAMS_CLOSE_TIMEOUT_MS,
  });
  const { streams } = ctx;
  const exits: { code: number; at: number }[] = [];
  let closeAllMs = 0;
  let forceStoppedAt: number | undefined;
  const started = performance.now();
  // 後ろ盾が呼ばれたかと、その時刻を記録して、実際の server に渡す。
  const server = {
    stop(closeActiveConnections?: boolean) {
      if (closeActiveConnections) {
        forceStoppedAt = performance.now() - started;
      }
      return ctx.server.stop(closeActiveConnections);
    },
  };
  const shutdown = createShutdown({
    server,
    scheduling: { stop() {} },
    conversations: { close: async () => {}, stopAll: async () => {} },
    streams: {
      async closeAll() {
        const t = performance.now();
        await streams.closeAll();
        closeAllMs = performance.now() - t;
      },
    },
    exit: (code) => void exits.push({ code, at: performance.now() - started }),
    on() {},
    logger: ctx.logger,
    connectionsCloseTimeoutMs,
  });
  return {
    ...ctx,
    shutdown,
    exits,
    closeAllMs: () => closeAllMs,
    forceStoppedAt: () => forceStoppedAt,
  };
}

describe("createShutdown と実際の server", () => {
  it("読まない client の未送信が少なく closeAll が上限に掛からなくても、上限の後に残りの接続を閉じて 0 で終わる", async () => {
    const connectionsCloseTimeoutMs = 500;
    const { events, shutdown, exits, closeAllMs, forceStoppedAt, dispose } =
      await realShutdown(connectionsCloseTimeoutMs);
    try {
      // 1 件で socket の buffer を埋める。stream 側の未送信は残らないので、closeAll は上限を待たずに終わる。
      const big = { ...scheduler, input: "x".repeat(8_000_000) };
      for (let i = 0; i < 2; i += 1) {
        events.publish({
          type: "scheduler.triggered",
          scheduler: big,
          trigger: "manual",
        });
        await new Promise((resolve) => setImmediate(resolve));
      }
      await shutdown();

      // 前提。closeAll は streams の上限に掛からず終わる。
      expect(closeAllMs(), `closeAll ${closeAllMs()}ms`).toBeLessThan(
        STREAMS_CLOSE_TIMEOUT_MS,
      );
      // 後ろ盾が呼ばれ、それは connectionsCloseTimeoutMs の後で、終了はその後になる。
      const at = forceStoppedAt();
      expect(at, "server.stop(true) が呼ばれていない").not.toBe(undefined);
      expect(at, `server.stop(true) at ${at}ms`).toBeGreaterThanOrEqual(
        connectionsCloseTimeoutMs - 10,
      );
      expect(exits.length).toBe(1);
      expect(exits[0]!.code).toBe(0);
      expect(exits[0]!.at, `exit at ${exits[0]!.at}ms`).toBeGreaterThanOrEqual(
        at!,
      );
    } finally {
      await dispose();
    }
  });

  it("読んでいる client が居れば、上限を待たずに終わり、最後の event まで受け取れる", async () => {
    const connectionsCloseTimeoutMs = 3_000;
    const {
      events,
      shutdown,
      exits,
      socket,
      received,
      forceStoppedAt,
      dispose,
      server,
    } = await realShutdown(connectionsCloseTimeoutMs);
    try {
      const big = { ...scheduler, input: "x".repeat(8_000_000) };
      events.publish({
        type: "scheduler.triggered",
        scheduler: big,
        trigger: "manual",
      });
      events.publish({
        type: "scheduler.triggered",
        scheduler: { ...scheduler, input: "LAST-EVENT" },
        trigger: "manual",
      });
      await new Promise((resolve) => setImmediate(resolve));

      const done = shutdown();
      // 遅いが読んでいる client。shutdown が始まった後で読み始める。
      await new Promise((resolve) => setTimeout(resolve, 100));
      socket.resume();
      await done;

      expect(exits.map((e) => e.code)).toStrictEqual([0]);
      // 後ろ盾に頼らず、connectionsCloseTimeoutMs より前に終わる。
      expect(forceStoppedAt()).toBe(undefined);
      expect(exits[0]!.at, `exit at ${exits[0]!.at}ms`).toBeLessThan(
        connectionsCloseTimeoutMs,
      );
      // Bun の server.stop() は接続が閉じる前に解決する。process の終了の代わりに残りを閉じてから、client が読み切るのを待つ。
      await server.stop(true);
      await until(() => received.text.includes("LAST-EVENT"));
      expect(received.text.includes("LAST-EVENT")).toBeTruthy();
    } finally {
      await dispose();
    }
  });
});

describe("createShutdown のログ", () => {
  it("合図を受けたら info で合図の名前と回数を出し、止めたら終了コードを出す", async () => {
    const { listeners, errors } = setup();
    listeners.get("SIGTERM")?.();
    await new Promise((resolve) => setImmediate(resolve));
    const infos = errors.filter((line) => line.level === "info");
    expect(infos.map((line) => [line.msg, line.context])).toStrictEqual([
      [
        "止まる合図を受けた。",
        {
          "todaimori.shutdown.signal": "SIGTERM",
          "todaimori.shutdown.signal_count": 1,
        },
      ],
      ["server を止めた。", { "todaimori.shutdown.exit_code": 0 }],
    ]);
  });

  it("3 回目の合図は warn で出す", async () => {
    const stuck = Promise.withResolvers<void>();
    const { listeners, errors, exits } = setup({
      closeAll: () => stuck.promise,
      serverStops: false,
    });
    listeners.get("SIGINT")?.();
    listeners.get("SIGINT")?.();
    listeners.get("SIGINT")?.();
    await new Promise((resolve) => setImmediate(resolve));
    const warns = errors.filter((line) => line.level === "warn");
    expect(warns.map((line) => [line.msg, line.context])).toStrictEqual([
      [
        "止まる合図を受けた。",
        {
          "todaimori.shutdown.signal": "SIGINT",
          "todaimori.shutdown.signal_count": 3,
        },
      ],
    ]);
    expect(exits.includes(1)).toBeTruthy();
  });

  it("上限内に閉じなければ、残りの接続を閉じたことを warn で出す", async () => {
    const { errors, shutdown } = setup({
      serverStops: false,
      forceStopFinishesStop: true,
      connectionsCloseTimeoutMs: 20,
    });
    await shutdown();
    const warns = errors.filter((line) => line.level === "warn");
    expect(warns.map((line) => [line.msg, line.context])).toStrictEqual([
      [
        "上限内に閉じなかったので残りの接続を閉じた。",
        { "todaimori.shutdown.connections_close_timeout_ms": 20 },
      ],
    ]);
  });
});
