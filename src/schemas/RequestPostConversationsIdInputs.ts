import * as v from "valibot";
import { sd, nonBlank } from "./common.ts";

export const requestPostConversationsIdInputsSchema = v.pipe(
  v.strictObject({
    text: nonBlank("入力の本文。空白だけの文字列は受け付けない。"),
  }),
  v.description(sd("RequestPostConversationsIdInputs")),
  v.metadata({ ref: "RequestPostConversationsIdInputs" }),
);
