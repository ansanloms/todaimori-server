import * as v from "valibot";
export declare const enumApprovalAnswerSchema: v.SchemaWithPipe<readonly [v.PicklistSchema<["allow", "allowAlways", "deny"], undefined>, v.DescriptionAction<"allow" | "allowAlways" | "deny", string>, v.MetadataAction<"allow" | "allowAlways" | "deny", {
    readonly ref: "EnumApprovalAnswer";
}>]>;
