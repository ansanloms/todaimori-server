import * as v from "valibot";
export declare const requestPostConversationsIdInputsSchema: v.SchemaWithPipe<readonly [v.StrictObjectSchema<{
    readonly text: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
}, undefined>, v.DescriptionAction<{
    text: string;
}, string>, v.MetadataAction<{
    text: string;
}, {
    readonly ref: "RequestPostConversationsIdInputs";
}>]>;
