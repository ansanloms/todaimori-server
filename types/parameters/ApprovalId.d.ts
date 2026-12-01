import * as v from "valibot";
export declare const approvalIdSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
}, undefined>, v.MetadataAction<{
    id: string;
}, {
    readonly ref: "ApprovalId";
}>]>;
