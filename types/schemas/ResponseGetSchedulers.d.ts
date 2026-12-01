import * as v from "valibot";
export declare const responseGetSchedulersSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    items: v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly input: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly schedule: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly once: v.SchemaWithPipe<readonly [v.BooleanSchema<undefined>, v.DescriptionAction<boolean, "true なら、時刻が来た時点で定義を消す。受け取る client が居なくても消える。手で発火しても消えない。">]>;
    }, undefined>, v.DescriptionAction<{
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    }, string>, v.MetadataAction<{
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    }, {
        readonly ref: "Scheduler";
    }>]>, undefined>, v.DescriptionAction<{
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    }[], "`offset` から最大 `limit` 件の項目。">]>;
    limit: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>, v.DescriptionAction<number, "適用した件数の上限。query で省かれたら既定の 100。">]>;
    offset: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>, v.DescriptionAction<number, "適用した読み飛ばしの件数。query で省かれたら既定の 0。">]>;
    count: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 0, undefined>, v.DescriptionAction<number, "`limit`・`offset` を当てる前の総件数。">]>;
}, undefined>, v.DescriptionAction<{
    items: {
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    }[];
    limit: number;
    offset: number;
    count: number;
}, string>, v.MetadataAction<{
    items: {
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    }[];
    limit: number;
    offset: number;
    count: number;
}, {
    readonly ref: "ResponseGetSchedulers";
}>]>;
