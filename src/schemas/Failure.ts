import * as v from "valibot";
import { sd } from "./common.ts";

export const failureSchema = v.pipe(
  v.object({
    // format: uri-reference に当たる valibot の action は無い。metadata で keyword を足すだけで、valibot は検査しない。
    type: v.pipe(
      v.string(),
      v.description(
        "常に `about:blank` である。失敗の種別を識別する値は持たない。",
      ),
      v.metadata({ format: "uri-reference" }),
    ),
    title: v.pipe(
      v.string(),
      v.description("問題の種別の短い要約。人が読むための文である。"),
    ),
    status: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(100),
      v.maxValue(599),
      v.description(
        "HTTP ステータスコード。failure イベントの `failure` では 500 である。",
      ),
    ),
    detail: v.optional(
      v.pipe(v.string(), v.description("今回起きた問題に固有の説明。")),
    ),
    instance: v.optional(
      v.pipe(
        v.string(),
        v.description(
          "今回起きた問題を識別する URI reference。この server はこの欄に値を入れない。",
        ),
        v.metadata({ format: "uri-reference" }),
      ),
    ),
  }),
  v.description(sd("Failure")),
  v.metadata({ ref: "Failure" }),
);

export type Failure = v.InferOutput<typeof failureSchema>;
