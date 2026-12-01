import * as v from "valibot";
import { pageEntries, sd } from "./common.ts";
import { questionSchema } from "./Question.ts";

export const responseGetQuestionsSchema = v.pipe(
  v.object(pageEntries(questionSchema)),
  v.description(sd("ResponseGetQuestions")),
  v.metadata({ ref: "ResponseGetQuestions" }),
);
