import type { TypedResponse } from "hono";
import type { StatusCode } from "hono/utils/http-status";

// Kubb が operation ごとに出す対応表 (status がキー、body が値) を、
// Hono の TypedResponse の union にする。handler の戻り値の型に付ける。
// 対象は JSON の body を持つ応答だけ。body を持たない status (204 等) と
// text/event-stream は扱わない。
export type OperationResponse<Responses extends Record<string, unknown>> = {
  [Status in keyof Responses & string]: Status extends `${infer Code extends
    StatusCode}`
    ? TypedResponse<Responses[Status], Code, "json">
    : never;
}[keyof Responses & string];
