import * as v from "valibot";
import { sd, nonEmpty } from "./common.ts";

export const questionOptionSchema = v.pipe(
  v.object({
    label: nonEmpty(
      "選択肢の表示名。答えの `labels` にはこの値を入れる。1 つの質問の中で一意とは限らない。重複した値で答えると、どの選択肢を選んだかは区別されない。",
    ),
    description: v.pipe(v.string(), v.description("選択肢の説明。")),
  }),
  v.description(sd("QuestionOption")),
  v.metadata({ ref: "QuestionOption" }),
);
