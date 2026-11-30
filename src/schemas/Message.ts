import * as v from "valibot";
import { sd, nonEmpty } from "./common.ts";

export const messageSchema = v.pipe(
  v.object({
    id: nonEmpty("Message の ID。server が発行する不透明な文字列である。"),
    text: v.pipe(
      v.string(),
      v.description("応答の本文。まとまりの全文である。"),
    ),
  }),
  v.description(sd("Message")),
  v.metadata({ ref: "Message" }),
);
