import * as v from "valibot";
import { sd, nonEmpty } from "./common.ts";
import { questionOptionSchema } from "./QuestionOption.ts";

export const questionItemSchema = v.pipe(
  v.object({
    question: nonEmpty("質問の文面。"),
    header: v.pipe(
      v.string(),
      v.minLength(1),
      v.description("質問を表す短いラベル。"),
    ),
    options: v.pipe(
      v.array(questionOptionSchema),
      v.minLength(2),
      v.maxLength(4),
      v.description(
        "選択肢。自由入力は必ず受け付けるので、「その他」の選択肢は含めない。",
      ),
    ),
    multiSelect: v.pipe(
      v.boolean(),
      v.description(
        "複数の選択肢を選べるかどうか。`false` なら選択肢を 1 つだけ選ぶか、自由入力で答える。",
      ),
    ),
  }),
  v.description(sd("QuestionItem")),
  v.metadata({ ref: "QuestionItem" }),
);

export type QuestionItem = v.InferOutput<typeof questionItemSchema>;
