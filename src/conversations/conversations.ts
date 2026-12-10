import { randomUUID } from "node:crypto";
import type { Engine } from "../engine/engine.ts";
import type { EventHub } from "../events/events.ts";
import type { Logger } from "../logging/logging.ts";
import type { Approval } from "../schemas/Approval.ts";
import type { Conversation } from "../schemas/Conversation.ts";
import type { ConversationConfig } from "../schemas/ConversationConfig.ts";
import type { InputFile } from "../schemas/InputFile.ts";
import type { Question } from "../schemas/Question.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import { conversationConfigEntries } from "../schemas/ConversationConfig.ts";
import type { Collection } from "../store/collection.ts";
import type {
  AnswerApprovalResult,
  AnswerQuestionResult,
  ApprovalAnswerInput,
  ConversationRecord,
  QuestionAnswerInput,
  Run,
} from "./state.ts";
import { correlationIdOf, runningEvent } from "./state.ts";
import { createWaits } from "./waits.ts";

export { conversationRecordSchema } from "./state.ts";
export type { ConversationRecord } from "./state.ts";

// failure の detail の長さの上限 (UTF-16 code unit。切った印を含む)。
const MAX_FAILURE_DETAIL_LENGTH = 1000;

// 例外の文を detail にする。上限を超えたら切り、切った印 `…` を末尾に付ける。
// 空文字なら undefined を返す。文字列にできない値が投げられたときや、文を文字列として取り出せないときも undefined を返す。
// サロゲートペアの途中では切らない。
function failureDetail(err: unknown): string | undefined {
  let text: unknown;
  try {
    text = err instanceof Error ? err.message : String(err);
  } catch {
    return undefined;
  }
  if (typeof text !== "string") {
    return undefined;
  }
  if (text.length <= MAX_FAILURE_DETAIL_LENGTH) {
    return text === "" ? undefined : text;
  }
  let end = MAX_FAILURE_DETAIL_LENGTH - 1;
  const last = text.charCodeAt(end - 1);
  if (last >= 0xd800 && last <= 0xdbff) {
    end -= 1;
  }
  return `${text.slice(0, end)}…`;
}

// 記録が無ければ例外を投げる。
function requireRecord(
  id: string,
  record: ConversationRecord | undefined,
): ConversationRecord {
  if (record === undefined) {
    throw new Error(`${id}: 会話の記録が無い。`);
  }
  return record;
}

const configKeys = Object.keys(
  conversationConfigEntries,
) as (keyof ConversationConfig)[];

// 設定が同じか。schema の key から取るので、field が増えても比較から漏れない。
const sameConfig = (a: ConversationConfig, b: ConversationConfig) =>
  configKeys.every((key) => a[key] === b[key]);

// 会話の作成・設定の置き換えと、入力に対する AI の実行。HTTP を知らない。
export interface Conversations {
  // 作成または設定の置き換え。内容が変わったときだけ conversation.updated を流す。
  put(
    id: string,
    config: ConversationConfig,
  ): Promise<{ conversation: Conversation; created: boolean }>;
  // 会話の今の設定。会話が無ければ undefined。
  get(id: string): Promise<Conversation | undefined>;
  // 会話が無ければ "notFound"。会話が在って close の後なら "closing" を返し、積まず実行も始めない。
  // それ以外は待ち行列に積んで "accepted" を返し、実行の完了は待たない。
  input(
    id: string,
    text: string,
    files?: InputFile[],
    correlationId?: string,
    synthetic?: boolean,
  ): Promise<"accepted" | "notFound" | "closing">;
  // 会話が無ければ false。在れば message.posted を流して true を返す。実行中かどうかは見ず、実行にも待ち行列にも触らない。
  post(id: string, text: string): Promise<boolean>;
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
  running(): Promise<{ conversation: Conversation; correlationId?: string }[]>;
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
  logger: Logger;
  // 時刻の取り方。テストから固定できるようにする。
  now?: () => Temporal.Instant;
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
    const { config } = requireRecord(id, record);
    for (const event of make({ id, config })) {
      deps.events.publish(event);
    }
  }

  const waits = createWaits({
    // ミリ秒に切り捨てる。応答の requestedAt と並び順を、同じ精度で揃える。
    now: () =>
      (deps.now ?? Temporal.Now.instant)().round({
        smallestUnit: "millisecond",
        roundingMode: "floor",
      }),
    store: deps.store,
    answerTimeoutMs: deps.answerTimeoutMs,
    publishAll,
    logger: deps.logger,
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
    const found = requireRecord(id, record);
    if (found.sessionId !== sessionId) {
      await deps.store.put(id, { ...found, sessionId });
      deps.logger.debug("session を記録した。", {
        "todaimori.conversation.id": id,
        "todaimori.engine.session.id": sessionId,
      });
    }
  }

  // 実行 1 回。例外は外へ出さない。
  async function execute(
    id: string,
    run: Run,
    input: {
      text: string;
      files: InputFile[];
      correlationId?: string;
      synthetic?: boolean;
    },
    signal: AbortSignal,
  ): Promise<void> {
    // engine には渡さない。
    const { correlationId, ...engineInput } = input;
    const withCorrelationId = correlationIdOf(correlationId);
    const startedAt = performance.now();
    // engine から受け取った応答の数。
    let messageCount = 0;
    try {
      await publish(id, run, (conversation) =>
        runningEvent(conversation, correlationId),
      );
      const record = await deps.store.get(id);
      // 始める前に中断が来たら、engine を呼ばずに終える。
      if (signal.aborted) {
        deps.logger.debug("始める前に中断したので engine を呼ばなかった。", {
          "todaimori.conversation.id": id,
        });
      } else {
        const { config, sessionId } = requireRecord(id, record);
        deps.logger.debug("実行を始めた。", {
          "todaimori.conversation.id": id,
          "todaimori.engine.session.id": sessionId,
          "todaimori.conversation.model": config.model,
        });
        for await (const event of deps.engine.run({
          ...engineInput,
          config,
          sessionId,
          signal,
          ask: waits.askOf(id, run, signal),
        })) {
          if (event.type === "session") {
            await saveSessionId(id, run, event.sessionId);
          } else if (event.type === "delta") {
            // 断片は messageCount に数えず、ログにも出さない。
            await publish(id, run, (conversation) => ({
              type: "message.delta",
              conversation,
              message: { id: event.messageId },
              text: event.text,
              ...withCorrelationId,
            }));
          } else {
            await publish(id, run, (conversation) => ({
              type: "message.created",
              conversation,
              message: { id: event.messageId, text: event.text },
              ...withCorrelationId,
            }));
            messageCount += 1;
            // 応答の本文は機微になりうるので、debug にだけ載せる。
            deps.logger.debug("応答を流した。", {
              "todaimori.conversation.id": id,
              "todaimori.message.text_length": event.text.length,
              "todaimori.message.text": event.text,
            });
          }
        }
      }
    } catch (err) {
      deps.logger.error("会話の実行に失敗した。", {
        "todaimori.conversation.id": id,
        err,
      });
      // 中断した実行と、削除した会話の実行は failure にしない。
      if (!signal.aborted && !run.deleted) {
        try {
          // 原因の文を載せる。
          // 文には AI の応答の断片が入りうるので、長さを切る。
          const detail = failureDetail(err);
          await publish(id, run, (conversation) => ({
            type: "failure",
            conversation,
            failure: {
              type: "about:blank",
              title: "Internal Server Error",
              status: 500,
              ...(detail === undefined ? {} : { detail }),
            },
            ...withCorrelationId,
          }));
        } catch (publishErr) {
          deps.logger.error("実行の失敗 (failure) を流すのに失敗した。", {
            "todaimori.conversation.id": id,
            err: publishErr,
          });
        }
      }
    }
    // 待ちが残っていれば (実行の失敗)、failure の後に打ち切る。
    const cancelling = waits.cancelAll(id, run);
    if (cancelling !== undefined) {
      await cancelling;
    }
    try {
      await publish(id, run, (conversation) => ({
        type: "conversation.idle",
        conversation,
        ...withCorrelationId,
      }));
    } catch (err) {
      deps.logger.error("実行の終わり (idle) を流すのに失敗した。", {
        "todaimori.conversation.id": id,
        err,
      });
    }
    deps.logger.info("実行を終えた。", {
      "todaimori.conversation.id": id,
      "todaimori.run.duration_ms": Math.round(performance.now() - startedAt),
      "todaimori.run.message_count": messageCount,
      "todaimori.run.aborted": signal.aborted,
    });
  }

  // 待ち行列の先頭から 1 件ずつ実行する。実行の終わりごとに idle が流れる。
  async function drain(id: string, run: Run): Promise<void> {
    try {
      for (let input = run.queue.shift(); input !== undefined;) {
        // 取り出しと同時に controller と current を置く。stop・delete はこの間に割り込めない。
        run.abort = new AbortController();
        run.correlationId = input.correlationId;
        run.current = execute(id, run, input, run.abort.signal);
        await run.current;
        input = run.queue.shift();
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
    const discardedCount = run.queue.length;
    run.queue.length = 0;
    // 公開の await の間に実行が進んでも、この実行だけを中断するよう先に控える。
    const { abort, current } = run;
    const cancelling = waits.cancelAll(id, run);
    if (cancelling !== undefined) {
      await cancelling;
    }
    abort.abort();
    deps.logger.info("会話の実行を止めた。", {
      "todaimori.conversation.id": id,
      "todaimori.conversation.discarded_count": discardedCount,
    });
    await current;
  }

  return {
    async put(id, config) {
      // system prompt は機微になりうるので、debug にだけ載せる。
      deps.logger.debug("会話の設定を受け取った。", {
        "todaimori.conversation.id": id,
        "todaimori.conversation.system_prompt": config.systemPrompt,
      });
      const current = await deps.store.get(id);
      const attributes = {
        "todaimori.conversation.id": id,
        "todaimori.conversation.model": config.model,
        "todaimori.conversation.effort": config.effort,
        "todaimori.conversation.system_prompt_length":
          config.systemPrompt?.length,
      };
      if (current === undefined) {
        await deps.store.put(id, { config });
        deps.logger.info("会話を作った。", attributes);
        return { conversation: { id, config }, created: true };
      }
      if (sameConfig(current.config, config)) {
        deps.logger.debug("設定が同じなので置き換えなかった。", {
          "todaimori.conversation.id": id,
        });
        return {
          conversation: { id, config: current.config },
          created: false,
        };
      }
      // 実行は sessionId を I/O の後に書くが、store は同期なので、この get と put の間に割り込まれない。
      await deps.store.put(id, { ...current, config });
      deps.logger.info("会話の設定を置き換えた。", attributes);
      const conversation = { id, config };
      deps.events.publish({ type: "conversation.updated", conversation });
      return { conversation, created: false };
    },
    async get(id) {
      const record = await deps.store.get(id);
      return record === undefined ? undefined : { id, config: record.config };
    },
    async input(id, text, files = [], correlationId, synthetic) {
      // 本文は機微になりうるので、debug にだけ載せる。
      deps.logger.debug("入力を受け取った。", {
        "todaimori.conversation.id": id,
        "todaimori.message.text": text,
      });
      if ((await deps.store.get(id)) === undefined) {
        deps.logger.debug("会話が無いので入力を断った。", {
          "todaimori.conversation.id": id,
        });
        return "notFound";
      }
      // この確認から runs の更新までの間に await を挟まない。
      if (closing) {
        deps.logger.warn("server が止まる途中なので入力を断った。", {
          "todaimori.conversation.id": id,
        });
        return "closing";
      }
      const accepted = {
        "todaimori.conversation.id": id,
        "todaimori.message.text_length": text.length,
        "todaimori.input.file_count": files.length,
        ...(correlationId === undefined
          ? {}
          : { "todaimori.input.correlation_id": correlationId }),
      };
      const queued = {
        text,
        files,
        ...correlationIdOf(correlationId),
        ...(synthetic === undefined ? {} : { synthetic }),
      };
      const run = runs.get(id);
      if (run !== undefined) {
        run.queue.push(queued);
        deps.logger.info("入力を受け付けた。", accepted);
        deps.logger.debug("実行中なので入力を待ち行列に積んだ。", {
          "todaimori.conversation.id": id,
          "todaimori.conversation.queued_count": run.queue.length,
        });
        return "accepted";
      }
      const started: Run = {
        queue: [queued],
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
          deps.logger.error("会話の入力の処理が例外で終わった。", {
            "todaimori.conversation.id": id,
            err,
          });
        },
      );
      deps.logger.info("入力を受け付けた。", accepted);
      return "accepted";
    },
    async close() {
      closing = true;
      deps.logger.info("会話の入力を締め切った。", {
        "todaimori.conversation.running_count": runs.size,
      });
      for (const run of runs.values()) {
        run.queue.length = 0;
      }
      await Promise.allSettled(drains);
    },
    async stopAll() {
      const runningCount = runs.size;
      await Promise.all(
        [...runs.entries()].map(([id, run]) => stopRun(id, run)),
      );
      deps.logger.info("全会話の実行を止めた。", {
        "todaimori.conversation.running_count": runningCount,
      });
    },
    async post(id, text) {
      // 本文は機微になりうるので、debug にだけ載せる。
      deps.logger.debug("文を受け取った。", {
        "todaimori.conversation.id": id,
        "todaimori.message.text": text,
      });
      const record = await deps.store.get(id);
      if (record === undefined) {
        deps.logger.debug("会話が無いので文を断った。", {
          "todaimori.conversation.id": id,
        });
        return false;
      }
      deps.events.publish({
        type: "message.posted",
        conversation: { id, config: record.config },
        message: { id: randomUUID(), text },
      });
      deps.logger.info("文を流した。", {
        "todaimori.conversation.id": id,
        "todaimori.message.text_length": text.length,
      });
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
        // 公開の await を挟まず、ここで流す。
        for (const event of waits.cancelledEvents(waits.detachAll(run), {
          id,
          config: record.config,
        })) {
          deps.events.publish(event);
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
          deps.logger.debug("engine の session を消した。", {
            "todaimori.conversation.id": id,
            "todaimori.engine.session.id": sessionId,
          });
        } catch (err) {
          deps.logger.error("engine の session を消すのに失敗した。", {
            "todaimori.conversation.id": id,
            "todaimori.engine.session.id": sessionId,
            err,
          });
        }
      }
      deps.logger.info("会話を消した。", {
        "todaimori.conversation.id": id,
        "todaimori.engine.session_count": sessionIds.size,
      });
      return true;
    },
    async running() {
      // 答えを待つ会話は、承認と質問のイベントで分かるので含めない。
      const targets = [...runs.entries()].filter(
        ([, run]) => run.pending.size === 0,
      );
      const found: { conversation: Conversation; correlationId?: string }[] =
        [];
      for (const [id, run] of targets) {
        const record = await deps.store.get(id);
        if (record !== undefined) {
          found.push({
            conversation: { id, config: record.config },
            ...correlationIdOf(run.correlationId),
          });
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
