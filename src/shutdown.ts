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
  // server.stop の完了を待つ上限 (ミリ秒)。既定は DEFAULT_CONNECTIONS_CLOSE_TIMEOUT_MS。
  connectionsCloseTimeoutMs?: number;
}

// 閉じ終わるのを待つ上限 (ミリ秒)。server.stop の完了がこの間に来なければ、残りの接続を閉じる。
export const DEFAULT_CONNECTIONS_CLOSE_TIMEOUT_MS = 5_000;

// 1 回目の signal で graceful に止まる。実行が終わるのを待ち (上限なし)、そのイベントを流して SSE の応答を閉じる。
// 流し切りは接続ごとに上限 (streams.ts の DEFAULT_CLOSE_TIMEOUT_MS) があり、超えた接続は未送信を捨てて打ち切る。
// その後、server.stop の完了を上限 (DEFAULT_CONNECTIONS_CLOSE_TIMEOUT_MS) まで待つ。
// 超えたら、server.stop(true) で残りの接続を閉じ、最初の server.stop の完了を待ってから終わる。
// server.stop(true) は、未送出の event を捨てる。
// graceful の間にもう 1 回受けたら、実行を中断し、流し切りを待たずにすぐ止まる。
// 3 回目以降は、実行の中断の待ちが終わっていなくても、何も待たずに 1 で終わる。
// graceful になるのは、server の process だけに signal が届く止め方 (`kill <PID>` 等) に限る。
// 端末の Ctrl-C は、同じ process group に居る子 process (claude) にも届くので、1 回で実行が打ち切られる。
// 端末で Ctrl-C を 1 回打って数えたところ、server は `bun src/main.ts` では 1 回と数えた。
// `bun run start`・`bun run dev` では、多くの場合 2 回と数え、実行を中断してすぐ止まる。
// `bun run dev` は、ファイルの変更で再起動するとき停止の完了を待たないので、実行が打ち切られる。
// signal は受けた合図の名前で、ログに載せる。
export function createShutdown(
  deps: ShutdownDeps,
): (signal?: "SIGTERM" | "SIGINT") => Promise<void> {
  const { server, scheduling, conversations, streams, exit, logger } = deps;
  const connectionsCloseTimeoutMs =
    deps.connectionsCloseTimeoutMs ?? DEFAULT_CONNECTIONS_CLOSE_TIMEOUT_MS;
  let signals = 0;

  function forceStop(): void {
    void server.stop(true).catch(() => {});
  }

  // 終了コードをログに残してから終わる。
  function finish(code: number): void {
    logger.info("server を止めた。", { "todaimori.shutdown.exit_code": code });
    exit(code);
  }

  function exitNow(): void {
    forceStop();
    finish(0);
  }

  async function shutdown(signal?: "SIGTERM" | "SIGINT"): Promise<void> {
    signals += 1;
    // 3 回目以降は、何も待たずに終わる異常な止め方なので warn にする。
    const received = {
      "todaimori.shutdown.signal": signal,
      "todaimori.shutdown.signal_count": signals,
    };
    if (signals > 2) {
      logger.warn("止まる合図を受けた。", received);
    } else {
      logger.info("止まる合図を受けた。", received);
    }
    if (signals > 2) {
      // 実行が abort に応じず stopAll が終わらなくても抜けられるよう、何も待たずに終わる。
      // abort に応じない claude の子 process は、SDK が abort の 5 秒後に送る SIGKILL が process の終了で送られず、server より長く残りうる。
      finish(1);
      return;
    }
    try {
      if (signals === 1) {
        scheduling.stop();
        await conversations.close();
        // 新しい接続を止める。server.stop は、応答の送信データを kernel に渡し終えると解決し、接続が閉じるのは待たない。
        // 渡したデータは、直後に process が終了しても client に届く。
        // 待っている間に 2 回目の signal が来たら、そちらの経路 (exitNow) で抜ける。
        const closed = server.stop().catch(() => {});
        await streams.closeAll();
        // 上限内に終われば、読んでいる client と処理中の要求は最後まで終われるので、何も切らない。
        // 超えたら、残りの接続を閉じて終わらせる。その接続の未送信と処理中の要求は失われる。
        // 例えば、読まない client の未送信が少ないと stream の close は終わるが、Bun に送り残しがあって接続が残り、server.stop が終わらない。
        if (
          (await raceTimeout(connectionsCloseTimeoutMs, () => closed, {
            unref: true,
          })) === "timeout"
        ) {
          forceStop();
          logger.warn("上限内に閉じなかったので残りの接続を閉じた。", {
            "todaimori.shutdown.connections_close_timeout_ms":
              connectionsCloseTimeoutMs,
          });
        }
        await closed;
        finish(0);
      } else {
        await conversations.stopAll();
        exitNow();
      }
    } catch (err) {
      logger.error("server を止める処理に失敗した。", { err });
      finish(1);
    }
  }

  deps.on("SIGTERM", () => void shutdown("SIGTERM"));
  deps.on("SIGINT", () => void shutdown("SIGINT"));
  return shutdown;
}
