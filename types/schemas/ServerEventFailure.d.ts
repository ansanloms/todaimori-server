import * as v from "valibot";
export declare const serverEventFailureSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"failure", undefined>, v.DescriptionAction<"failure", "イベントの種別。">]>;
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
    readonly failure: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly type: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "常に `about:blank` である。失敗の種別を識別する値は持たない。">, v.MetadataAction<string, {
            readonly format: "uri-reference";
        }>]>;
        readonly title: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "問題の種別の短い要約。人が読むための文である。">]>;
        readonly status: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 100, undefined>, v.MaxValueAction<number, 599, undefined>, v.DescriptionAction<number, "HTTP ステータスコード。failure イベントの `failure` では 500 である。">]>;
        readonly detail: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "今回起きた問題に固有の説明。">]>, undefined>;
        readonly instance: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "今回起きた問題を識別する URI reference。">, v.MetadataAction<string, {
            readonly format: "uri-reference";
        }>]>, undefined>;
    }, undefined>, v.DescriptionAction<{
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    }, string>, v.MetadataAction<{
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    }, {
        readonly ref: "Failure";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "failure";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
    failure: {
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    };
}, string>, v.MetadataAction<{
    type: "failure";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
    failure: {
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    };
}, {
    readonly ref: "ServerEventFailure";
}>]>;
