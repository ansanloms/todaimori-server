import * as v from "valibot";
export declare const conversationConfigEntries: {
    model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
    effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
    systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
};
export declare const conversationConfigSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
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
export type ConversationConfig = v.InferOutput<typeof conversationConfigSchema>;
