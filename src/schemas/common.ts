// 名前付きの schema と parameter が共有する部品。md の読み取り、$ref の組み立て、項目の schema を組む関数を置く。
// 名前付きの schema (components に出るもの) は、ここには置かない。
// description の md は docs/api から読むだけで、ここでは書かない。
import { readFileSync } from "node:fs";
import * as path from "node:path";
import * as v from "valibot";

const DOCS_API = path.join(import.meta.dirname, "../../docs/api");

export const readDoc = (file: string) =>
  readFileSync(path.join(DOCS_API, file), "utf8");

export const sd = (name: string) =>
  readDoc(`components/schemas/descriptions/${name}.md`);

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

export const evType = <T extends string>(t: T) =>
  v.pipe(v.literal(t), v.description("イベントの種別。"));

export const pd = (name: string) =>
  readDoc(`components/parameters/descriptions/${name}.md`);
