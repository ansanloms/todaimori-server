import * as v from "valibot";
import type { Engine, QuestionAnswer } from "../engine/engine.ts";
import type { EventHub } from "../events/events.ts";
import type { approvalSchema } from "../schemas/Approval.ts";
import type { Conversation } from "../schemas/Conversation.ts";
import type { ConversationConfig } from "../schemas/ConversationConfig.ts";
import type { questionSchema } from "../schemas/Question.ts";
import type { Collection } from "../store/collection.ts";
export declare const conversationRecordSchema: v.ObjectSchema<{
    readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
    }, undefined>, v.DescriptionAction<{
        model: string;
        effort: string;
        systemPrompt?: string | undefined;
    }, string>, v.MetadataAction<{
        model: string;
        effort: string;
        systemPrompt?: string | undefined;
    }, {
        readonly ref: "ConversationConfig";
    }>]>;
    readonly sessionId: v.OptionalSchema<v.StringSchema<undefined>, undefined>;
}, undefined>;
export type ConversationRecord = v.InferOutput<typeof conversationRecordSchema>;
export type Approval = v.InferOutput<typeof approvalSchema>;
export type Question = v.InferOutput<typeof questionSchema>;
export type ApprovalAnswerInput = {
    answer: "allow" | "allowAlways";
} | {
    answer: "deny";
    comment?: string;
};
export type QuestionAnswerInput = {
    answer: "reply";
    answers: QuestionAnswer[];
} | {
    answer: "decline";
    comment?: string;
};
export type AnswerApprovalResult = {
    status: "answered";
} | {
    status: "notFound";
} | {
    status: "rulesMissing";
};
export type AnswerQuestionResult = {
    status: "answered";
} | {
    status: "notFound";
} | {
    status: "invalid";
    reason: "countMismatch" | "labelUnknown" | "selectionInvalid";
};
export interface Conversations {
    put(id: string, config: ConversationConfig): Promise<{
        conversation: Conversation;
        created: boolean;
    }>;
    input(id: string, text: string): Promise<"accepted" | "notFound" | "closing">;
    stop(id: string): Promise<boolean>;
    close(): Promise<void>;
    stopAll(): Promise<void>;
    delete(id: string): Promise<boolean>;
    running(): Promise<Conversation[]>;
    approvals(): Promise<Approval[]>;
    questions(): Promise<Question[]>;
    answerApproval(id: string, answer: ApprovalAnswerInput): Promise<AnswerApprovalResult>;
    answerQuestion(id: string, answer: QuestionAnswerInput): Promise<AnswerQuestionResult>;
}
export declare function createConversations(deps: {
    store: Collection<ConversationRecord>;
    events: EventHub;
    engine: Engine;
    answerTimeoutMs: number;
}): Conversations;
