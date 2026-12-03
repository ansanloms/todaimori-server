import { randomUUID } from "node:crypto";
import type { Ask } from "../engine/engine.ts";
import type { Logger } from "../logging/logging.ts";
import type { Approval } from "../schemas/Approval.ts";
import type { Conversation } from "../schemas/Conversation.ts";
import type { Question } from "../schemas/Question.ts";
import type { QuestionAnswer } from "../schemas/QuestionAnswer.ts";
import type { QuestionItem } from "../schemas/QuestionItem.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import type { Collection } from "../store/collection.ts";
import {
  approvalOf,
  iso,
  questionOf,
  rejectedEvent,
  requestedEvent,
} from "./state.ts";
import type {
  AnswerApprovalResult,
  AnswerQuestionResult,
  ApprovalAnswerInput,
  ConversationRecord,
  Entry,
  EntryBase,
  QuestionAnswerInput,
  Run,
} from "./state.ts";

type PublishAll = (
  id: string,
  run: Run,
  make: (conversation: Conversation) => ServerEvent[],
) => Promise<void>;

// reply の中身が質問に合うか。合わなければ理由を返す。
function checkReply(
  questions: QuestionItem[],
  answers: QuestionAnswer[],
): Extract<AnswerQuestionResult, { status: "invalid" }>["reason"] | undefined {
  if (answers.length !== questions.length) {
    return "countMismatch";
  }
  for (const [index, item] of questions.entries()) {
    const answer = answers[index];
    const known = new Set(item.options.map((option) => option.label));
    if ((answer.labels ?? []).some((label) => !known.has(label))) {
      return "labelUnknown";
    }
    if (
      !item.multiSelect &&
      ((answer.labels?.length ?? 0) > 1 ||
        (answer.labels !== undefined && answer.text !== undefined))
    ) {
      return "selectionInvalid";
    }
  }
  return undefined;
}

// 古い順。同時刻は id の昇順 (UTF-8 のバイト列の順)。
const byRequest = (a: Entry, b: Entry) =>
  Temporal.Instant.compare(a.requestedAt, b.requestedAt) ||
  Buffer.compare(Buffer.from(a.id), Buffer.from(b.id));

// 待ちを指す id。承認は todaimori.approval.id、質問は todaimori.question.id に載せる。
function idsOf(entry: Entry): Record<string, string> {
  return {
    "todaimori.conversation.id": entry.conversationId,
    ...(entry.kind === "approval"
      ? { "todaimori.approval.id": entry.id }
      : { "todaimori.question.id": entry.id }),
  };
}

// 承認と質問の待ち。
export function createWaits(deps: {
  now: () => Temporal.Instant;
  store: Collection<ConversationRecord>;
  answerTimeoutMs: number;
  publishAll: PublishAll;
  logger: Logger;
}) {
  const { publishAll, logger } = deps;
  // 答えを待っている承認と質問を、ID で引く。承認と質問の ID は混ざらない。
  const entries = new Map<string, Entry>();

  // 待ちを取り除く。timer も必ず消す。
  function detach(entry: Entry): void {
    clearTimeout(entry.timer);
    entries.delete(entry.id);
    entry.run.pending.delete(entry);
  }

  function detachAll(run: Run): Entry[] {
    const all = [...run.pending];
    all.forEach(detach);
    return all;
  }

  // 待ちを打ち切る理由 cancelled の拒否のイベント。
  function cancelledEvents(
    cancelled: Entry[],
    conversation: Conversation,
  ): ServerEvent[] {
    return cancelled.map((entry) =>
      rejectedEvent(entry, conversation, "cancelled"),
    );
  }

  // その実行の待ちを全部消し、cancelled の拒否を流す。発行の失敗は記録するだけで、呼び出し側へ出さない。
  // 待ちが無ければ何も流さない。待ちの settle は呼ばない。engine 側の問い合わせは、SDK が close の後に
  // options.signal を abort して打ち切る (canUseTool.ts)。
  // 待ちが無ければ undefined を返す。呼び出し側は await を挟まずに先へ進める (stop の中断が 1 tick も遅れない)。
  function cancelAll(id: string, run: Run): Promise<void> | undefined {
    const cancelled = detachAll(run);
    if (cancelled.length === 0) {
      return undefined;
    }
    logger.debug("実行の待ちを打ち切った。", {
      "todaimori.conversation.id": id,
      "todaimori.wait.cancelled_count": cancelled.length,
    });
    return publishAll(id, run, (conversation) =>
      cancelledEvents(cancelled, conversation),
    ).catch((err: unknown) =>
      logger.error("実行の待ち全部の打ち切りのイベントを流すのに失敗した。", {
        "todaimori.conversation.id": id,
        err,
      }),
    );
  }

  // 実行を終える。その待ちを reason で、同じ会話のほかの待ちを cancelled で打ち切り、実行を中断する。
  // 待たせた入力は捨てず、実行の終わり (idle) の後に続けて動く。
  async function endRun(
    entry: Entry,
    reason: "declined" | "expired",
  ): Promise<void> {
    const { run } = entry;
    const others = [...run.pending].filter((other) => other !== entry);
    detach(entry);
    others.forEach(detach);
    logger.info("承認・質問が断られたか期限が切れたので、実行を中断した。", {
      ...idsOf(entry),
      "todaimori.wait.reject_reason": reason,
      "todaimori.wait.cancelled_count": others.length,
    });
    // 公開の await の間に次の実行へ進んでも、この実行だけを中断するよう先に控える。
    const { abort, current } = run;
    try {
      await publishAll(entry.conversationId, run, (conversation) => [
        rejectedEvent(entry, conversation, reason),
        ...cancelledEvents(others, conversation),
      ]);
    } catch (err) {
      // 中断は適用済みなので、発行の失敗は呼び出し側へ出さない。
      logger.error(
        "拒否と、ほかの待ちの打ち切りのイベントを流すのに失敗した。中断は適用済みで続ける。",
        { ...idsOf(entry), err },
      );
    } finally {
      abort.abort();
    }
    await current;
  }

  // 実行が続く答え。待ちを消し、答えのイベントを流し、その会話に待ちが残っていなければ conversation.running を続ける。
  // イベントを流し終えてから、engine に答えを返す。
  async function continueRun(
    entry: Entry,
    event: (conversation: Conversation) => ServerEvent,
    settle: () => void,
  ): Promise<void> {
    const { run } = entry;
    detach(entry);
    const resumed = run.pending.size === 0;
    try {
      await publishAll(entry.conversationId, run, (conversation) => [
        event(conversation),
        ...(resumed
          ? [
              {
                type: "conversation.running" as const,
                conversation,
                ...(run.correlationId === undefined
                  ? {}
                  : { correlationId: run.correlationId }),
              },
            ]
          : []),
      ]);
    } catch (err) {
      // 答えは適用済みなので、発行の失敗は呼び出し側へ出さない。
      logger.error(
        "答えのイベントを流すのに失敗した。答えは適用済みで続ける。",
        { ...idsOf(entry), err },
      );
    } finally {
      settle();
    }
  }

  async function expire(entry: Entry): Promise<void> {
    // 答えや打ち切りで既に消えていれば、何もしない。
    if (entries.get(entry.id) === entry) {
      await endRun(entry, "expired");
    }
  }

  // 実行の中で承認と質問を作る。打ち切った実行 (中断・削除) の問い合わせは、何も流さず、答えも返さない。
  function open<E extends Entry>(
    id: string,
    run: Run,
    signal: AbortSignal,
    make: (base: Omit<EntryBase, "timer">, timer: EntryBase["timer"]) => E,
  ): void {
    if (signal.aborted || run.deleted) {
      logger.debug("打ち切った実行の問い合わせなので何もしなかった。", {
        "todaimori.conversation.id": id,
      });
      return;
    }
    const now = deps.now();
    const entry: E = make(
      {
        id: randomUUID(),
        conversationId: id,
        run,
        requestedAt: now,
        expiresAt: now.add({ milliseconds: Math.trunc(deps.answerTimeoutMs) }),
      },
      setTimeout(() => {
        expire(entry).catch((err: unknown) =>
          logger.error("期限切れの承認・質問の処理に失敗した。", {
            ...idsOf(entry),
            err,
          }),
        );
      }, deps.answerTimeoutMs),
    );
    entry.timer.unref();
    entries.set(entry.id, entry);
    run.pending.add(entry);
    // 承認の入力と質問の中身は機微になりうるので、debug にだけ載せる。
    if (entry.kind === "approval") {
      const attributes = {
        ...idsOf(entry),
        "todaimori.approval.tool_name": entry.request.toolName,
        "todaimori.approval.expires_at": iso(entry.expiresAt),
      };
      logger.info("承認を求めた。", attributes);
      // 入力は大きくなりうるので、debug が出るときだけ文字列にする。
      if (logger.enabled("DEBUG")) {
        logger.debug("承認を求めた。", {
          ...attributes,
          "todaimori.approval.input": JSON.stringify(entry.request.input),
        });
      }
    } else {
      const attributes = {
        ...idsOf(entry),
        "todaimori.question.item_count": entry.request.questions.length,
      };
      logger.info("質問を求めた。", attributes);
      if (logger.enabled("DEBUG")) {
        logger.debug("質問を求めた。", {
          ...attributes,
          "todaimori.question.items": JSON.stringify(entry.request.questions),
        });
      }
    }
    // 公開は待たない。store は同期で動く前提で、この requested は後続の答えや打ち切りのイベントより先に流れる。
    publishAll(id, run, (conversation) => [
      requestedEvent(entry, conversation),
    ]).catch((err: unknown) =>
      logger.error("承認・質問の要求のイベントを流すのに失敗した。", {
        ...idsOf(entry),
        err,
      }),
    );
  }

  function askOf(id: string, run: Run, signal: AbortSignal): Ask {
    return {
      approval: (request) =>
        new Promise((resolve) => {
          open(id, run, signal, (base, timer) => ({
            ...base,
            timer,
            kind: "approval",
            request,
            settle: resolve,
          }));
        }),
      question: (request) =>
        new Promise((resolve) => {
          open(id, run, signal, (base, timer) => ({
            ...base,
            timer,
            kind: "question",
            request,
            settle: resolve,
          }));
        }),
    };
  }

  // 種別が kind の待ちを、古い順に API の形で返す。
  async function pendingOf<K extends Entry["kind"], T>(
    kind: K,
    toApi: (
      entry: Extract<Entry, { kind: K }>,
      conversation: Conversation,
    ) => T,
  ): Promise<T[]> {
    const list = [...entries.values()]
      .filter(
        (entry): entry is Extract<Entry, { kind: K }> => entry.kind === kind,
      )
      .sort(byRequest);
    const found: T[] = [];
    for (const entry of list) {
      const record = await deps.store.get(entry.conversationId);
      // 取得の間に消えた待ちは含めない。
      if (record !== undefined && entries.get(entry.id) === entry) {
        found.push(
          toApi(entry, { id: entry.conversationId, config: record.config }),
        );
      }
    }
    return found;
  }

  const approvals = (): Promise<Approval[]> =>
    pendingOf("approval", approvalOf);
  const questions = (): Promise<Question[]> =>
    pendingOf("question", questionOf);

  async function answerApproval(
    id: string,
    answer: ApprovalAnswerInput,
  ): Promise<AnswerApprovalResult> {
    const entry = entries.get(id);
    if (entry === undefined || entry.kind !== "approval") {
      logger.debug("承認が無いので答えを断った。", {
        "todaimori.approval.id": id,
      });
      return { status: "notFound" };
    }
    if (answer.answer === "allowAlways" && entry.request.rules === undefined) {
      logger.debug("規則の無い承認に allowAlways が来たので断った。", {
        "todaimori.approval.id": id,
      });
      return { status: "rulesMissing" };
    }
    const approvalAttributes = {
      ...idsOf(entry),
      "todaimori.approval.answer": answer.answer,
    };
    logger.info("承認に答えが出た。", approvalAttributes);
    // 拒否の理由は機微になりうるので、debug にだけ載せる。
    logger.debug("承認に答えが出た。", {
      ...approvalAttributes,
      ...(answer.answer === "deny"
        ? { "todaimori.approval.comment": answer.comment }
        : {}),
    });
    if (answer.answer === "deny") {
      const { comment } = answer;
      if (comment === undefined) {
        await endRun(entry, "declined");
      } else {
        await continueRun(
          entry,
          (conversation) =>
            rejectedEvent(entry, conversation, "declined", comment),
          () => entry.settle({ answer: "deny", comment }),
        );
      }
    } else {
      await continueRun(
        entry,
        (conversation) => ({
          type: "approval.resolved",
          approval: approvalOf(entry, conversation),
        }),
        () => entry.settle({ answer: answer.answer }),
      );
    }
    return { status: "answered" };
  }

  // 質問への答えが出たことを残す。答えの中身と理由は機微になりうるので、debug にだけ載せる。
  function logAnswered(
    entry: Extract<Entry, { kind: "question" }>,
    answer: "reply" | "decline",
    sensitive: { answers?: QuestionAnswer[]; comment?: string },
  ): void {
    const attributes = {
      ...idsOf(entry),
      "todaimori.question.answer": answer,
    };
    logger.info("質問に答えが出た。", attributes);
    if (logger.enabled("DEBUG")) {
      logger.debug("質問に答えが出た。", {
        ...attributes,
        ...(sensitive.answers === undefined
          ? {}
          : {
              "todaimori.question.answers": JSON.stringify(sensitive.answers),
            }),
        ...(sensitive.comment === undefined
          ? {}
          : { "todaimori.question.comment": sensitive.comment }),
      });
    }
  }

  async function answerQuestion(
    id: string,
    answer: QuestionAnswerInput,
  ): Promise<AnswerQuestionResult> {
    const entry = entries.get(id);
    if (entry === undefined || entry.kind !== "question") {
      logger.debug("質問が無いので答えを断った。", {
        "todaimori.question.id": id,
      });
      return { status: "notFound" };
    }
    if (answer.answer === "reply") {
      const { answers } = answer;
      const reason = checkReply(entry.request.questions, answers);
      if (reason !== undefined) {
        if (logger.enabled("DEBUG")) {
          logger.debug("質問に合わない答えを断った。", {
            "todaimori.question.id": id,
            "todaimori.question.invalid_reason": reason,
            "todaimori.question.answers": JSON.stringify(answers),
          });
        }
        return { status: "invalid", reason };
      }
      logAnswered(entry, "reply", { answers });
      await continueRun(
        entry,
        (conversation) => ({
          type: "question.resolved",
          question: questionOf(entry, conversation),
          answers,
        }),
        () => entry.settle({ answer: "reply", answers }),
      );
    } else {
      const { comment } = answer;
      logAnswered(entry, "decline", { comment });
      await continueRun(
        entry,
        (conversation) =>
          rejectedEvent(entry, conversation, "declined", comment),
        () =>
          entry.settle({
            answer: "decline",
            ...(comment === undefined ? {} : { comment }),
          }),
      );
    }
    return { status: "answered" };
  }

  return {
    detachAll,
    cancelAll,
    cancelledEvents,
    askOf,
    approvals,
    questions,
    answerApproval,
    answerQuestion,
  };
}
