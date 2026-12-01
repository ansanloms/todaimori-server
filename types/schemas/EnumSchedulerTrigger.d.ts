import * as v from "valibot";
export declare const enumSchedulerTriggerSchema: v.SchemaWithPipe<readonly [v.PicklistSchema<["schedule", "manual"], undefined>, v.DescriptionAction<"manual" | "schedule", string>, v.MetadataAction<"manual" | "schedule", {
    readonly ref: "EnumSchedulerTrigger";
}>]>;
