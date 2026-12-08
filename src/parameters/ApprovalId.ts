import * as v from "valibot";
import { nonEmpty, pd } from "../schemas/common.ts";

export const approvalIdSchema = v.pipe(
  v.object({
    id: nonEmpty(pd("ApprovalId")),
  }),
  v.metadata({ ref: "ApprovalId" }),
);
