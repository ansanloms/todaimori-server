import * as v from "valibot";
export declare const sd: (name: string) => string;
export declare const refOf: (schema: Parameters<typeof v.getMetadata>[0]) => {
    $ref: string;
};
export declare const ID_PATTERN: RegExp;
export declare const nonBlank: (desc: string) => v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
export declare const nonEmpty: (desc: string) => v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
export declare const clientId: (desc: string) => v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
export declare const timestamp: (desc: string) => v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
export declare const evType: <T extends string>(t: T) => v.SchemaWithPipe<readonly [v.LiteralSchema<T, undefined>, v.DescriptionAction<T, "イベントの種別。">]>;
export declare const pd: (name: string) => string;
export declare const pageEntries: <T extends v.GenericSchema>(item: T) => {
    items: v.SchemaWithPipe<readonly [v.ArraySchema<T, undefined>, v.DescriptionAction<v.InferOutput<T>[], "`offset` から最大 `limit` 件の項目。">]>;
    limit: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>, v.DescriptionAction<number, "適用した件数の上限。query で省かれたら既定の 100。">]>;
    offset: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>, v.DescriptionAction<number, "適用した読み飛ばしの件数。query で省かれたら既定の 0。">]>;
    count: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>, v.DescriptionAction<number, "`limit`・`offset` を当てる前の総件数。">]>;
};
