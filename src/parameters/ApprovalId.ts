import * as v from "valibot";
import { pd } from "../schemas/common.ts";

export const approvalIdSchema = v.pipe(
  v.object({
    id: v.pipe(v.string(), v.minLength(1), v.description(pd("ApprovalId"))),
  }),
  v.metadata({ ref: "ApprovalId" }),
);
