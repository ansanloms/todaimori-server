import { STATUS_CODES } from "node:http";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { Failure } from "../schemas/Failure.ts";

export const PROBLEM_JSON = { "Content-Type": "application/problem+json" };

// Failure を作る。title は HTTP の reason phrase にする。
export function problem<Status extends ContentfulStatusCode>(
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
