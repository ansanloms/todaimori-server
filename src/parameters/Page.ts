import * as v from "valibot";
import { pd } from "../schemas/common.ts";

const DEFAULT_LIMIT = 100;
const DEFAULT_OFFSET = 0;

// query は文字列で届くので、Number に直してから検査する。省かれたら既定値になる。
// 定義には validator の typeMode: "output" で出す (既定の input では type: string になる)。
export const pageSchema = v.object({
  limit: v.optional(
    v.pipe(
      v.unknown(),
      v.transform(Number),
      v.integer(),
      v.minValue(0),
      v.description(pd("Limit")),
    ),
    DEFAULT_LIMIT,
  ),
  offset: v.optional(
    v.pipe(
      v.unknown(),
      v.transform(Number),
      v.integer(),
      v.minValue(0),
      v.description(pd("Offset")),
    ),
    DEFAULT_OFFSET,
  ),
});
