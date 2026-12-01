import * as v from "valibot";
export declare const enumQuestionRejectReasonSchema: v.SchemaWithPipe<readonly [v.PicklistSchema<["declined", "expired", "cancelled"], undefined>, v.DescriptionAction<"cancelled" | "declined" | "expired", string>, v.MetadataAction<"cancelled" | "declined" | "expired", {
    readonly ref: "EnumQuestionRejectReason";
}>]>;
