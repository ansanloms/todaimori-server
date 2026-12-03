import * as v from "valibot";
import { sd, evType, correlationId } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";
import { failureSchema } from "./Failure.ts";

export const serverEventFailureSchema = v.pipe(
  v.object({
    type: evType("failure"),
    conversation: conversationSchema,
    failure: failureSchema,
    correlationId: correlationId(
      "この実行を起こした入力の `correlationId`。入力が付けていなければ省く。",
    ),
  }),
  v.description(sd("ServerEventFailure")),
  v.metadata({ ref: "ServerEventFailure" }),
);
