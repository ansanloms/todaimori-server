import * as v from "valibot";
import { sd } from "./common.ts";
import { schedulerSchema } from "./Scheduler.ts";

export const responsePutSchedulersIdSchema = v.pipe(
  v.intersect([schedulerSchema]),
  v.description(sd("ResponsePutSchedulersId")),
  v.metadata({ ref: "ResponsePutSchedulersId" }),
);
