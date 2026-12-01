import type { Logger } from "../logging/logging.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";

// server からのイベントを、繋がっている全 listener へ流す。HTTP を知らない。
// 流す側 (手での発火、時刻の発火、会話) は hub の publish だけを呼ぶ。
export interface EventHub {
  subscribe(listener: (event: ServerEvent) => void): () => void;
  publish(event: ServerEvent): void;
}

export function createEventHub(deps: { logger: Logger }): EventHub {
  const listeners = new Set<(event: ServerEvent) => void>();

  return {
    subscribe(listener) {
      // 同じ関数を 2 回登録しても別々に数える。外す関数は、2 回呼んでも自分の登録だけを外す。
      const entry = (event: ServerEvent) => listener(event);
      listeners.add(entry);
      return () => {
        listeners.delete(entry);
      };
    },
    publish(event) {
      for (const listener of listeners) {
        try {
          listener(event);
        } catch (err) {
          deps.logger.error(
            "イベントの listener が例外を投げた。残りの listener へは流し続ける。",
            { err },
          );
        }
      }
    },
  };
}
