import * as v from "valibot";
export declare const messageSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
    readonly text: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "応答の本文。まとまりの全文である。">]>;
}, undefined>, v.DescriptionAction<{
    id: string;
    text: string;
}, string>, v.MetadataAction<{
    id: string;
    text: string;
}, {
    readonly ref: "Message";
}>]>;
