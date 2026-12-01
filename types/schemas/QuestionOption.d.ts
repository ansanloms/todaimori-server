import * as v from "valibot";
export declare const questionOptionSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly label: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
    readonly description: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "選択肢の説明。">]>;
}, undefined>, v.DescriptionAction<{
    label: string;
    description: string;
}, string>, v.MetadataAction<{
    label: string;
    description: string;
}, {
    readonly ref: "QuestionOption";
}>]>;
