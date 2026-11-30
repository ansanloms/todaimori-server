import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";

export const serverEventConversationUpdatedSchema = v.pipe(
  v.object({
    type: evType("conversation.updated"),
    conversation: conversationSchema,
  }),
  v.description(sd("ServerEventConversationUpdated")),
  v.metadata({ ref: "ServerEventConversationUpdated" }),
);
