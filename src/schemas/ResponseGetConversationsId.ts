import * as v from "valibot";
import { sd } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";

export const responseGetConversationsIdSchema = v.pipe(
  v.intersect([conversationSchema]),
  v.description(sd("ResponseGetConversationsId")),
  v.metadata({ ref: "ResponseGetConversationsId" }),
);
