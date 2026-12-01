import type { Ask } from "../engine/engine.ts";
import type { Conversation } from "../schemas/Conversation.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import type { Collection } from "../store/collection.ts";
import type { AnswerApprovalResult, AnswerQuestionResult, ApprovalAnswerInput, ConversationRecord, QuestionAnswerInput } from "./conversations.ts";
import type { Entry, Run } from "./state.ts";
type PublishAll = (id: string, run: Run, make: (conversation: Conversation) => ServerEvent[]) => Promise<void>;
export declare function createWaits(deps: {
    store: Collection<ConversationRecord>;
    answerTimeoutMs: number;
    publishAll: PublishAll;
}): {
    detachAll: (run: Run) => Entry[];
    askOf: (id: string, run: Run, signal: AbortSignal) => Ask;
    approvals: () => Promise<{
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        };
        toolName: string;
        input: {
            [x: string]: unknown;
        };
        description?: string | undefined;
        rules?: string[] | undefined;
        requestedAt: string;
        expiresAt: string;
    }[]>;
    questions: () => Promise<{
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        };
        questions: {
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }[];
        requestedAt: string;
        expiresAt: string;
    }[]>;
    answerApproval: (id: string, answer: ApprovalAnswerInput) => Promise<AnswerApprovalResult>;
    answerQuestion: (id: string, answer: QuestionAnswerInput) => Promise<AnswerQuestionResult>;
};
export {};
