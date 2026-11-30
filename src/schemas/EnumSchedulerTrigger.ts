import * as v from "valibot";
import { sd } from "./common.ts";

export const enumSchedulerTriggerSchema = v.pipe(
  v.picklist(["schedule", "manual"]),
  v.description(sd("EnumSchedulerTrigger")),
  v.metadata({ ref: "EnumSchedulerTrigger" }),
);
