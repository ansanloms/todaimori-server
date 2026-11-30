import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { questionSchema } from "./Question.ts";
import { questionAnswerSchema } from "./QuestionAnswer.ts";

export const serverEventQuestionResolvedSchema = v.pipe(
  v.object({
    type: evType("question.resolved"),
    question: questionSchema,
    answers: v.pipe(
      v.array(questionAnswerSchema),
      v.minLength(1),
      v.maxLength(4),
      v.description(
        "確定した答え。`question` の `questions` と同じ順序・同じ個数である。",
      ),
    ),
  }),
  v.description(sd("ServerEventQuestionResolved")),
  v.metadata({ ref: "ServerEventQuestionResolved" }),
);
