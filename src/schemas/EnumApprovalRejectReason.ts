import * as v from "valibot";
import { sd } from "./common.ts";

export const enumApprovalRejectReasonSchema = v.pipe(
  v.picklist(["declined", "expired", "cancelled"]),
  v.description(sd("EnumApprovalRejectReason")),
  v.metadata({ ref: "EnumApprovalRejectReason" }),
);
