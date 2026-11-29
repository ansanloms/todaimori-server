import type { TypedResponse } from "hono";
import type { ContentlessStatusCode, StatusCode } from "hono/utils/http-status";

// Kubb が operation ごとに出す対応表 (status がキー、body が値) を、
// Hono の TypedResponse の union にする。handler の戻り値の型に付ける。
// body を持たない status (ContentlessStatusCode。204 等) は、Kubb が body を
// unknown で出すため body の型では見分けられず、status で分けて "body" の応答にする。
// それ以外は JSON の body を持つ応答として扱う。text/event-stream は扱わない。
export type OperationResponse<Responses extends Record<string, unknown>> = {
  [Status in keyof Responses & string]: Status extends `${infer Code extends
    StatusCode}`
    ? Code extends ContentlessStatusCode
      ? TypedResponse<null, Code, "body">
      : TypedResponse<Responses[Status], Code, "json">
    : never;
}[keyof Responses & string];
