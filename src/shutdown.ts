import type { Logger } from "./logging/logging.ts";
import { raceTimeout } from "./raceTimeout.ts";

// 止めるときに触る server。
interface ShutdownServer {
  stop(closeActiveConnections?: boolean): Promise<void>;
}

interface ShutdownDeps {
  server: ShutdownServer;
  scheduling: { stop(): void };
  conversations: { close(): Promise<void>; stopAll(): Promise<void> };
  streams: { closeAll(): Promise<void> };
  exit(code: number): void;
  // signal の受け口。process.on を渡す。
  on(signal: "SIGTERM" | "SIGINT", listener: () => void): void;
  logger: Logger;
  // SSE を閉じる処理と server.stop の待ちの上限 (ミリ秒)。既定は DEFAULT_CLOSE_TIMEOUT_MS。
  closeTimeoutMs?: number;
  // 実行の中断の待ちの上限 (ミリ秒)。既定は DEFAULT_ABORT_TIMEOUT_MS。
  abortTimeoutMs?: number;
}

export const DEFAULT_CLOSE_TIMEOUT_MS = 5_000;

// SDK は abort に応じない claude の子 process に、約 2 秒後に SIGTERM、その 5 秒後に SIGKILL を送る (timer は unref)。
// 中断の待ちを打ち切る場合に SIGKILL より後で exit するための値。中断の待ちが先に解ければ、SIGKILL を待たずに exit する。
export const DEFAULT_ABORT_TIMEOUT_MS = 10_000;

// 1 回目の合図からこの時間内の合図は無視する (ミリ秒)。Ctrl-C の連打や、process group への二重配送で実行を中断しないため。
const REPEATED_SIGNAL_IGNORE_MS = 1_000;

// 1 回目の signal で graceful に止まる。実行が終わるのを待ち (上限なし)、そのイベントを流して SSE の応答を閉じる。
// SSE を閉じる処理と server.stop の完了は、まとめて 1 つの上限まで待つ。読まない client が居ると、流し切りや server.stop が終わらないことが在る。
// 超えたら、server.stop(true) で残りの接続を閉じる。その接続の未送信の event と処理中の要求は失われる。
// 1 回目から REPEATED_SIGNAL_IGNORE_MS 以内の signal は無視する。それより後の signal では、実行を中断し、接続を閉じる待ちとは別の上限まで待って終わる。
// graceful になるのは、server の process だけに signal が届く止め方 (`kill <PID>` 等) に限る。
// 端末の Ctrl-C は、同じ process group に居る子 process (claude) にも届くので、1 回で実行が打ち切られる。
// `bun run dev` は、ファイルの変更で再起動するとき停止の完了を待たないので、実行が打ち切られる。
// signal は受けた合図の名前で、ログに載せる。
export function createShutdown(
  deps: ShutdownDeps,
): (signal?: "SIGTERM" | "SIGINT") => Promise<void> {
  const { server, scheduling, conversations, streams, exit, logger } = deps;
  const closeTimeoutMs = deps.closeTimeoutMs ?? DEFAULT_CLOSE_TIMEOUT_MS;
  const abortTimeoutMs = deps.abortTimeoutMs ?? DEFAULT_ABORT_TIMEOUT_MS;
  let signals = 0;
  // 実行を中断する合図を受け付けるか。
  let acceptsAbort = false;

  function forceStop(): void {
    void server.stop(true).catch(() => {});
  }

  // 終了コードを返す。
  async function stopGracefully(): Promise<number> {
    scheduling.stop();
    await conversations.close();
    // 新しい接続を止める。server.stop は、応答の送信データを kernel に渡し終えると解決し、接続が閉じるのは待たない。
    // 渡したデータは、直後に process が終了しても client に届く。
    const closed = server.stop().catch(() => {});
    const result = await raceTimeout(closeTimeoutMs, () =>
      Promise.all([streams.closeAll(), closed]),
    );
    if (result === "timeout") {
      forceStop();
      logger.warn("上限内に閉じなかったので残りの接続を閉じた。", {
        "todaimori.shutdown.connections_close_timeout_ms": closeTimeoutMs,
      });
    }
    return 0;
  }

  // 終了コードを返す。
  async function abortRuns(): Promise<number> {
    const result = await raceTimeout(abortTimeoutMs, () =>
      conversations.stopAll(),
    );
    forceStop();
    if (result !== "timeout") {
      return 0;
    }
    logger.warn("上限内に実行の中断が終わらなかったので待つのをやめた。", {
      "todaimori.shutdown.abort_timeout_ms": abortTimeoutMs,
    });
    return 1;
  }

  // 終了コードをログに残してから終わる。
  function finish(code: number): void {
    logger.info("server を止めた。", { "todaimori.shutdown.exit_code": code });
    exit(code);
  }

  async function shutdown(signal?: "SIGTERM" | "SIGINT"): Promise<void> {
    signals += 1;
    logger.info("止まる合図を受けた。", {
      "todaimori.shutdown.signal": signal,
      "todaimori.shutdown.signal_count": signals,
    });
    let stop: () => Promise<number>;
    if (signals === 1) {
      setTimeout(() => {
        acceptsAbort = true;
      }, REPEATED_SIGNAL_IGNORE_MS);
      stop = stopGracefully;
    } else if (acceptsAbort) {
      acceptsAbort = false;
      stop = abortRuns;
    } else {
      logger.debug("止まる合図を無視した。");
      return;
    }
    try {
      finish(await stop());
    } catch (err) {
      logger.error("server を止める処理に失敗した。", { err });
      finish(1);
    }
  }

  deps.on("SIGTERM", () => void shutdown("SIGTERM"));
  deps.on("SIGINT", () => void shutdown("SIGINT"));
  return shutdown;
}
