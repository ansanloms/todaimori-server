// 止めるときに触る server。serve の戻り値の型は HTTP/2 の server も含むので、必要な口だけを受ける。
export interface ShutdownServer {
  close(callback?: () => void): unknown;
}

export interface ShutdownDeps {
  server: ShutdownServer;
  scheduling: { stop(): void };
  conversations: { close(): Promise<void>; stopAll(): Promise<void> };
  streams: { closeAll(): Promise<void> };
  exit(code: number): void;
  // signal の受け口。process.on を渡す。
  on(signal: "SIGTERM" | "SIGINT", listener: () => void): void;
  logError(err: unknown): void;
}

// 1 回目の signal で graceful に止まる。実行が終わるのを待ち (上限なし)、そのイベントを流し切ってから接続を閉じる。
// graceful の間にもう 1 回受けたら、実行を中断し、流し切りを待たずにすぐ止まる。
// 3 回目以降は、実行の中断の待ちが終わっていなくても、何も待たずに 1 で終わる。
// graceful になるのは、server の process だけに signal が届く止め方 (`kill <PID>` 等) に限る。
// 端末の Ctrl-C は、同じ process group に居る子 process (claude) にも届くので、1 回で実行が打ち切られる。
// process group へ SIGINT を 1 回送って数えたところ、`node src/main.ts`・`npm start`・`npm run dev` のどれでも、server は 1 回と数えた。
export function createShutdown(deps: ShutdownDeps): () => Promise<void> {
  const { server, scheduling, conversations, streams, exit, logError } = deps;
  let signals = 0;

  function exitNow(): void {
    server.close();
    // HTTP/1 の server だけが持つ。
    if (
      "closeAllConnections" in server &&
      typeof server.closeAllConnections === "function"
    ) {
      server.closeAllConnections();
    }
    exit(0);
  }

  async function shutdown(): Promise<void> {
    signals += 1;
    if (signals > 2) {
      // 実行が abort に応じず stopAll が終わらなくても抜けられるよう、何も待たずに終わる。
      // abort に応じない claude の子 process は、SDK が abort の 5 秒後に送る SIGKILL が process の終了で送られず、server より長く残りうる。
      exit(1);
      return;
    }
    try {
      if (signals === 1) {
        scheduling.stop();
        await conversations.close();
        // 新しい接続を止め、開いている接続を流し切って閉じ、全部が終わるのを待つ。
        // 待っている間に 2 回目の signal が来たら、そちらの経路 (exitNow) で抜ける。
        const closed = new Promise<void>((resolve) => {
          server.close(() => resolve());
        });
        await streams.closeAll();
        await closed;
        exit(0);
      } else {
        await conversations.stopAll();
        exitNow();
      }
    } catch (err) {
      logError(err);
      exit(1);
    }
  }

  deps.on("SIGTERM", () => void shutdown());
  deps.on("SIGINT", () => void shutdown());
  return shutdown;
}
