import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";
import { messageSchema } from "./Message.ts";

export const serverEventMessageCreatedSchema = v.pipe(
  v.object({
    type: evType("message.created"),
    conversation: conversationSchema,
    message: messageSchema,
  }),
  v.description(sd("ServerEventMessageCreated")),
  v.metadata({ ref: "ServerEventMessageCreated" }),
);
