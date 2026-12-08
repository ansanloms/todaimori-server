import * as v from "valibot";
import { clientId, pd } from "../schemas/common.ts";

export const schedulerIdSchema = v.pipe(
  v.object({
    id: clientId(pd("SchedulerId")),
  }),
  v.metadata({ ref: "SchedulerId" }),
);
