import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { approvalSchema } from "./Approval.ts";

export const serverEventApprovalRequestedSchema = v.pipe(
  v.object({ type: evType("approval.requested"), approval: approvalSchema }),
  v.description(sd("ServerEventApprovalRequested")),
  v.metadata({ ref: "ServerEventApprovalRequested" }),
);
