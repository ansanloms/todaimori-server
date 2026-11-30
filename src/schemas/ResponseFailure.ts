import * as v from "valibot";
import { sd } from "./common.ts";
import { failureSchema } from "./Failure.ts";

export const responseFailureSchema = v.pipe(
  v.intersect([failureSchema]),
  v.description(sd("ResponseFailure")),
  v.metadata({ ref: "ResponseFailure" }),
);
