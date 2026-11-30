import * as v from "valibot";
import { sd, nonBlank, evType } from "./common.ts";
import { enumApprovalRejectReasonSchema } from "./EnumApprovalRejectReason.ts";
import { approvalSchema } from "./Approval.ts";

export const serverEventApprovalRejectedSchema = v.pipe(
  v.object({
    type: evType("approval.rejected"),
    approval: approvalSchema,
    reason: enumApprovalRejectReasonSchema,
    comment: v.optional(
      nonBlank(
        "拒否で付けられた理由。`reason` が `declined` で、答えに `comment` が付いていたときだけ持つ。",
      ),
    ),
  }),
  v.description(sd("ServerEventApprovalRejected")),
  v.metadata({ ref: "ServerEventApprovalRejected" }),
);
