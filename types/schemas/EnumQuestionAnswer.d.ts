import * as v from "valibot";
export declare const enumQuestionAnswerSchema: v.SchemaWithPipe<readonly [v.PicklistSchema<["reply", "decline"], undefined>, v.DescriptionAction<"decline" | "reply", string>, v.MetadataAction<"decline" | "reply", {
    readonly ref: "EnumQuestionAnswer";
}>]>;
