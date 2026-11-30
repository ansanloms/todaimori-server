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
  // 実行中の会話。接続直後の再現に使う。
  running(): Promise<Conversation[]>;
}

// 会話ごとに入力を 1 件ずつ直列に実行する。待ち行列と実行中の印はメモリだけに持つ。
export function createConversations(deps: {
  store: Collection<ConversationRecord>;
  events: EventHub;
  engine: Engine;
}): Conversations {
  const queues = new Map<string, string[]>();
  const runningIds = new Set<string>();

  // イベントに載せる会話は、流す時点の記録から作る。
  async function publish(
    id: string,
    make: (conversation: Conversation) => ServerEvent,
  ): Promise<void> {
    const record = await deps.store.get(id);
    if (record === undefined) {
      throw new Error(`${id}: 会話の記録が無い。`);
    }
    deps.events.publish(make({ id, config: record.config }));
  }

  async function saveSessionId(id: string, sessionId: string): Promise<void> {
    const record = await deps.store.get(id);
    if (record === undefined) {
      throw new Error(`${id}: 会話の記録が無い。`);
    }
    if (record.sessionId !== sessionId) {
      await deps.store.put(id, { ...record, sessionId });
    }
  }

  // 実行 1 回。例外は外へ出さない。
  async function execute(id: string, text: string): Promise<void> {
    try {
      await publish(id, (conversation) => ({
        type: "conversation.running",
        conversation,
      }));
      const record = await deps.store.get(id);
      if (record === undefined) {
        throw new Error(`${id}: 会話の記録が無い。`);
      }
      for await (const event of deps.engine.run({
        text,
        config: record.config,
        sessionId: record.sessionId,
      })) {
        if (event.type === "session") {
          await saveSessionId(id, event.sessionId);
        } else {
          await publish(id, (conversation) => ({
            type: "message.created",
            conversation,
            message: { id: randomUUID(), text: event.text },
          }));
        }
      }
    } catch (err) {
      console.error(err);
      try {
        // 原因は出さない。
        await publish(id, (conversation) => ({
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
    try {
      await publish(id, (conversation) => ({
        type: "conversation.idle",
        conversation,
      }));
    } catch (err) {
      console.error(err);
    }
  }

  // 待ち行列の先頭から 1 件ずつ実行する。実行の終わりごとに idle が流れる。
  async function drain(id: string, queue: string[]): Promise<void> {
    try {
      for (let text = queue.shift(); text !== undefined; text = queue.shift()) {
        await execute(id, text);
      }
    } finally {
      runningIds.delete(id);
      queues.delete(id);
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
      const queue = queues.get(id);
      if (queue !== undefined) {
        queue.push(text);
        return true;
      }
      const started = [text];
      queues.set(id, started);
      runningIds.add(id);
      void drain(id, started);
      return true;
    },
    async running() {
      const ids = [...runningIds];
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
