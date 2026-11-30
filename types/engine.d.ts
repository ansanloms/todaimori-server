import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { ConversationConfig } from "./schemas/ConversationConfig.ts";
export type EngineEvent = {
    type: "session";
    sessionId: string;
} | {
    type: "text";
    text: string;
};
export interface Engine {
    run(input: {
        text: string;
        config: ConversationConfig;
        sessionId?: string;
    }): AsyncIterable<EngineEvent>;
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
