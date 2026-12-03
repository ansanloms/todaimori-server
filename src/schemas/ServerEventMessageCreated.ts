import * as v from "valibot";
import { sd, evType, correlationId } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";
import { messageSchema } from "./Message.ts";

export const serverEventMessageCreatedSchema = v.pipe(
  v.object({
    type: evType("message.created"),
    conversation: conversationSchema,
    message: messageSchema,
    correlationId: correlationId(
      "この実行を起こした入力の `correlationId`。入力が付けていなければ省く。",
    ),
  }),
  v.description(sd("ServerEventMessageCreated")),
  v.metadata({ ref: "ServerEventMessageCreated" }),
);
