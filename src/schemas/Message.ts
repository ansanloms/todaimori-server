import * as v from "valibot";
import { sd, nonEmpty } from "./common.ts";

export const messageSchema = v.pipe(
  v.object({
    id: nonEmpty("Message の ID。server が発行する不透明な文字列である。"),
    text: v.pipe(
      v.string(),
      v.description(
        "本文。AI の応答のまとまりの全文か、client が流した文である。",
      ),
    ),
  }),
  v.description(sd("Message")),
  v.metadata({ ref: "Message" }),
);
