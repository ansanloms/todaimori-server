import * as v from "valibot";
export declare const responseFailureSchema: v.SchemaWithPipe<readonly [v.IntersectSchema<[v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "常に `about:blank` である。失敗の種別を識別する値は持たない。">, v.MetadataAction<string, {
        readonly format: "uri-reference";
    }>]>;
    readonly title: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "問題の種別の短い要約。人が読むための文である。">]>;
    readonly status: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 100, undefined>, v.MaxValueAction<number, 599, undefined>, v.DescriptionAction<number, "HTTP ステータスコード。failure イベントの `failure` では 500 である。">]>;
    readonly detail: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "今回起きた問題に固有の説明。">]>, undefined>;
    readonly instance: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "今回起きた問題を識別する URI reference。">, v.MetadataAction<string, {
        readonly format: "uri-reference";
    }>]>, undefined>;
}, undefined>, v.DescriptionAction<{
    type: string;
    title: string;
    status: number;
    detail?: string | undefined;
    instance?: string | undefined;
}, string>, v.MetadataAction<{
    type: string;
    title: string;
    status: number;
    detail?: string | undefined;
    instance?: string | undefined;
}, {
    readonly ref: "Failure";
}>]>], undefined>, v.DescriptionAction<{
    type: string;
    title: string;
    status: number;
    detail?: string | undefined;
    instance?: string | undefined;
}, string>, v.MetadataAction<{
    type: string;
    title: string;
    status: number;
    detail?: string | undefined;
    instance?: string | undefined;
}, {
    readonly ref: "ResponseFailure";
}>]>;
