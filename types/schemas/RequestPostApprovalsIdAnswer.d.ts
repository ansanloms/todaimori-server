import * as v from "valibot";
export declare const requestPostApprovalsIdAnswerSchema: v.SchemaWithPipe<readonly [v.IntersectSchema<[v.ObjectSchema<{
    readonly answer: v.SchemaWithPipe<readonly [v.PicklistSchema<["allow", "allowAlways", "deny"], undefined>, v.DescriptionAction<"allow" | "allowAlways" | "deny", string>, v.MetadataAction<"allow" | "allowAlways" | "deny", {
        readonly ref: "EnumApprovalAnswer";
    }>]>;
}, undefined>, v.VariantSchema<"answer", [v.StrictObjectSchema<{
    readonly answer: v.LiteralSchema<"allow", undefined>;
}, undefined>, v.StrictObjectSchema<{
    readonly answer: v.LiteralSchema<"allowAlways", undefined>;
}, undefined>, v.StrictObjectSchema<{
    readonly answer: v.LiteralSchema<"deny", undefined>;
    readonly comment: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
}, undefined>], undefined>], undefined>, v.DescriptionAction<{
    answer: "allow" | "allowAlways" | "deny";
} & ({
    answer: "allow";
} | {
    answer: "allowAlways";
} | {
    answer: "deny";
    comment?: string | undefined;
}), string>, v.MetadataAction<{
    answer: "allow" | "allowAlways" | "deny";
} & ({
    answer: "allow";
} | {
    answer: "allowAlways";
} | {
    answer: "deny";
    comment?: string | undefined;
}), {
    readonly ref: "RequestPostApprovalsIdAnswer";
}>]>;
