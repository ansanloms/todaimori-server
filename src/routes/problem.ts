import { STATUS_CODES } from "node:http";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { Failure } from "../schemas/Failure.ts";

// Failure を problem+json で返す。title は HTTP の reason phrase にする。
export function problem<Status extends ContentfulStatusCode>(
  c: Context,
  status: Status,
  detail?: string,
) {
  const failure: Failure = {
    type: "about:blank",
    title: STATUS_CODES[status] ?? "",
    status,
    detail,
  };
  return c.json(failure, status, {
    "Content-Type": "application/problem+json",
  });
}
