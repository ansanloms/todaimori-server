import * as v from "valibot";
export declare const responseGetEventsSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly data: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "イベントの本体。JSON 文字列である。">, v.MetadataAction<string, {
        readonly contentMediaType: "application/json";
        readonly contentSchema: {
            $ref: string;
        };
    }>]>;
}, undefined>, v.DescriptionAction<{
    data: string;
}, string>, v.MetadataAction<{
    data: string;
}, {
    readonly ref: "ResponseGetEvents";
}>]>;
