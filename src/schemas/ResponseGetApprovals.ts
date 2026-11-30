import * as v from "valibot";
import { sd } from "./common.ts";
import { approvalSchema } from "./Approval.ts";

export const responseGetApprovalsSchema = v.pipe(
  v.array(approvalSchema),
  v.description(sd("ResponseGetApprovals")),
  v.metadata({ ref: "ResponseGetApprovals" }),
);
