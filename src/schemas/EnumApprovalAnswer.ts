import * as v from "valibot";
import { sd } from "./common.ts";

export const enumApprovalAnswerSchema = v.pipe(
  v.picklist(["allow", "allowAlways", "deny"]),
  v.description(sd("EnumApprovalAnswer")),
  v.metadata({ ref: "EnumApprovalAnswer" }),
);
