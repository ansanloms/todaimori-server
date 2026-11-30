import * as v from "valibot";
import { sd, nonBlank } from "./common.ts";
import { enumApprovalAnswerSchema } from "./EnumApprovalAnswer.ts";

// 現行: type: object / required: [answer] / properties.answer: $ref enumApprovalAnswerSchema に oneOf を並べる。
// valibot では object と variant の intersect にする (allOf になる)。
export const requestPostApprovalsIdAnswerSchema = v.pipe(
  v.intersect([
    v.object({ answer: enumApprovalAnswerSchema }),
    v.variant("answer", [
      v.strictObject({ answer: v.literal("allow") }),
      v.strictObject({ answer: v.literal("allowAlways") }),
      v.strictObject({
        answer: v.literal("deny"),
        comment: v.optional(
          nonBlank(
            "拒否の理由。AI に渡る。`answer` が `deny` のときだけ付けられる。",
          ),
        ),
      }),
    ]),
  ]),
  v.description(sd("RequestPostApprovalsIdAnswer")),
  v.metadata({ ref: "RequestPostApprovalsIdAnswer" }),
);
