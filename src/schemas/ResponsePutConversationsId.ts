import * as v from "valibot";
import { sd } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";

export const responsePutConversationsIdSchema = v.pipe(
  v.intersect([conversationSchema]),
  v.description(sd("ResponsePutConversationsId")),
  v.metadata({ ref: "ResponsePutConversationsId" }),
);
