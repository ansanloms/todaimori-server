import * as v from "valibot";
import { sd, nonBlank } from "./common.ts";

export const requestPostConversationsIdMessagesSchema = v.pipe(
  v.strictObject({
    text: nonBlank("流す文。空白だけの文字列は受け付けない。"),
  }),
  v.description(sd("RequestPostConversationsIdMessages")),
  v.metadata({ ref: "RequestPostConversationsIdMessages" }),
);
