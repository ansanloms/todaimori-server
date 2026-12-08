import { STATUS_CODES } from "node:http";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { Failure } from "../schemas/Failure.ts";

export const PROBLEM_JSON = { "Content-Type": "application/problem+json" };

// 400・404・503 の Failure を作る。
export function problem<Status extends 400 | 404 | 503>(
  c: Context,
  status: Status,
  detail?: string,
) {
  return c.json(failure(status, detail), status, PROBLEM_JSON);
}

function failure(status: ContentfulStatusCode, detail?: string): Failure {
  return {
    type: "about:blank",
    title: STATUS_CODES[status] ?? "",
    status,
    ...(detail === undefined ? {} : { detail }),
  };
}

// 任意の status の Failure を返す。route の handler は宣言した status に絞られた problem() を使う。
// title は HTTP の reason phrase にする。
export function anyProblem<Status extends ContentfulStatusCode>(
  c: Context,
  status: Status,
  detail?: string,
) {
  return c.json(failure(status, detail), status, PROBLEM_JSON);
}
