import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createShutdown } from "./shutdown.ts";

function setup(
  overrides: {
    close?: () => Promise<void>;
    stopAll?: () => Promise<void>;
    closeAll?: () => Promise<void>;
    // server.close が callback を呼ぶか。
    serverClosesCallback?: boolean;
  } = {},
) {
  const calls: string[] = [];
  const exits: number[] = [];
  const errors: unknown[] = [];
  const listeners = new Map<string, () => void>();
  const server = {
    close(callback?: () => void) {
      calls.push("server.close");
      if (callback && overrides.serverClosesCallback !== false) {
        callback();
      }
    },
    closeAllConnections() {
      calls.push("server.closeAllConnections");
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
    logError: (err) => void errors.push(err),
  });
  return { calls, exits, errors, listeners, shutdown };
}

describe("createShutdown", () => {
  it("SIGTERM と SIGINT の受け口を登録する", () => {
    const { listeners } = setup();
    assert.deepEqual([...listeners.keys()].sort(), ["SIGINT", "SIGTERM"]);
  });

  it("1 回目の signal で、止める処理を順に呼んで 0 で終わる", async () => {
    const { calls, exits, shutdown } = setup();
    await shutdown();
    assert.deepEqual(calls, [
      "scheduling.stop",
      "conversations.close",
      "server.close",
      "streams.closeAll",
    ]);
    assert.deepEqual(exits, [0]);
  });

  it("signal の受け口から shutdown が動く", async () => {
    const { calls, exits, listeners } = setup();
    listeners.get("SIGTERM")!();
    await new Promise((resolve) => setImmediate(resolve));
    assert.ok(calls.includes("streams.closeAll"));
    assert.deepEqual(exits, [0]);
  });

  it("実行が終わるまで接続を閉じず、終わってから閉じる", async () => {
    const gate = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({ close: () => gate.promise });
    const done = shutdown();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(calls, ["scheduling.stop", "conversations.close"]);
    assert.deepEqual(exits, []);
    gate.resolve();
    await done;
    assert.deepEqual(exits, [0]);
  });

  it("2 回目の signal で、実行を中断して流し切りを待たずに 0 で終わる", async () => {
    const stuck = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({
      closeAll: () => stuck.promise,
      serverClosesCallback: false,
    });
    void shutdown();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(exits, []);

    await shutdown();
    assert.deepEqual(calls.slice(-3), [
      "conversations.stopAll",
      "server.close",
      "server.closeAllConnections",
    ]);
    assert.deepEqual(exits, [0]);
  });

  it("3 回目以降の signal は、止める処理を呼ばずに 1 で終わる", async () => {
    const stuck = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({
      closeAll: () => stuck.promise,
      serverClosesCallback: false,
    });
    void shutdown();
    await shutdown();
    const before = [...calls];
    await shutdown();
    assert.deepEqual(calls, before);
    assert.deepEqual(exits, [0, 1]);
    await shutdown();
    assert.deepEqual(calls, before);
    assert.deepEqual(exits, [0, 1, 1]);
  });

  it("stopAll が終わらなくても、3 回目の signal で待たずに 1 で終わる", async () => {
    const stuck = Promise.withResolvers<void>();
    const { calls, exits, shutdown } = setup({
      closeAll: () => stuck.promise,
      serverClosesCallback: false,
      stopAll: () => new Promise<void>(() => {}),
    });
    void shutdown();
    await new Promise((resolve) => setImmediate(resolve));
    void shutdown();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(exits, []);
    const before = [...calls];

    await shutdown();
    assert.deepEqual(exits, [1]);
    assert.deepEqual(calls, before);
  });

  it("止める処理が失敗したら、エラーを記録して 1 で終わる", async () => {
    const failure = new Error("close failed");
    const { calls, exits, errors, shutdown } = setup({
      close: () => Promise.reject(failure),
    });
    await shutdown();
    assert.deepEqual(errors, [failure]);
    assert.deepEqual(exits, [1]);
    assert.ok(!calls.includes("server.close"));
  });

  it("2 回目の中断が失敗しても、エラーを記録して 1 で終わる", async () => {
    const failure = new Error("stopAll failed");
    const stuck = Promise.withResolvers<void>();
    const { exits, errors, shutdown } = setup({
      closeAll: () => stuck.promise,
      serverClosesCallback: false,
      stopAll: () => Promise.reject(failure),
    });
    void shutdown();
    await shutdown();
    assert.deepEqual(errors, [failure]);
    assert.deepEqual(exits, [1]);
  });

  it("流し切りが停滞している間は、上限なしで終わらずに待つ", async () => {
    const stuck = Promise.withResolvers<void>();
    const { exits, shutdown } = setup({ closeAll: () => stuck.promise });
    void shutdown();
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(exits, []);
  });
});
