import * as v from "valibot";
import { sd, clientId } from "./common.ts";
import { conversationConfigSchema } from "./ConversationConfig.ts";

export const conversationSchema = v.pipe(
  v.object({
    id: clientId(
      "会話の ID。client が決める。server は中身を解釈しない。英数字で始まり、英数字と `.` `_` `:` `-` を使える。大文字と小文字を区別し、正規化しない。",
    ),
    config: conversationConfigSchema,
  }),
  v.description(sd("Conversation")),
  v.metadata({ ref: "Conversation" }),
);

export type Conversation = v.InferOutput<typeof conversationSchema>;
