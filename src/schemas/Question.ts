import * as v from "valibot";
import { sd, nonEmpty, timestamp } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";
import { questionItemSchema } from "./QuestionItem.ts";

export const questionItemsSchema = v.pipe(
  v.array(questionItemSchema),
  v.minLength(1),
  v.maxLength(4),
  v.description(
    "利用者に聞く個々の質問。どの質問にも自由入力の答えを必ず受け付けるので、`options` に「その他」の選択肢は含めない。自由入力の欄は client が自分で用意する。",
  ),
);

export const questionSchema = v.pipe(
  v.object({
    id: nonEmpty("質問の ID。server が発行する不透明な文字列である。"),
    conversation: v.pipe(
      conversationSchema,
      v.description("質問を投げている会話。"),
    ),
    questions: questionItemsSchema,
    requestedAt: timestamp("質問した時刻。"),
    expiresAt: timestamp("質問の期限。"),
  }),
  v.description(sd("Question")),
  v.metadata({ ref: "Question" }),
);

export type Question = v.InferOutput<typeof questionSchema>;
