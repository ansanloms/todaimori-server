import * as v from "valibot";
export declare const responseGetSchedulersIdSchema: v.SchemaWithPipe<readonly [v.IntersectSchema<[v.SchemaWithPipe<readonly [v.ObjectSchema<{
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
}>]>], undefined>, v.DescriptionAction<{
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
    readonly ref: "ResponseGetSchedulersId";
}>]>;
