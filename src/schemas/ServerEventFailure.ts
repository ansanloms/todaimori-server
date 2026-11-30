import * as v from "valibot";
import { sd, evType } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";
import { failureSchema } from "./Failure.ts";

export const serverEventFailureSchema = v.pipe(
  v.object({
    type: evType("failure"),
    conversation: conversationSchema,
    failure: failureSchema,
  }),
  v.description(sd("ServerEventFailure")),
  v.metadata({ ref: "ServerEventFailure" }),
);
