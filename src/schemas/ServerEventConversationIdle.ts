import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";

export const serverEventConversationIdleSchema = v.pipe(
  v.object({
    type: evType("conversation.idle"),
    conversation: conversationSchema,
  }),
  v.description(sd("ServerEventConversationIdle")),
  v.metadata({ ref: "ServerEventConversationIdle" }),
);
