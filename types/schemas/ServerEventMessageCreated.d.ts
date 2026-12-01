import * as v from "valibot";
export declare const serverEventMessageCreatedSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"message.created", undefined>, v.DescriptionAction<"message.created", "イベントの種別。">]>;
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
    readonly message: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly text: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "応答の本文。まとまりの全文である。">]>;
    }, undefined>, v.DescriptionAction<{
        id: string;
        text: string;
    }, string>, v.MetadataAction<{
        id: string;
        text: string;
    }, {
        readonly ref: "Message";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "message.created";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
    message: {
        id: string;
        text: string;
    };
}, string>, v.MetadataAction<{
    type: "message.created";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
    message: {
        id: string;
        text: string;
    };
}, {
    readonly ref: "ServerEventMessageCreated";
}>]>;
