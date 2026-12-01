import { STATUS_CODES } from "node:http";
import type { Context } from "hono";
import type { Failure } from "../schemas/Failure.ts";

export const PROBLEM_JSON = { "Content-Type": "application/problem+json" };

// 400・404・503 の Failure を作る。title は HTTP の reason phrase にする。
export function problem<Status extends 400 | 404 | 503>(
  c: Context,
  status: Status,
  detail?: string,
) {
  const body: Failure = {
    type: "about:blank",
    title: STATUS_CODES[status] ?? "",
    status,
    ...(detail === undefined ? {} : { detail }),
  };
  return c.json(body, status, PROBLEM_JSON);
}
