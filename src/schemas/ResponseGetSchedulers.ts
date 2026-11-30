import * as v from "valibot";
import { sd } from "./common.ts";
import { schedulerSchema } from "./Scheduler.ts";

export const responseGetSchedulersSchema = v.pipe(
  v.array(schedulerSchema),
  v.description(sd("ResponseGetSchedulers")),
  v.metadata({ ref: "ResponseGetSchedulers" }),
);
