import * as v from "valibot";
export declare const requestPutSchedulersIdSchema: v.SchemaWithPipe<readonly [v.StrictObjectSchema<{
    readonly input: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
    readonly schedule: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
    readonly once: v.OptionalSchema<v.SchemaWithPipe<readonly [v.BooleanSchema<undefined>, v.DescriptionAction<boolean, "true なら、時刻が来た時点で定義を消す。受け取る client が居なくても消える。手で発火しても消えない。省くと false である。">]>, false>;
}, undefined>, v.DescriptionAction<{
    input: string;
    schedule: string;
    once: boolean;
}, string>, v.MetadataAction<{
    input: string;
    schedule: string;
    once: boolean;
}, {
    readonly ref: "RequestPutSchedulersId";
}>]>;
