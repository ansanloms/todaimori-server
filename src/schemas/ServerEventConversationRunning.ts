import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";

export const serverEventConversationRunningSchema = v.pipe(
  v.object({
    type: evType("conversation.running"),
    conversation: conversationSchema,
  }),
  v.description(sd("ServerEventConversationRunning")),
  v.metadata({ ref: "ServerEventConversationRunning" }),
);
