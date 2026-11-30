import * as v from "valibot";
import type { Engine } from "./engine.ts";
import type { EventHub } from "./events.ts";
import type { Conversation } from "./schemas/Conversation.ts";
import type { ConversationConfig } from "./schemas/ConversationConfig.ts";
import type { Collection } from "./store/collection.ts";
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
export interface Conversations {
    put(id: string, config: ConversationConfig): Promise<{
        conversation: Conversation;
        created: boolean;
    }>;
    input(id: string, text: string): Promise<boolean>;
    running(): Promise<Conversation[]>;
}
export declare function createConversations(deps: {
    store: Collection<ConversationRecord>;
    events: EventHub;
    engine: Engine;
}): Conversations;
