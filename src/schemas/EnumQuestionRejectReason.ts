import * as v from "valibot";
import { sd } from "./common.ts";

export const enumQuestionRejectReasonSchema = v.pipe(
  v.picklist(["declined", "expired", "cancelled"]),
  v.description(sd("EnumQuestionRejectReason")),
  v.metadata({ ref: "EnumQuestionRejectReason" }),
);
