import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type * as v from "valibot";
import type { ConversationConfig } from "../schemas/ConversationConfig.ts";
import type { questionAnswerSchema } from "../schemas/QuestionAnswer.ts";
import type { questionItemSchema } from "../schemas/QuestionItem.ts";
export type QuestionItem = v.InferOutput<typeof questionItemSchema>;
export type QuestionAnswer = v.InferOutput<typeof questionAnswerSchema>;
export type EngineEvent = {
    type: "session";
    sessionId: string;
} | {
    type: "text";
    text: string;
};
export type ApprovalRequest = {
    toolName: string;
    input: Record<string, unknown>;
    description?: string;
    rules?: string[];
};
export type ApprovalAnswer = {
    answer: "allow";
} | {
    answer: "allowAlways";
} | {
    answer: "deny";
    comment: string;
};
export type QuestionRequest = {
    questions: QuestionItem[];
};
export type QuestionReply = {
    answer: "reply";
    answers: QuestionAnswer[];
} | {
    answer: "decline";
    comment?: string;
};
export type Ask = {
    approval(request: ApprovalRequest): Promise<ApprovalAnswer>;
    question(request: QuestionRequest): Promise<QuestionReply>;
};
export interface Engine {
    run(input: {
        text: string;
        config: ConversationConfig;
        sessionId?: string;
        signal: AbortSignal;
        ask: Ask;
    }): AsyncIterable<EngineEvent>;
    forget(sessionId: string): Promise<void>;
}
export declare function toEngineEvents(messages: AsyncIterable<SDKMessage>, previousSessionId?: string): AsyncGenerator<EngineEvent>;
export declare function buildQueryOptions(deps: {
    cwd: string;
    configDir: string;
}, input: {
    config: ConversationConfig;
    sessionId?: string;
}): Options;
export declare function createClaudeEngine(deps: {
    cwd: string;
    configDir: string;
}): Engine;
