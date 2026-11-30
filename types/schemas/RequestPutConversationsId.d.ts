import * as v from "valibot";
export declare const requestPutConversationsIdSchema: v.SchemaWithPipe<readonly [v.StrictObjectSchema<{
    readonly config: v.SchemaWithPipe<readonly [v.IntersectSchema<[v.SchemaWithPipe<readonly [v.ObjectSchema<{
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
    }>]>, v.SchemaWithPipe<readonly [v.UnknownSchema, v.CheckAction<unknown, "config に未知の項目がある。">, v.MetadataAction<unknown, {
        readonly type: "object";
        readonly properties: {};
        readonly required: readonly [];
    }>]>], undefined>, v.MetadataAction<{
        model: string;
        effort: string;
        systemPrompt?: string | undefined;
    }, {
        readonly unevaluatedProperties: false;
    }>]>;
}, undefined>, v.DescriptionAction<{
    config: {
        model: string;
        effort: string;
        systemPrompt?: string | undefined;
    };
}, string>, v.MetadataAction<{
    config: {
        model: string;
        effort: string;
        systemPrompt?: string | undefined;
    };
}, {
    readonly ref: "RequestPutConversationsId";
}>]>;
