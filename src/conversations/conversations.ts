import { randomUUID } from "node:crypto";
import * as v from "valibot";
import type { Engine, QuestionAnswer } from "../engine/engine.ts";
import type { EventHub } from "../events/events.ts";
import type { approvalSchema } from "../schemas/Approval.ts";
import type { Conversation } from "../schemas/Conversation.ts";
import type { ConversationConfig } from "../schemas/ConversationConfig.ts";
import type { questionSchema } from "../schemas/Question.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import { conversationConfigSchema } from "../schemas/ConversationConfig.ts";
import type { Collection } from "../store/collection.ts";
import type { Run } from "./state.ts";
import { rejectedEvent } from "./state.ts";
import { createWaits } from "./waits.ts";

// 保存する記録。sessionId は API に出さない。
export const conversationRecordSchema = v.object({
  config: conversationConfigSchema,
  sessionId: v.optional(v.string()),
});
export type ConversationRecord = v.InferOutput<typeof conversationRecordSchema>;

export type Approval = v.InferOutput<typeof approvalSchema>;
export type Question = v.InferOutput<typeof questionSchema>;

// 承認への答え。comment は deny のときだけ付ける。
export type ApprovalAnswerInput =
  | { answer: "allow" | "allowAlways" }
  | { answer: "deny"; comment?: string };
// 質問への答え。comment は decline のときだけ付ける。
export type QuestionAnswerInput =
  | { answer: "reply"; answers: QuestionAnswer[] }
  | { answer: "decline"; comment?: string };

// 承認への答えの結果。rulesMissing は、rules の無い承認への allowAlways で、承認は消えない。
export type AnswerApprovalResult =
  | { status: "answered" }
  | { status: "notFound" }
  | { status: "rulesMissing" };
// 質問への答えの結果。invalid は reply の中身が合わない場合で、質問は消えない。
// countMismatch は answers の個数、labelUnknown は options に無い label、
// selectionInvalid は multiSelect と labels・text の組み合わせの違反である。
export type AnswerQuestionResult =
  | { status: "answered" }
  | { status: "notFound" }
  | {
      status: "invalid";
      reason: "countMismatch" | "labelUnknown" | "selectionInvalid";
    };

// 会話の作成・設定の置き換えと、入力に対する AI の実行。HTTP を知らない。
export interface Conversations {
  // 作成または設定の置き換え。内容が変わったときだけ conversation.updated を流す。
  put(
    id: string,
    config: ConversationConfig,
  ): Promise<{ conversation: Conversation; created: boolean }>;
  // 会話が無ければ "notFound"。会話が在って close の後なら "closing" を返し、積まず実行も始めない。
  // それ以外は待ち行列に積んで "accepted" を返し、実行の完了は待たない。
  input(id: string, text: string): Promise<"accepted" | "notFound" | "closing">;
  // 会話が無ければ false。実行中なら待たせた入力を捨てて中断し、idle を流し終えてから true を返す。
  // 実行中でなければ何も流さずに true を返す。文脈は残す。
  stop(id: string): Promise<boolean>;
  // 止まる合図を受けた後の graceful 用。以後の input を "closing" で断り、待たせた入力を捨てて、
  // 実行中の実行が終わるのを待ってから解決する。承認と質問の待ちには触らず、イベントも流さない。
  // 実行中が無ければすぐ解決する。2 回呼んでもよい。
  close(): Promise<void>;
  // 止まる合図をもう一度受けた後の用。全会話に stop と同じ処理を当て、全部の完了を待ってから解決する。
  stopAll(): Promise<void>;
  // 会話が無ければ false (get の後に記録が消えていた場合も false)。記録を消し、待たせた入力を捨て、
  // 実行中なら中断して、終わるのを待ってから engine の session を消し、true を返す。
  // 待っている承認と質問の打ち切り (approval.rejected・question.rejected、理由 cancelled) は流す。conversation.idle は流さない。
  // store の削除が throw したら throw する。
  delete(id: string): Promise<boolean>;
  // 答えを待っていない実行中の会話。接続直後の再現に使う。
  running(): Promise<Conversation[]>;
  // 待っている承認と質問。requestedAt の古い順、同時刻は id の昇順 (UTF-8 のバイト列の順)。
  approvals(): Promise<Approval[]>;
  questions(): Promise<Question[]>;
  // 承認への答え。先着で確定し、承認を消す。
  // comment の無い deny は、実行を終える (待たせた入力は捨てず、続けて実行する)。
  answerApproval(
    id: string,
    answer: ApprovalAnswerInput,
  ): Promise<AnswerApprovalResult>;
  // 質問への答え。先着で確定し、質問を消す。
  answerQuestion(
    id: string,
    answer: QuestionAnswerInput,
  ): Promise<AnswerQuestionResult>;
}

// 会話ごとに入力を 1 件ずつ直列に実行する。
export function createConversations(deps: {
  store: Collection<ConversationRecord>;
  events: EventHub;
  engine: Engine;
  // 承認と質問の期限 (ミリ秒)。
  answerTimeoutMs: number;
}): Conversations {
  const runs = new Map<string, Run>();
  // 始めた drain。close が終わりを待つ。
  const drains = new Set<Promise<void>>();
  // close の後は true。
  let closing = false;

  // イベントに載せる会話は、流す時点の記録から作る。
  // 削除した会話の実行は何も流さない (同じ ID で作り直された会話にも流さない)。
  // 複数のイベントは、間に何も挟まずに順に流す。イベントの順序はここで決まる。
  async function publishAll(
    id: string,
    run: Run,
    make: (conversation: Conversation) => ServerEvent[],
  ): Promise<void> {
    const record = await deps.store.get(id);
    if (run.deleted) {
      return;
    }
    if (record === undefined) {
      throw new Error(`${id}: 会話の記録が無い。`);
    }
    for (const event of make({ id, config: record.config })) {
      deps.events.publish(event);
    }
  }

  const waits = createWaits({
    store: deps.store,
    answerTimeoutMs: deps.answerTimeoutMs,
    publishAll,
  });

  function publish(
    id: string,
    run: Run,
    make: (conversation: Conversation) => ServerEvent,
  ): Promise<void> {
    return publishAll(id, run, (conversation) => [make(conversation)]);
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
          ask: waits.askOf(id, run, signal),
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
    // 待ちが残っていれば (実行の失敗)、failure の後に打ち切る。
    const leftover = waits.detachAll(run);
    if (leftover.length > 0) {
      try {
        await publishAll(id, run, (conversation) =>
          leftover.map((entry) =>
            rejectedEvent(entry, conversation, "cancelled"),
          ),
        );
      } catch (err) {
        console.error(err);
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

  // stop の中身。会話の有無の確認は呼び出し側が済ませる。
  async function stopRun(id: string, run: Run): Promise<void> {
    run.queue.length = 0;
    // 公開の await の間に実行が進んでも、この実行だけを中断するよう先に控える。
    const { abort, current } = run;
    const cancelled = waits.detachAll(run);
    try {
      if (cancelled.length > 0) {
        await publishAll(id, run, (conversation) =>
          cancelled.map((entry) =>
            rejectedEvent(entry, conversation, "cancelled"),
          ),
        );
      }
    } catch (err) {
      // 待ちは外し済みなので、発行の失敗は呼び出し側へ出さない。
      console.error(err);
    } finally {
      abort.abort();
    }
    await current;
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
        return "notFound";
      }
      // この確認から runs の更新までの間に await を挟まない。
      if (closing) {
        return "closing";
      }
      const run = runs.get(id);
      if (run !== undefined) {
        run.queue.push(text);
        return "accepted";
      }
      const started: Run = {
        queue: [text],
        pending: new Set(),
        abort: new AbortController(),
        deleted: false,
        current: Promise.resolve(),
      };
      runs.set(id, started);
      const draining = drain(id, started);
      drains.add(draining);
      void draining.then(
        () => drains.delete(draining),
        (err) => {
          drains.delete(draining);
          console.error(err);
        },
      );
      return "accepted";
    },
    async close() {
      closing = true;
      for (const run of runs.values()) {
        run.queue.length = 0;
      }
      await Promise.allSettled(drains);
    },
    async stopAll() {
      await Promise.all(
        [...runs.entries()].map(([id, run]) => stopRun(id, run)),
      );
    },
    async stop(id) {
      if ((await deps.store.get(id)) === undefined) {
        return false;
      }
      const run = runs.get(id);
      if (run === undefined) {
        return true;
      }
      await stopRun(id, run);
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
        // 打ち切りのイベントには、消す前の会話の内容を載せる。
        for (const entry of waits.detachAll(run)) {
          deps.events.publish(
            rejectedEvent(entry, { id, config: record.config }, "cancelled"),
          );
        }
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
      // 答えを待つ会話は、承認と質問のイベントで分かるので含めない。
      const ids = [...runs.entries()]
        .filter(([, run]) => run.pending.size === 0)
        .map(([id]) => id);
      const found: Conversation[] = [];
      for (const id of ids) {
        const record = await deps.store.get(id);
        if (record !== undefined) {
          found.push({ id, config: record.config });
        }
      }
      return found;
    },
    approvals: waits.approvals,
    questions: waits.questions,
    answerApproval: waits.answerApproval,
    answerQuestion: waits.answerQuestion,
  };
}
