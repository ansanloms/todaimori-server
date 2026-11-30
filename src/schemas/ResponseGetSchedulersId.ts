import * as v from "valibot";
import { sd } from "./common.ts";
import { schedulerSchema } from "./Scheduler.ts";

export const responseGetSchedulersIdSchema = v.pipe(
  v.intersect([schedulerSchema]),
  v.description(sd("ResponseGetSchedulersId")),
  v.metadata({ ref: "ResponseGetSchedulersId" }),
);
