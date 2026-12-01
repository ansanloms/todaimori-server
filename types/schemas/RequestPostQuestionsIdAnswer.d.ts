import * as v from "valibot";
export declare const requestPostQuestionsIdAnswerSchema: v.SchemaWithPipe<readonly [v.IntersectSchema<[v.ObjectSchema<{
    readonly answer: v.SchemaWithPipe<readonly [v.PicklistSchema<["reply", "decline"], undefined>, v.DescriptionAction<"decline" | "reply", string>, v.MetadataAction<"decline" | "reply", {
        readonly ref: "EnumQuestionAnswer";
    }>]>;
}, undefined>, v.VariantSchema<"answer", [v.StrictObjectSchema<{
    readonly answer: v.LiteralSchema<"reply", undefined>;
    readonly answers: v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.StrictObjectSchema<{
        readonly labels: v.OptionalSchema<v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>, undefined>, v.MinLengthAction<string[], 1, undefined>, v.CheckAction<string[], "labels に重複がある。">, v.DescriptionAction<string[], "選んだ選択肢の `label`。">, v.MetadataAction<string[], {
            readonly uniqueItems: true;
        }>]>, undefined>;
        readonly text: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
    }, undefined>, v.MinEntriesAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }, 1, undefined>, v.DescriptionAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }, string>, v.MetadataAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }, {
        readonly ref: "QuestionAnswer";
    }>]>, undefined>, v.MinLengthAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }[], 1, undefined>, v.MaxLengthAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }[], 4, undefined>, v.DescriptionAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }[], "質問の `questions` と同じ順序・同じ個数の答え。`answer` が `reply` のときは必須で、`decline` のときは付けられない。">]>;
}, undefined>, v.StrictObjectSchema<{
    readonly answer: v.LiteralSchema<"decline", undefined>;
    readonly comment: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
}, undefined>], undefined>], undefined>, v.DescriptionAction<{
    answer: "decline" | "reply";
} & ({
    answer: "reply";
    answers: {
        labels?: string[] | undefined;
        text?: string | undefined;
    }[];
} | {
    answer: "decline";
    comment?: string | undefined;
}), string>, v.MetadataAction<{
    answer: "decline" | "reply";
} & ({
    answer: "reply";
    answers: {
        labels?: string[] | undefined;
        text?: string | undefined;
    }[];
} | {
    answer: "decline";
    comment?: string | undefined;
}), {
    readonly ref: "RequestPostQuestionsIdAnswer";
}>]>;
