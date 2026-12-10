import * as v from "valibot";
import type {
  ApprovalAnswer,
  ApprovalRequest,
  QuestionReply,
  QuestionRequest,
} from "../engine/engine.ts";
import type { Approval } from "../schemas/Approval.ts";
import type { Conversation } from "../schemas/Conversation.ts";
import type { InputFile } from "../schemas/InputFile.ts";
import { conversationConfigSchema } from "../schemas/ConversationConfig.ts";
import type { Question } from "../schemas/Question.ts";
import type { QuestionAnswer } from "../schemas/QuestionAnswer.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";

// 保存する記録。sessionId は API に出さない。
export const conversationRecordSchema = v.object({
  config: conversationConfigSchema,
  sessionId: v.optional(v.string()),
});
export type ConversationRecord = v.InferOutput<typeof conversationRecordSchema>;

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

// 答えを待っている承認と質問。メモリだけに持つ。
export type EntryBase = {
  id: string;
  conversationId: string;
  run: Run;
  requestedAt: Temporal.Instant;
  expiresAt: Temporal.Instant;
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
export type Entry = ApprovalEntry | QuestionEntry;

// 会話ごとの実行の状態。メモリだけに持つ。
export type Run = {
  // 待たせた入力。
  queue: {
    text: string;
    files: InputFile[];
    correlationId?: string;
    synthetic?: boolean;
  }[];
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
  // 実行中の入力の correlationId。入力が付けていなければ無い。
  correlationId?: string;
};

// 応答の書式は ミリ秒までの ISO 8601 (.sssZ 固定)。
export const iso = (t: Temporal.Instant) =>
  t.toString({ smallestUnit: "millisecond" });

// correlationId が設定されているときだけ足す spread 用。
export const correlationIdOf = (
  correlationId: string | undefined,
): { correlationId?: string } =>
  correlationId === undefined ? {} : { correlationId };

export function runningEvent(
  conversation: Conversation,
  correlationId: string | undefined,
): ServerEvent {
  return {
    type: "conversation.running",
    conversation,
    ...correlationIdOf(correlationId),
  };
}

export function approvalOf(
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

export function questionOf(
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

export function requestedEvent(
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

export function rejectedEvent(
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
