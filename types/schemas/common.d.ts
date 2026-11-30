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
