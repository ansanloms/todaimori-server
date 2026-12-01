import type {
  ApprovalAnswer,
  ApprovalRequest,
  QuestionReply,
  QuestionRequest,
} from "../engine/engine.ts";
import type { Conversation } from "../schemas/Conversation.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import type { Approval, Question } from "./conversations.ts";

// 答えを待っている承認と質問。メモリだけに持つ。
export type EntryBase = {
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
export type Entry = ApprovalEntry | QuestionEntry;

// 会話ごとの実行の状態。メモリだけに持つ。
export type Run = {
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

const iso = (ms: number) => new Date(ms).toISOString();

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
