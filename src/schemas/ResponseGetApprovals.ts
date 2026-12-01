import * as v from "valibot";
import { pageEntries, sd } from "./common.ts";
import { approvalSchema } from "./Approval.ts";

export const responseGetApprovalsSchema = v.pipe(
  v.object(pageEntries(approvalSchema)),
  v.description(sd("ResponseGetApprovals")),
  v.metadata({ ref: "ResponseGetApprovals" }),
);
