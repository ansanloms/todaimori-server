import * as v from "valibot";
import { pageEntries, sd } from "./common.ts";
import { schedulerSchema } from "./Scheduler.ts";

export const responseGetSchedulersSchema = v.pipe(
  v.object(pageEntries(schedulerSchema)),
  v.description(sd("ResponseGetSchedulers")),
  v.metadata({ ref: "ResponseGetSchedulers" }),
);
