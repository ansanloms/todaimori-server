import { describe, it, jest, onTestFinished, expect } from "bun:test";
import { createShutdown } from "./shutdown.ts";
import { listenWithStalledClient, scheduler, until } from "./testing/app.ts";
import { recordingLogger } from "./testing/logger.ts";
import { tick } from "./testing/tick.ts";

function setup(
  overrides: {
    close?: () => Promise<void>;
    stopAll?: () => Promise<void>;
    closeAll?: () => Promise<void>;
    // server.stop がすぐ解決するか。
    serverStops?: boolean;
    closeTimeoutMs?: number;
    abortTimeoutMs?: number;
  } = {},
) {
  const calls: string[] = [];
  const exits: number[] = [];
  const logger = recordingLogger();
  // 出た行。
  const errors = logger.lines;
  const listeners = new Map<string, () => void>();
  const server = {
    stop(closeActiveConnections?: boolean): Promise<void> {
      if (closeActiveConnections) {
        calls.push("server.stop(true)");
        return Promise.resolve();
      }
      calls.push("server.stop");
      if (overrides.serverStops !== false) {
        return Promise.resolve();
      }
      return new Promise(() => {});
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
    closeTimeoutMs: overrides.closeTimeoutMs,
    abortTimeoutMs: overrides.abortTimeoutMs,
  });
  return { calls, exits, errors, listeners, shutdown };
}

function useFakeClock() {
  jest.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => void jest.useRealTimers());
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

  it("閉じ終わるのが上限内なら、server.stop(true) を呼ばない", async () => {
    useFakeClock();
    const { calls, exits, shutdown } = setup();
    await shutdown();
    jest.advanceTimersByTime(10_000);
    await tick();
    expect(calls.includes("server.stop(true)")).toBeFalsy();
    expect(exits).toStrictEqual([0]);
  });

  it("server.stop が上限内に終わらなければ、5000ms で server.stop(true) を呼び、完了を待たずに 0 で終わる", async () => {
    useFakeClock();
    const { calls, exits, shutdown } = setup({ serverStops: false });
    const done = shutdown();
    await tick();

    jest.advanceTimersByTime(4_999);
    await tick();
    expect(calls.includes("server.stop(true)")).toBeFalsy();
    expect(exits).toStrictEqual([]);

    jest.advanceTimersByTime(1);
    await done;
    expect(calls.slice(-2)).toStrictEqual([
      "streams.closeAll",
      "server.stop(true)",
    ]);
    expect(exits).toStrictEqual([0]);
  });

  it("streams.closeAll が終わらなければ、上限で server.stop(true) を呼んで 0 で終わる", async () => {
    useFakeClock();
    const stuck = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({ closeAll: () => stuck.promise });
    const done = shutdown();
    await tick();

    jest.advanceTimersByTime(5_000);
    await done;
    expect(calls.includes("server.stop(true)")).toBeTruthy();
    expect(exits).toStrictEqual([0]);
  });

  it("streams.closeAll と server.stop は 1 つの上限を共有する", async () => {
    useFakeClock();
    const gate = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({
      closeAll: () => gate.promise,
      serverStops: false,
    });
    const done = shutdown();
    await tick();

    jest.advanceTimersByTime(4_000);
    gate.resolve();
    await tick();
    expect(calls.includes("server.stop(true)")).toBeFalsy();

    jest.advanceTimersByTime(1_000);
    await done;
    expect(calls.includes("server.stop(true)")).toBeTruthy();
    expect(exits).toStrictEqual([0]);
  });

  it("1 回目から 1000ms より前の signal は無視し、後の signal で実行を中断して 0 で終わる", async () => {
    useFakeClock();
    const gate = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({ close: () => gate.promise });
    void shutdown();
    await shutdown();
    jest.advanceTimersByTime(999);
    await shutdown();
    expect(calls).toStrictEqual(["scheduling.stop", "conversations.close"]);
    expect(exits).toStrictEqual([]);

    jest.advanceTimersByTime(1);
    await shutdown();
    expect(calls.slice(-2)).toStrictEqual([
      "conversations.stopAll",
      "server.stop(true)",
    ]);
    expect(exits).toStrictEqual([0]);
  });

  it("実行の中断が終わらなければ、接続を閉じる上限とは別の 10000ms で待つのをやめて 1 で終わる。その間の signal は無視する", async () => {
    useFakeClock();
    const gate = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({
      close: () => gate.promise,
      stopAll: () => new Promise<void>(() => {}),
    });
    void shutdown();
    jest.advanceTimersByTime(1_000);
    const done = shutdown();
    await tick();
    const before = [...calls];

    jest.advanceTimersByTime(9_999);
    await shutdown();
    expect(calls).toStrictEqual(before);
    expect(exits).toStrictEqual([]);

    jest.advanceTimersByTime(1);
    await done;
    expect(calls.at(-1)).toBe("server.stop(true)");
    expect(exits).toStrictEqual([1]);
  });

  it("接続を閉じる上限と中断の上限は、別々に指定できる", async () => {
    useFakeClock();
    const { calls, exits, shutdown } = setup({
      closeAll: () => new Promise<void>(() => {}),
      stopAll: () => new Promise<void>(() => {}),
      closeTimeoutMs: 3_000,
      abortTimeoutMs: 1_500,
    });
    void shutdown();
    await tick();
    jest.advanceTimersByTime(1_000);
    const done = shutdown();

    jest.advanceTimersByTime(1_499);
    await tick();
    expect(calls.includes("server.stop(true)")).toBeFalsy();

    jest.advanceTimersByTime(1);
    await done;
    expect(calls.includes("server.stop(true)")).toBeTruthy();
    expect(exits).toStrictEqual([1]);
  });

  // 以下の 3 件は、1 回目の処理が進んでいる途中で 2 回目が来る場合。
  it.each([
    { during: "SSE を閉じている最中", closeAllStuck: true, serverStops: true },
    {
      during: "server.stop の待ち中",
      closeAllStuck: false,
      serverStops: false,
    },
  ])(
    "$during の 2 回目の signal で、実行を中断して 0 で終わる",
    async ({ closeAllStuck, serverStops }) => {
      useFakeClock();
      const { calls, exits, shutdown } = setup({
        closeAll: closeAllStuck ? () => new Promise<void>(() => {}) : undefined,
        serverStops,
      });
      void shutdown();
      await tick();
      expect(calls.at(-1)).toBe("streams.closeAll");

      jest.advanceTimersByTime(1_000);
      await shutdown();
      expect(calls.slice(-2)).toStrictEqual([
        "conversations.stopAll",
        "server.stop(true)",
      ]);
      expect(exits).toStrictEqual([0]);
    },
  );

  it("中断で conversations.close が解けて 1 回目の処理が並走しても、終了コードは 0 で揃う", async () => {
    useFakeClock();
    const gate = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({
      close: () => gate.promise,
      stopAll: async () => gate.resolve(),
    });
    const done = shutdown();
    jest.advanceTimersByTime(1_000);
    await shutdown();
    await done;
    expect(calls).toContain("conversations.stopAll");
    expect(calls).toContain("server.stop(true)");
    // 実物の process.exit は戻らないので、効くのは最初の 1 回だけになる。偽の exit は両方の経路から呼ばれる。
    expect([...new Set(exits)]).toStrictEqual([0]);
  });

  it("signal の受け口から shutdown が動く", async () => {
    const { calls, exits, listeners } = setup();
    listeners.get("SIGTERM")!();
    await tick();
    expect(calls.includes("streams.closeAll")).toBeTruthy();
    expect(exits).toStrictEqual([0]);
  });

  it("実行が終わるまで接続を閉じず、終わってから閉じる", async () => {
    const gate = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({ close: () => gate.promise });
    const done = shutdown();
    await tick();
    expect(calls).toStrictEqual(["scheduling.stop", "conversations.close"]);
    expect(exits).toStrictEqual([]);
    gate.resolve();
    await done;
    expect(exits).toStrictEqual([0]);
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
    useFakeClock();
    const failure = new Error("stopAll failed");
    const gate = Promise.withResolvers<void>();
    const { exits, errors, shutdown } = setup({
      close: () => gate.promise,
      stopAll: () => Promise.reject(failure),
    });
    void shutdown();
    jest.advanceTimersByTime(1_000);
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
});

// 実際の server と streams を createShutdown に通す。scheduling と conversations は最小の偽物。
async function realShutdown(timeoutMs: number) {
  const ctx = await listenWithStalledClient();
  const { streams } = ctx;
  const exits: { code: number; at: number }[] = [];
  let closedAll = false;
  let forceStoppedAt: number | undefined;
  // server.stop(true) を呼ぶ時点で closeAll が終わっていたか。呼んだ後は、接続が切れて closeAll も終わる。
  let closedAllAtForceStop: boolean | undefined;
  const started = performance.now();
  // 後ろ盾が呼ばれたかと、その時刻を記録して、実際の server に渡す。
  const server = {
    stop(closeActiveConnections?: boolean) {
      if (closeActiveConnections) {
        forceStoppedAt = performance.now() - started;
        closedAllAtForceStop = closedAll;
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
        await streams.closeAll();
        closedAll = true;
      },
    },
    exit: (code) => void exits.push({ code, at: performance.now() - started }),
    on() {},
    logger: ctx.logger,
    closeTimeoutMs: timeoutMs,
  });
  return {
    ...ctx,
    shutdown,
    exits,
    closedAllAtForceStop: () => closedAllAtForceStop,
    forceStoppedAt: () => forceStoppedAt,
  };
}

describe("createShutdown と実際の server", () => {
  // 少ない件数では stream 側の未送信が残らず closeAll が終わる。多く続けて流すと未送信が残り、closeAll も終わらない。
  it.each([
    { count: 2, size: 8_000_000, tickEach: true, all: true },
    { count: 32, size: 500_000, tickEach: false, all: false },
  ])(
    "読まない client が居れば (event $count 件)、上限の後に残りの接続を閉じて 0 で終わる",
    async ({ count, size, tickEach, all }) => {
      const timeoutMs = 500;
      const {
        events,
        shutdown,
        exits,
        closedAllAtForceStop,
        forceStoppedAt,
        socket,
        received,
        dispose,
      } = await realShutdown(timeoutMs);
      try {
        const big = { ...scheduler, input: "x".repeat(size) };
        for (let i = 0; i < count; i += 1) {
          events.publish({
            type: "scheduler.triggered",
            scheduler: big,
            trigger: "manual",
          });
          if (tickEach) {
            await tick();
          }
        }
        for (let i = 0; i < 5; i += 1) {
          await tick();
        }
        await shutdown();

        // 前提。
        expect(closedAllAtForceStop()).toBe(all);
        // 後ろ盾は上限の後に呼ばれ、終了はその後になる。
        const at = forceStoppedAt();
        expect(at, "server.stop(true) が呼ばれていない").not.toBe(undefined);
        expect(at, `server.stop(true) at ${at}ms`).toBeGreaterThanOrEqual(
          timeoutMs - 10,
        );
        expect(exits.length).toBe(1);
        expect(exits[0]!.code).toBe(0);
        expect(
          exits[0]!.at,
          `exit at ${exits[0]!.at}ms`,
        ).toBeGreaterThanOrEqual(at!);
        // client の側でも切断を受け取り、応答は終端まで届かない。
        const disconnected = new Promise<void>((resolve) => {
          socket.once("end", resolve);
          socket.once("error", () => resolve());
        });
        socket.resume();
        await disconnected;
        expect(received.text.endsWith("0\r\n\r\n")).toBeFalsy();
      } finally {
        await dispose();
      }
    },
  );

  it("読んでいる client が居れば、上限を待たずに終わり、最後の event まで受け取れる", async () => {
    const timeoutMs = 3_000;
    const {
      events,
      shutdown,
      exits,
      socket,
      received,
      forceStoppedAt,
      dispose,
      server,
    } = await realShutdown(timeoutMs);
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
      await tick();

      const done = shutdown();
      // 遅いが読んでいる client。shutdown が始まった後で読み始める。
      await new Promise((resolve) => setTimeout(resolve, 100));
      socket.resume();
      await done;

      expect(exits.map((e) => e.code)).toStrictEqual([0]);
      // 後ろ盾に頼らず、上限より前に終わる。
      expect(forceStoppedAt()).toBe(undefined);
      expect(exits[0]!.at, `exit at ${exits[0]!.at}ms`).toBeLessThan(timeoutMs);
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
    await tick();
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

  it("無視した合図は、受けた行の後に debug で出す", async () => {
    const gate = Promise.withResolvers<void>();
    const { listeners, errors } = setup({ close: () => gate.promise });
    listeners.get("SIGINT")?.();
    listeners.get("SIGINT")?.();
    await tick();
    expect(
      errors.slice(-2).map((line) => [line.level, line.msg]),
    ).toStrictEqual([
      ["info", "止まる合図を受けた。"],
      ["debug", "止まる合図を無視した。"],
    ]);
    gate.resolve();
  });

  it("上限内に閉じなければ、残りの接続を閉じたことを warn で出す", async () => {
    const { errors, shutdown } = setup({
      serverStops: false,
      closeTimeoutMs: 20,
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

  it("上限内に実行の中断が終わらなければ、warn で出す", async () => {
    useFakeClock();
    const gate = Promise.withResolvers<void>();
    const { errors, shutdown } = setup({
      close: () => gate.promise,
      stopAll: () => new Promise<void>(() => {}),
      abortTimeoutMs: 20,
    });
    void shutdown();
    jest.advanceTimersByTime(1_000);
    const done = shutdown();
    jest.advanceTimersByTime(20);
    await done;
    const warns = errors.filter((line) => line.level === "warn");
    expect(warns.map((line) => [line.msg, line.context])).toStrictEqual([
      [
        "上限内に実行の中断が終わらなかったので待つのをやめた。",
        { "todaimori.shutdown.abort_timeout_ms": 20 },
      ],
    ]);
  });
});
