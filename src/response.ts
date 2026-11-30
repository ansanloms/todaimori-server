import type { TypedResponse } from "hono";
import type { ContentlessStatusCode, StatusCode } from "hono/utils/http-status";

// Kubb が operation ごとに出す対応表 (status がキー、body が値) を、
// Hono の TypedResponse の union にする。handler の戻り値の型に付ける。
// body を持たない応答は "body" の応答にする。該当するのは、status が
// ContentlessStatusCode (204 等) の場合と、Kubb が body を unknown で出す場合 (202 等)。
// それ以外は JSON の body を持つ応答として扱う。text/event-stream は扱わない。
// 制限: body の型が unknown になるのは、今は body を持たない status だけである。
// 自由な形の JSON (Kubb が unknown で出す schema) を返す応答が定義に入ると、
// この判定では body 無しの応答と見分けられず、c.json が型で弾かれる。そのときに直す。
export type OperationResponse<Responses extends Record<string, unknown>> = {
  [Status in keyof Responses & string]: Status extends `${infer Code extends
    StatusCode}`
    ? Code extends ContentlessStatusCode
      ? TypedResponse<null, Code, "body">
      : unknown extends Responses[Status]
        ? TypedResponse<null, Code, "body">
        : TypedResponse<Responses[Status], Code, "json">
    : never;
}[keyof Responses & string];
