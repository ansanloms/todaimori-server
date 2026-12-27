import type { Logger } from "../logging/logging.ts";

// 開いている SSE の接続の一覧。server が止まるとき、全接続を流し切って閉じるために使う。
export interface EventStreams {
  // 接続を閉じる処理を登録する。戻り値で登録を外す。
  register(close: () => Promise<void>): () => void;
  // 登録済みの全接続を閉じ、全部が閉じ終わるのを待つ。
  // 流し切りと close は client が読むまで終わらないので、上限は呼び出し側 (shutdown.ts) が持つ。
  closeAll(): Promise<void>;
}

export function createEventStreams(options: { logger: Logger }): EventStreams {
  const { logger } = options;
  const closers = new Set<() => Promise<void>>();
  // close が同期に投げても rejected の promise にする。
  const run = async (close: () => Promise<void>) => close();
  // closeAll が呼ばれた後は、新しい接続を登録せず、その場で閉じる。
  let closing = false;
  return {
    register(close) {
      if (closing) {
        logger.debug("server を止める間に来た接続をすぐ閉じた。");
        run(close).catch((err: unknown) =>
          logger.error(
            "server を止める間に来た SSE の接続を閉じる処理に失敗した。",
            { err },
          ),
        );
        return () => {};
      }
      closers.add(close);
      return () => {
        closers.delete(close);
      };
    },
    async closeAll() {
      closing = true;
      const count = closers.size;
      const results = await Promise.allSettled([...closers].map(run));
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
