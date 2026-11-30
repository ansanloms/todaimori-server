import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { questionSchema } from "./Question.ts";

export const serverEventQuestionRequestedSchema = v.pipe(
  v.object({ type: evType("question.requested"), question: questionSchema }),
  v.description(sd("ServerEventQuestionRequested")),
  v.metadata({ ref: "ServerEventQuestionRequested" }),
);
