import * as v from "valibot";
import { sd } from "./common.ts";
import { questionSchema } from "./Question.ts";

export const responseGetQuestionsSchema = v.pipe(
  v.array(questionSchema),
  v.description(sd("ResponseGetQuestions")),
  v.metadata({ ref: "ResponseGetQuestions" }),
);
