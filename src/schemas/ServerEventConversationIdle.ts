import * as v from "valibot";
import { sd, evType, correlationId } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";

export const serverEventConversationIdleSchema = v.pipe(
  v.object({
    type: evType("conversation.idle"),
    conversation: conversationSchema,
    correlationId: correlationId(
      "この実行を起こした入力の `correlationId`。入力が付けていなければ省く。",
    ),
  }),
  v.description(sd("ServerEventConversationIdle")),
  v.metadata({ ref: "ServerEventConversationIdle" }),
);
