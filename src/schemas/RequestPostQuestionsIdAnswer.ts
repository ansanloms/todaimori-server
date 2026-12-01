import * as v from "valibot";
import { sd, nonBlank } from "./common.ts";
import { enumQuestionAnswerSchema } from "./EnumQuestionAnswer.ts";
import { questionAnswerSchema } from "./QuestionAnswer.ts";

export const requestPostQuestionsIdAnswerSchema = v.pipe(
  v.intersect([
    v.object({ answer: enumQuestionAnswerSchema }),
    v.variant("answer", [
      v.strictObject({
        answer: v.literal("reply"),
        answers: v.pipe(
          v.array(questionAnswerSchema),
          v.minLength(1),
          v.maxLength(4),
          v.description(
            "質問の `questions` と同じ順序・同じ個数の答え。`answer` が `reply` のときは必須で、`decline` のときは付けられない。",
          ),
        ),
      }),
      v.strictObject({
        answer: v.literal("decline"),
        comment: v.optional(
          nonBlank(
            "断る理由。AI に渡る。`answer` が `decline` のときだけ付けられる。",
          ),
        ),
      }),
    ]),
  ]),
  v.description(sd("RequestPostQuestionsIdAnswer")),
  v.metadata({ ref: "RequestPostQuestionsIdAnswer" }),
);
