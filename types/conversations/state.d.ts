import type { ApprovalAnswer, ApprovalRequest, QuestionReply, QuestionRequest } from "../engine/engine.ts";
import type { Conversation } from "../schemas/Conversation.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import type { Approval, Question } from "./conversations.ts";
export type EntryBase = {
    id: string;
    conversationId: string;
    run: Run;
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
export type Run = {
    queue: string[];
    pending: Set<Entry>;
    abort: AbortController;
    deleted: boolean;
    current: Promise<void>;
    sessionId?: string;
};
export declare function approvalOf(entry: ApprovalEntry, conversation: Conversation): Approval;
export declare function questionOf(entry: QuestionEntry, conversation: Conversation): Question;
export declare function requestedEvent(entry: Entry, conversation: Conversation): ServerEvent;
export declare function rejectedEvent(entry: Entry, conversation: Conversation, reason: "declined" | "expired" | "cancelled", comment?: string): ServerEvent;
export {};
