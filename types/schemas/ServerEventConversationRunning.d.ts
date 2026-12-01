import * as v from "valibot";
export declare const serverEventConversationRunningSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"conversation.running", undefined>, v.DescriptionAction<"conversation.running", "イベントの種別。">]>;
    readonly conversation: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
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
    }, undefined>, v.DescriptionAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, string>, v.MetadataAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, {
        readonly ref: "Conversation";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "conversation.running";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
}, string>, v.MetadataAction<{
    type: "conversation.running";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
}, {
    readonly ref: "ServerEventConversationRunning";
}>]>;
