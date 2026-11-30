import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { enumSchedulerTriggerSchema } from "./EnumSchedulerTrigger.ts";
import { schedulerSchema } from "./Scheduler.ts";

export const serverEventSchedulerTriggeredSchema = v.pipe(
  v.object({
    type: evType("scheduler.triggered"),
    scheduler: schedulerSchema,
    trigger: enumSchedulerTriggerSchema,
  }),
  v.description(sd("ServerEventSchedulerTriggered")),
  v.metadata({ ref: "ServerEventSchedulerTriggered" }),
);
