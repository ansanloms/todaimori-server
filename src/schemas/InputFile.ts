import * as v from "valibot";
import { sd, nonEmpty } from "./common.ts";

export const inputFileSchema = v.pipe(
  v.strictObject({
    mediaType: nonEmpty(
      "ファイルの media type。`application/pdf` は PDF、それ以外は画像として AI に渡す。",
    ),
    data: nonEmpty("ファイルの中身を base64 にした文字列。"),
  }),
  v.description(sd("InputFile")),
  v.metadata({ ref: "InputFile" }),
);

export type InputFile = v.InferOutput<typeof inputFileSchema>;
