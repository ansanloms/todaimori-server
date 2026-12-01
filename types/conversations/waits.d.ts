import type { Ask } from "../engine/engine.ts";
import type { Conversation } from "../schemas/Conversation.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import type { Collection } from "../store/collection.ts";
import type { AnswerApprovalResult, AnswerQuestionResult, Approval, ApprovalAnswerInput, ConversationRecord, Question, QuestionAnswerInput } from "./conversations.ts";
import type { Entry, Run } from "./state.ts";
type PublishAll = (id: string, run: Run, make: (conversation: Conversation) => ServerEvent[]) => Promise<void>;
export declare function createWaits(deps: {
    store: Collection<ConversationRecord>;
    answerTimeoutMs: number;
    publishAll: PublishAll;
}): {
    detachAll: (run: Run) => Entry[];
    cancelAll: (id: string, run: Run) => Promise<void> | undefined;
    cancelledEvents: (cancelled: Entry[], conversation: Conversation) => ServerEvent[];
    askOf: (id: string, run: Run, signal: AbortSignal) => Ask;
    approvals: () => Promise<Approval[]>;
    questions: () => Promise<Question[]>;
    answerApproval: (id: string, answer: ApprovalAnswerInput) => Promise<AnswerApprovalResult>;
    answerQuestion: (id: string, answer: QuestionAnswerInput) => Promise<AnswerQuestionResult>;
};
export {};
