import type { Logger } from "../logging/logging.ts";

// 閉じるのを待つ上限 (ミリ秒)。超えた接続は abort で打ち切り、node の応答があればその socket も破棄する。
// 流し切りと close は client が読むまで終わらない。読まずに繋いだままの client が 1 つ居ても、shutdown を止めないための上限。
// stream を abort するだけでは、socket の buffer が埋まった応答は終わらず、server.close の callback が走らない。
// main.ts の 1 回目の signal の shutdown は、実行の終了を待つ間に上限を持たず、2 回目の signal で即時に止まる。
// 接続の流し切りは通常は一瞬で終わるので、人が待てる 5 秒にする。
// この上限の中で保証するのは、Hono の stream が閉じるところまでである。
// node の応答や socket の buffer に残った分は、shutdown 側の上限 (shutdown.ts の DEFAULT_CONNECTIONS_CLOSE_TIMEOUT_MS) で切られうる。読むのが遅い client は、末尾の event を失いうる。
export const DEFAULT_CLOSE_TIMEOUT_MS = 5_000;

// 開いている SSE の接続の一覧。server が止まるとき、全接続を流し切って閉じるために使う。
export interface EventStreams {
  // 接続を閉じる処理と、閉じきれないときの打ち切り処理を登録する。戻り値で登録を外す。
  register(close: () => Promise<void>, abort: () => void): () => void;
  // 登録済みの全接続を閉じ、全部が閉じ終わるのを待つ。上限を超えた接続は打ち切る。
  closeAll(): Promise<void>;
}

export function createEventStreams(options: {
  closeTimeoutMs?: number;
  logger: Logger;
}): EventStreams {
  const closeTimeoutMs = options.closeTimeoutMs ?? DEFAULT_CLOSE_TIMEOUT_MS;
  const { logger } = options;
  const closers = new Set<() => Promise<void>>();
  // 上限付きで閉じる。超えたら abort で打ち切り、その close の完了は待たない。
  async function closeWithin(
    close: () => Promise<void>,
    abort: () => void,
  ): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let expired = false;
    const timedOut = new Promise<"timeout">((resolve) => {
      timer = setTimeout(() => {
        expired = true;
        resolve("timeout");
      }, closeTimeoutMs);
    });
    try {
      // close が同期に投げても rejected の promise にする。
      const closed = new Promise<void>((resolve) => resolve(close()));
      // 上限を超えた後の失敗は race に拾われないので、ここで出力する。上限内の失敗は race 経由で呼び出し側が出力する。
      closed.catch((err: unknown) => {
        if (expired) {
          logger.error("SSE の接続を閉じる処理が、上限を超えた後に失敗した。", {
            err,
          });
        }
      });
      if ((await Promise.race([closed, timedOut])) === "timeout") {
        logger.warn("上限内に閉じなかったので SSE の接続を打ち切った。", {
          "todaimori.subscription.close_timeout_ms": closeTimeoutMs,
        });
        abort();
      }
    } finally {
      clearTimeout(timer);
    }
  }
  // closeAll が呼ばれた後は、新しい接続を登録せず、その場で閉じる。
  let closing = false;
  return {
    register(close, abort) {
      if (closing) {
        logger.debug("server を止める間に来た接続をすぐ閉じた。");
        closeWithin(close, abort).catch((err: unknown) =>
          logger.error(
            "server を止める間に来た SSE の接続を閉じる処理に失敗した。",
            { err },
          ),
        );
        return () => {};
      }
      const closer = () => closeWithin(close, abort);
      closers.add(closer);
      return () => {
        closers.delete(closer);
      };
    },
    async closeAll() {
      closing = true;
      const count = closers.size;
      const results = await Promise.allSettled(
        [...closers].map((close) => close()),
      );
      // closeWithin は async なので、close や abort が同期に投げても rejected になる。
      // 止める処理を止めないよう reject はせず、理由だけ出す。
      for (const result of results) {
        if (result.status === "rejected") {
          logger.error("SSE の接続を閉じる処理に失敗した。", {
            err: result.reason,
          });
        }
      }
      logger.info("SSE の接続を全部閉じた。", {
        "todaimori.subscription.count": count,
      });
    },
  };
}
