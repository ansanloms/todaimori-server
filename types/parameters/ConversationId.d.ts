import * as v from "valibot";
export declare const conversationIdSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
}, undefined>, v.MetadataAction<{
    id: string;
}, {
    readonly ref: "ConversationId";
}>]>;
