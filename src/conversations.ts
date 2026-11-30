import { randomUUID } from "node:crypto";
import * as v from "valibot";
import type {
  ApprovalAnswer,
  ApprovalRequest,
  Ask,
  Engine,
  QuestionAnswer,
  QuestionItem,
  QuestionReply,
  QuestionRequest,
} from "./engine.ts";
import type { EventHub } from "./events.ts";
import type { approvalSchema } from "./schemas/Approval.ts";
import type { Conversation } from "./schemas/Conversation.ts";
import type { ConversationConfig } from "./schemas/ConversationConfig.ts";
import type { questionSchema } from "./schemas/Question.ts";
import type { ServerEvent } from "./schemas/ServerEvent.ts";
import { conversationConfigSchema } from "./schemas/ConversationConfig.ts";
import type { Collection } from "./store/collection.ts";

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
  // 会話が無ければ false。あれば待ち行列に積んで true を返し、実行の完了は待たない。
  input(id: string, text: string): Promise<boolean>;
  // 会話が無ければ false。実行中なら待たせた入力を捨てて中断し、idle を流し終えてから true を返す。
  // 実行中でなければ何も流さずに true を返す。文脈は残す。
  stop(id: string): Promise<boolean>;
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

// 答えを待っている承認と質問。メモリだけに持つ。
type EntryBase = {
  id: string;
  conversationId: string;
  run: Run;
  // epoch ミリ秒。
  requestedAt: number;
  expiresAt: number;
  timer: ReturnType<typeof setTimeout>;
};
type ApprovalEntry = EntryBase & {
  kind: "approval";
  request: ApprovalRequest;
  settle: (answer: ApprovalAnswer) => void;
};
type QuestionEntry = EntryBase & {
  kind: "question";
  request: QuestionRequest;
  settle: (reply: QuestionReply) => void;
};
type Entry = ApprovalEntry | QuestionEntry;

// 会話ごとの実行の状態。メモリだけに持つ。
type Run = {
  // 待たせた入力。
  queue: string[];
  // 答えを待っている承認と質問。要求の順。
  pending: Set<Entry>;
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
  // 承認と質問の期限 (ミリ秒)。
  answerTimeoutMs: number;
}): Conversations {
  const runs = new Map<string, Run>();
  // 答えを待っている承認と質問を、ID で引く。承認と質問の ID は混ざらない。
  const entries = new Map<string, Entry>();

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

  function publish(
    id: string,
    run: Run,
    make: (conversation: Conversation) => ServerEvent,
  ): Promise<void> {
    return publishAll(id, run, (conversation) => [make(conversation)]);
  }

  const iso = (ms: number) => new Date(ms).toISOString();

  function approvalOf(
    entry: ApprovalEntry,
    conversation: Conversation,
  ): Approval {
    const { request } = entry;
    return {
      id: entry.id,
      conversation,
      toolName: request.toolName,
      input: request.input,
      ...(request.description === undefined
        ? {}
        : { description: request.description }),
      ...(request.rules === undefined ? {} : { rules: request.rules }),
      requestedAt: iso(entry.requestedAt),
      expiresAt: iso(entry.expiresAt),
    };
  }

  function questionOf(
    entry: QuestionEntry,
    conversation: Conversation,
  ): Question {
    return {
      id: entry.id,
      conversation,
      questions: entry.request.questions,
      requestedAt: iso(entry.requestedAt),
      expiresAt: iso(entry.expiresAt),
    };
  }

  function requestedEvent(
    entry: Entry,
    conversation: Conversation,
  ): ServerEvent {
    return entry.kind === "approval"
      ? {
          type: "approval.requested",
          approval: approvalOf(entry, conversation),
        }
      : {
          type: "question.requested",
          question: questionOf(entry, conversation),
        };
  }

  function rejectedEvent(
    entry: Entry,
    conversation: Conversation,
    reason: "declined" | "expired" | "cancelled",
    comment?: string,
  ): ServerEvent {
    const extra = comment === undefined ? {} : { comment };
    return entry.kind === "approval"
      ? {
          type: "approval.rejected",
          approval: approvalOf(entry, conversation),
          reason,
          ...extra,
        }
      : {
          type: "question.rejected",
          question: questionOf(entry, conversation),
          reason,
          ...extra,
        };
  }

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
    // 公開の await の間に次の実行へ進んでも、この実行だけを中断するよう先に控える。
    const { abort, current } = run;
    try {
      await publishAll(entry.conversationId, run, (conversation) => [
        rejectedEvent(entry, conversation, reason),
        ...others.map((other) =>
          rejectedEvent(other, conversation, "cancelled"),
        ),
      ]);
    } catch (err) {
      // 中断は適用済みなので、発行の失敗は呼び出し側へ出さない。
      console.error(err);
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
          ? [{ type: "conversation.running" as const, conversation }]
          : []),
      ]);
    } catch (err) {
      // 答えは適用済みなので、発行の失敗は呼び出し側へ出さない。
      console.error(err);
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
      return;
    }
    const now = Date.now();
    const entry: E = make(
      {
        id: randomUUID(),
        conversationId: id,
        run,
        requestedAt: now,
        expiresAt: now + deps.answerTimeoutMs,
      },
      setTimeout(() => {
        expire(entry).catch(console.error);
      }, deps.answerTimeoutMs),
    );
    entry.timer.unref();
    entries.set(entry.id, entry);
    run.pending.add(entry);
    publish(id, run, (conversation) =>
      requestedEvent(entry, conversation),
    ).catch(console.error);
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

  // reply の中身が質問に合うか。合わなければ理由を返す。
  function checkReply(
    questions: QuestionItem[],
    answers: QuestionAnswer[],
  ):
    | Extract<AnswerQuestionResult, { status: "invalid" }>["reason"]
    | undefined {
    if (answers.length !== questions.length) {
      return "countMismatch";
    }
    for (const [index, item] of questions.entries()) {
      const answer = answers[index]!;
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
    a.requestedAt - b.requestedAt ||
    Buffer.compare(Buffer.from(a.id), Buffer.from(b.id));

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
          ask: askOf(id, run, signal),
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
    const leftover = detachAll(run);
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
        pending: new Set(),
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
      // 公開の await の間に実行が進んでも、この実行だけを中断するよう先に控える。
      const { abort, current } = run;
      const cancelled = detachAll(run);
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
        for (const entry of detachAll(run)) {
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
    async approvals() {
      const list = [...entries.values()]
        .filter((entry) => entry.kind === "approval")
        .sort(byRequest);
      const found: Approval[] = [];
      for (const entry of list) {
        const record = await deps.store.get(entry.conversationId);
        // 取得の間に消えた待ちは含めない。
        if (record !== undefined && entries.get(entry.id) === entry) {
          found.push(
            approvalOf(entry, {
              id: entry.conversationId,
              config: record.config,
            }),
          );
        }
      }
      return found;
    },
    async questions() {
      const list = [...entries.values()]
        .filter((entry) => entry.kind === "question")
        .sort(byRequest);
      const found: Question[] = [];
      for (const entry of list) {
        const record = await deps.store.get(entry.conversationId);
        if (record !== undefined && entries.get(entry.id) === entry) {
          found.push(
            questionOf(entry, {
              id: entry.conversationId,
              config: record.config,
            }),
          );
        }
      }
      return found;
    },
    async answerApproval(id, answer) {
      const entry = entries.get(id);
      if (entry === undefined || entry.kind !== "approval") {
        return { status: "notFound" };
      }
      if (
        answer.answer === "allowAlways" &&
        entry.request.rules === undefined
      ) {
        return { status: "rulesMissing" };
      }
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
    },
    async answerQuestion(id, answer) {
      const entry = entries.get(id);
      if (entry === undefined || entry.kind !== "question") {
        return { status: "notFound" };
      }
      if (answer.answer === "reply") {
        const { answers } = answer;
        const reason = checkReply(entry.request.questions, answers);
        if (reason !== undefined) {
          return { status: "invalid", reason };
        }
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
    },
  };
}
