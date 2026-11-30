import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { approvalSchema } from "./Approval.ts";

export const serverEventApprovalResolvedSchema = v.pipe(
  v.object({ type: evType("approval.resolved"), approval: approvalSchema }),
  v.description(sd("ServerEventApprovalResolved")),
  v.metadata({ ref: "ServerEventApprovalResolved" }),
);
