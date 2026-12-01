import * as v from "valibot";
import { sd, nonBlank } from "./common.ts";

export const questionAnswerSchema = v.pipe(
  v.strictObject({
    labels: v.optional(
      v.pipe(
        v.array(v.pipe(v.string(), v.minLength(1))),
        v.minLength(1),
        // uniqueItems に当たる valibot の action は無い。検査は v.check、keyword は metadata で別々に足す。
        v.check(
          (xs) => new Set(xs).size === xs.length,
          "labels に重複がある。",
        ),
        v.description("選んだ選択肢の `label`。"),
        v.metadata({ uniqueItems: true }),
      ),
    ),
    text: v.optional(nonBlank("自由入力の答え。")),
  }),
  v.minEntries(1),
  v.description(sd("QuestionAnswer")),
  v.metadata({ ref: "QuestionAnswer" }),
);

export type QuestionAnswer = v.InferOutput<typeof questionAnswerSchema>;
