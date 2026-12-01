import * as v from "valibot";
export declare const questionAnswerSchema: v.SchemaWithPipe<readonly [v.StrictObjectSchema<{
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
}>]>;
