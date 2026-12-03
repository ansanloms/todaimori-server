// 名前付きの schema と parameter が共有する部品。md の読み取り、$ref の組み立て、項目の schema を組む関数を置く。
// 名前付きの schema (components に出るもの) は、ここには置かない。
// description の md は、schema と parameter の隣から読むだけで、ここでは書かない。
import { readFileSync } from "node:fs";
import * as path from "node:path";
import * as v from "valibot";

export const sd = (name: string) =>
  readFileSync(path.join(import.meta.dirname, `${name}.md`), "utf8");

// 名前付きの schema から $ref を組む。名前は v.metadata({ ref }) から引くので、文字列の取り違えは起きない。
// 指す先が components に登録されるかどうかは別の話で、openapi.ts で登録する。
export const refOf = (schema: Parameters<typeof v.getMetadata>[0]) => {
  const { ref } = v.getMetadata(schema);
  if (typeof ref !== "string") {
    throw new Error("schema に v.metadata({ ref }) が無い");
  }
  return { $ref: `#/components/schemas/${ref}` };
};

export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;

export const nonBlank = (desc: string) =>
  v.pipe(v.string(), v.minLength(1), v.regex(/\S/), v.description(desc));

export const nonEmpty = (desc: string) =>
  v.pipe(v.string(), v.minLength(1), v.description(desc));

export const clientId = (desc: string) =>
  v.pipe(
    v.string(),
    v.minLength(1),
    v.maxLength(128),
    v.regex(ID_PATTERN),
    v.description(desc),
  );

// format: date-time。valibot の isoTimestamp が JSON Schema の format date-time になる。
export const timestamp = (desc: string) =>
  v.pipe(v.string(), v.isoTimestamp(), v.description(desc));

// 入力が付ける不透明な値。server は解釈しない。
export const correlationId = (desc: string) =>
  v.optional(v.pipe(v.string(), v.description(desc)));

export const evType = <T extends string>(t: T) =>
  v.pipe(v.literal(t), v.description("イベントの種別。"));

export const pd = (name: string) =>
  readFileSync(
    path.join(import.meta.dirname, `../parameters/${name}.md`),
    "utf8",
  );

// 一覧の応答の entries。項目の schema を受けて、items・limit・offset・count を返す。
export const pageEntries = <T extends v.GenericSchema>(item: T) => ({
  items: v.pipe(
    v.array(item),
    v.description("`offset` から最大 `limit` 件の項目。"),
  ),
  limit: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(0),
    v.description("適用した件数の上限。query で省かれたら既定の 100。"),
  ),
  offset: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(0),
    v.description("適用した読み飛ばしの件数。query で省かれたら既定の 0。"),
  ),
  count: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(0),
    v.description("`limit`・`offset` を当てる前の総件数。"),
  ),
});
