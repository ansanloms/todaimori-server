import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";
import { messageSchema } from "./Message.ts";

export const serverEventMessagePostedSchema = v.pipe(
  v.object({
    type: evType("message.posted"),
    conversation: conversationSchema,
    message: messageSchema,
  }),
  v.description(sd("ServerEventMessagePosted")),
  v.metadata({ ref: "ServerEventMessagePosted" }),
);
