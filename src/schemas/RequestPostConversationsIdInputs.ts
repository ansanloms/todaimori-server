import * as v from "valibot";
import { sd, nonBlank, correlationId } from "./common.ts";
import { inputFileSchema } from "./InputFile.ts";

export const requestPostConversationsIdInputsSchema = v.pipe(
  v.strictObject({
    text: nonBlank("入力の本文。空白だけの文字列は受け付けない。"),
    files: v.optional(
      v.pipe(
        v.array(inputFileSchema),
        v.description("本文に添える画像と PDF。無ければ省くか空にする。"),
      ),
    ),
    correlationId: correlationId(
      "この入力が起こした実行のイベントへ、そのまま載せる値。server は解釈しない。",
    ),
  }),
  v.description(sd("RequestPostConversationsIdInputs")),
  v.metadata({ ref: "RequestPostConversationsIdInputs" }),
);
