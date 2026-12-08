import * as v from "valibot";
import { sd, evType, correlationId, nonEmpty } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";

export const serverEventMessageDeltaSchema = v.pipe(
  v.object({
    type: evType("message.delta"),
    conversation: conversationSchema,
    message: v.pipe(
      v.object({
        id: nonEmpty(
          "断片が属する Message の ID。その Message が完成したときの `message.created` の `message.id` と同じである。",
        ),
      }),
      v.description("断片が属する Message。ID だけを持つ。"),
    ),
    text: v.pipe(
      v.string(),
      v.description("応答の断片。前回の断片からの差分で、全文ではない。"),
    ),
    correlationId: correlationId(
      "この実行を起こした入力の `correlationId`。入力が付けていなければ省く。",
    ),
  }),
  v.description(sd("ServerEventMessageDelta")),
  v.metadata({ ref: "ServerEventMessageDelta" }),
);
