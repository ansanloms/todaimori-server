import * as v from "valibot";
export declare const responseGetApprovalsSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    items: v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly conversation: v.SchemaWithPipe<readonly [v.SchemaWithPipe<readonly [v.ObjectSchema<{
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
        }>]>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, "承認を求めている会話。">]>;
        readonly toolName: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly input: v.SchemaWithPipe<readonly [v.RecordSchema<v.StringSchema<undefined>, v.UnknownSchema, undefined>, v.DescriptionAction<{
            [x: string]: unknown;
        }, "ツールへの入力。中身はツールごとに違うので定めない。">]>;
        readonly description: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "承認の説明。">]>, undefined>;
        readonly rules: v.OptionalSchema<v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>, undefined>, v.MinLengthAction<string[], 1, undefined>, v.DescriptionAction<string[], "「今後は聞かない」で答えたときに覚える規則の表示用の文字列。例は `Bash(npm run *)` である。この項目が無い承認には「今後は聞かない」で答えられない。`allowAlways` で答えると、ここに挙げた規則をすべて覚える。client は中身を解釈せず、表示だけに使う。">]>, undefined>;
        readonly requestedAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly expiresAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
    }, undefined>, v.DescriptionAction<{
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        };
        toolName: string;
        input: {
            [x: string]: unknown;
        };
        description?: string | undefined;
        rules?: string[] | undefined;
        requestedAt: string;
        expiresAt: string;
    }, string>, v.MetadataAction<{
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        };
        toolName: string;
        input: {
            [x: string]: unknown;
        };
        description?: string | undefined;
        rules?: string[] | undefined;
        requestedAt: string;
        expiresAt: string;
    }, {
        readonly ref: "Approval";
    }>]>, undefined>, v.DescriptionAction<{
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        };
        toolName: string;
        input: {
            [x: string]: unknown;
        };
        description?: string | undefined;
        rules?: string[] | undefined;
        requestedAt: string;
        expiresAt: string;
    }[], "`offset` から最大 `limit` 件の項目。">]>;
    limit: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>, v.DescriptionAction<number, "適用した件数の上限。query で省かれたら既定の 100。">]>;
    offset: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>, v.DescriptionAction<number, "適用した読み飛ばしの件数。query で省かれたら既定の 0。">]>;
    count: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>, v.DescriptionAction<number, "`limit`・`offset` を当てる前の総件数。">]>;
}, undefined>, v.DescriptionAction<{
    items: {
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        };
        toolName: string;
        input: {
            [x: string]: unknown;
        };
        description?: string | undefined;
        rules?: string[] | undefined;
        requestedAt: string;
        expiresAt: string;
    }[];
    limit: number;
    offset: number;
    count: number;
}, string>, v.MetadataAction<{
    items: {
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        };
        toolName: string;
        input: {
            [x: string]: unknown;
        };
        description?: string | undefined;
        rules?: string[] | undefined;
        requestedAt: string;
        expiresAt: string;
    }[];
    limit: number;
    offset: number;
    count: number;
}, {
    readonly ref: "ResponseGetApprovals";
}>]>;
