import * as v from "valibot";
import { sd, nonBlank, evType } from "./common.ts";
import { enumQuestionRejectReasonSchema } from "./EnumQuestionRejectReason.ts";
import { questionSchema } from "./Question.ts";

export const serverEventQuestionRejectedSchema = v.pipe(
  v.object({
    type: evType("question.rejected"),
    question: questionSchema,
    reason: enumQuestionRejectReasonSchema,
    comment: v.optional(
      nonBlank(
        "断るときに付けられた理由。`reason` が `declined` で、答えに `comment` が付いていたときだけ持つ。",
      ),
    ),
  }),
  v.description(sd("ServerEventQuestionRejected")),
  v.metadata({ ref: "ServerEventQuestionRejected" }),
);
