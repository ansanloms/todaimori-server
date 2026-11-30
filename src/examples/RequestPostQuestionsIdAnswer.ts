// docs/api/examples の例を TypeScript に写したもの。型は schema から付く。
import type * as v from "valibot";
import type { requestPostQuestionsIdAnswerSchema } from "../schemas/RequestPostQuestionsIdAnswer.ts";

export const RequestPostQuestionsIdAnswer_decline = {
  answer: "decline",
} satisfies v.InferInput<typeof requestPostQuestionsIdAnswerSchema>;
export const RequestPostQuestionsIdAnswer_declineWithComment = {
  answer: "decline",
  comment: "宿は後で決めるので、先に経路だけ決めてくれ。",
} satisfies v.InferInput<typeof requestPostQuestionsIdAnswerSchema>;
export const RequestPostQuestionsIdAnswer_reply = {
  answer: "reply",
  answers: [
    {
      labels: ["海沿い"],
    },
    {
      labels: ["朝食"],
    },
  ],
} satisfies v.InferInput<typeof requestPostQuestionsIdAnswerSchema>;
export const RequestPostQuestionsIdAnswer_replyMultiSelect = {
  answer: "reply",
  answers: [
    {
      labels: ["駅前"],
    },
    {
      labels: ["朝食", "夕食"],
    },
  ],
} satisfies v.InferInput<typeof requestPostQuestionsIdAnswerSchema>;
export const RequestPostQuestionsIdAnswer_replyText = {
  answer: "reply",
  answers: [
    {
      text: "駅から近ければ、どちらでもいい。",
    },
    {
      labels: ["夕食"],
      text: "朝は軽いものにしてくれ。",
    },
  ],
} satisfies v.InferInput<typeof requestPostQuestionsIdAnswerSchema>;
