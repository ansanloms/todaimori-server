import * as v from "valibot";
export declare const schedulerInput: () => v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
export declare const schedulerSchedule: () => v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
export declare const schedulerEntries: {
    id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
    input: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
    schedule: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
    once: v.SchemaWithPipe<readonly [v.BooleanSchema<undefined>, v.DescriptionAction<boolean, "true なら、時刻が来た時点で定義を消す。受け取る client が居なくても消える。手で発火しても消えない。">]>;
};
export declare const schedulerSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
    input: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
    schedule: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
    once: v.SchemaWithPipe<readonly [v.BooleanSchema<undefined>, v.DescriptionAction<boolean, "true なら、時刻が来た時点で定義を消す。受け取る client が居なくても消える。手で発火しても消えない。">]>;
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
}>]>;
export type Scheduler = v.InferOutput<typeof schedulerSchema>;
