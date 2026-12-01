import { randomUUID } from "node:crypto";
import * as v from "valibot";
import type { Engine } from "./engine.ts";
import type { EventHub } from "./events.ts";
import type { Conversation } from "./schemas/Conversation.ts";
import type { ConversationConfig } from "./schemas/ConversationConfig.ts";
import type { ServerEvent } from "./schemas/ServerEvent.ts";
import { conversationConfigSchema } from "./schemas/ConversationConfig.ts";
import type { Collection } from "./store/collection.ts";

// 保存する記録。sessionId は API に出さない。
export const conversationRecordSchema = v.object({
  config: conversationConfigSchema,
  sessionId: v.optional(v.string()),
});
export type ConversationRecord = v.InferOutput<typeof conversationRecordSchema>;

// 会話の作成・設定の置き換えと、入力に対する AI の実行。HTTP を知らない。
export interface Conversations {
  // 作成または設定の置き換え。内容が変わったときだけ conversation.updated を流す。
  put(
    id: string,
    config: ConversationConfig,
  ): Promise<{ conversation: Conversation; created: boolean }>;
  // 会話が無ければ false。あれば待ち行列に積んで true を返し、実行の完了は待たない。
  input(id: string, text: string): Promise<boolean>;
  // 会話が無ければ false。実行中なら待たせた入力を捨てて中断し、idle を流し終えてから true を返す。
  // 実行中でなければ何も流さずに true を返す。文脈は残す。
  stop(id: string): Promise<boolean>;
  // 会話が無ければ false (get の後に記録が消えていた場合も false)。記録を消し、待たせた入力を捨て、
  // 実行中なら中断して、終わるのを待ってから engine の session を消し、true を返す。イベントは流さない。
  // store の削除が throw したら throw する。
  delete(id: string): Promise<boolean>;
  // 実行中の会話。接続直後の再現に使う。
  running(): Promise<Conversation[]>;
}

// 会話ごとの実行の状態。メモリだけに持つ。
type Run = {
  // 待たせた入力。
  queue: string[];
  // 今の実行を中断する。実行ごとに作り直す。
  abort: AbortController;
  // 会話を削除した。この実行は何も流さず、何も保存しない。
  deleted: boolean;
  // 今の実行の完了。
  current: Promise<void>;
  // この実行が engine から受け取った最新の sessionId。
  sessionId?: string;
};

// 会話ごとに入力を 1 件ずつ直列に実行する。
export function createConversations(deps: {
  store: Collection<ConversationRecord>;
  events: EventHub;
  engine: Engine;
}): Conversations {
  const runs = new Map<string, Run>();

  // イベントに載せる会話は、流す時点の記録から作る。
  // 削除した会話の実行は何も流さない (同じ ID で作り直された会話にも流さない)。
  async function publish(
    id: string,
    run: Run,
    make: (conversation: Conversation) => ServerEvent,
  ): Promise<void> {
    const record = await deps.store.get(id);
    if (run.deleted) {
      return;
    }
    if (record === undefined) {
      throw new Error(`${id}: 会話の記録が無い。`);
    }
    deps.events.publish(make({ id, config: record.config }));
  }

  async function saveSessionId(
    id: string,
    run: Run,
    sessionId: string,
  ): Promise<void> {
    run.sessionId = sessionId;
    const record = await deps.store.get(id);
    // 削除の確認から put までの間に await を挟まない。作り直された会話の記録に書き込まないため。
    if (run.deleted) {
      return;
    }
    if (record === undefined) {
      throw new Error(`${id}: 会話の記録が無い。`);
    }
    if (record.sessionId !== sessionId) {
      await deps.store.put(id, { ...record, sessionId });
    }
  }

  // 実行 1 回。例外は外へ出さない。
  async function execute(
    id: string,
    run: Run,
    text: string,
    signal: AbortSignal,
  ): Promise<void> {
    try {
      await publish(id, run, (conversation) => ({
        type: "conversation.running",
        conversation,
      }));
      const record = await deps.store.get(id);
      // 始める前に中断が来たら、engine を呼ばずに終える。
      if (!signal.aborted) {
        if (record === undefined) {
          throw new Error(`${id}: 会話の記録が無い。`);
        }
        for await (const event of deps.engine.run({
          text,
          config: record.config,
          sessionId: record.sessionId,
          signal,
        })) {
          if (event.type === "session") {
            await saveSessionId(id, run, event.sessionId);
          } else {
            await publish(id, run, (conversation) => ({
              type: "message.created",
              conversation,
              message: { id: randomUUID(), text: event.text },
            }));
          }
        }
      }
    } catch (err) {
      console.error(err);
      // 中断した実行と、削除した会話の実行は failure にしない。
      if (!signal.aborted && !run.deleted) {
        try {
          // 原因は出さない。
          await publish(id, run, (conversation) => ({
            type: "failure",
            conversation,
            failure: {
              type: "about:blank",
              title: "Internal Server Error",
              status: 500,
            },
          }));
        } catch (publishErr) {
          console.error(publishErr);
        }
      }
    }
    try {
      await publish(id, run, (conversation) => ({
        type: "conversation.idle",
        conversation,
      }));
    } catch (err) {
      console.error(err);
    }
  }

  // 待ち行列の先頭から 1 件ずつ実行する。実行の終わりごとに idle が流れる。
  async function drain(id: string, run: Run): Promise<void> {
    try {
      for (let text = run.queue.shift(); text !== undefined;) {
        // 取り出しと同時に controller と current を置く。stop・delete はこの間に割り込めない。
        run.abort = new AbortController();
        run.current = execute(id, run, text, run.abort.signal);
        await run.current;
        text = run.queue.shift();
      }
    } finally {
      // 削除して作り直された会話の状態を消さない。
      if (runs.get(id) === run) {
        runs.delete(id);
      }
    }
  }

  return {
    async put(id, config) {
      const current = await deps.store.get(id);
      if (current === undefined) {
        await deps.store.put(id, { config });
        return { conversation: { id, config }, created: true };
      }
      const same =
        current.config.model === config.model &&
        current.config.effort === config.effort &&
        current.config.systemPrompt === config.systemPrompt;
      if (same) {
        return {
          conversation: { id, config: current.config },
          created: false,
        };
      }
      // 実行は sessionId を I/O の後に書くが、store は同期なので、この get と put の間に割り込まれない。
      await deps.store.put(id, { ...current, config });
      const conversation = { id, config };
      deps.events.publish({ type: "conversation.updated", conversation });
      return { conversation, created: false };
    },
    async input(id, text) {
      if ((await deps.store.get(id)) === undefined) {
        return false;
      }
      const run = runs.get(id);
      if (run !== undefined) {
        run.queue.push(text);
        return true;
      }
      const started: Run = {
        queue: [text],
        abort: new AbortController(),
        deleted: false,
        current: Promise.resolve(),
      };
      runs.set(id, started);
      void drain(id, started);
      return true;
    },
    async stop(id) {
      if ((await deps.store.get(id)) === undefined) {
        return false;
      }
      const run = runs.get(id);
      if (run === undefined) {
        return true;
      }
      run.queue.length = 0;
      run.abort.abort();
      await run.current;
      return true;
    },
    async delete(id) {
      const record = await deps.store.get(id);
      if (record === undefined) {
        return false;
      }
      // 削除が失敗したら実行の状態には触らず、そのまま throw する。
      if (!(await deps.store.delete(id))) {
        return false;
      }
      // 削除の成功から実行の状態の取り外しまでの間に await を挟まない。
      // 以後の入力は 404、PUT は新しい会話になり、新しい会話の入力が古い実行の待ち行列に入らない。
      const run = runs.get(id);
      if (run !== undefined) {
        run.deleted = true;
        run.queue.length = 0;
        runs.delete(id);
        run.abort.abort();
      }
      const sessionIds = new Set<string>();
      if (record.sessionId !== undefined) {
        sessionIds.add(record.sessionId);
      }
      if (run !== undefined) {
        await run.current;
        if (run.sessionId !== undefined) {
          sessionIds.add(run.sessionId);
        }
      }
      for (const sessionId of sessionIds) {
        try {
          await deps.engine.forget(sessionId);
        } catch (err) {
          console.error(err);
        }
      }
      return true;
    },
    async running() {
      const ids = [...runs.keys()];
      const found: Conversation[] = [];
      for (const id of ids) {
        const record = await deps.store.get(id);
        if (record !== undefined) {
          found.push({ id, config: record.config });
        }
      }
      return found;
    },
  };
}
