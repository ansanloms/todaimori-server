import { STATUS_CODES } from "node:http";
import { Cron } from "croner";
import { Hono } from "hono";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { validator } from "hono/validator";
import * as v from "valibot";
import type {
  DeleteSchedulersIdResponses,
  Failure,
  GetSchedulersIdResponses,
  GetSchedulersResponses,
  PutSchedulersIdResponses,
  Scheduler,
} from "./generated/types/index.ts";
import {
  putSchedulersIdBodySchema,
  putSchedulersIdPathSchema,
} from "./generated/valibot/index.ts";
import type { OperationResponse } from "./response.ts";
import type { Collection } from "./store/collection.ts";

const PROBLEM_JSON = { "Content-Type": "application/problem+json" };

const DETAIL_INVALID_ID =
  "id は英数字で始まり、英数字と . _ : - だけを含む 128 文字以内の文字列で指定する。";
const DETAIL_INVALID_SCHEDULE =
  "schedule は cron の書式 (分・時・日・月・曜日の 5 欄) で指定する。";
const DETAIL_INVALID_BODY = "body が定義に合わない。";
const DETAIL_NOT_FOUND = "指定した定期実行が存在しない。";

// 400 と 404 の Failure を作る。title は HTTP の reason phrase にする。
function problem<Status extends 400 | 404>(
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

// 5 欄の cron の式として解釈できるかを見る。job は動かさない (paused)。
// croner の "5-part" は ISO 8601 の日時や `@daily` で欄数の検査を飛ばすので、先に 5 欄であることを確かめる。
function isValidSchedule(pattern: string): boolean {
  if (pattern.trim().split(/\s+/).length !== 5) {
    return false;
  }
  try {
    new Cron(pattern, { paused: true, mode: "5-part" }).stop();
    return true;
  } catch {
    return false;
  }
}

const validateId = validator("param", (value, c) => {
  const parsed = v.safeParse(putSchedulersIdPathSchema, value);
  if (!parsed.success) {
    return problem(c, 400, DETAIL_INVALID_ID);
  }
  return parsed.output;
});

const validateBody = validator("json", (value, c) => {
  const parsed = v.safeParse(putSchedulersIdBodySchema, value);
  if (!parsed.success) {
    return problem(c, 400, DETAIL_INVALID_BODY);
  }
  if (!isValidSchedule(parsed.output.schedule)) {
    return problem(c, 400, DETAIL_INVALID_SCHEDULE);
  }
  return parsed.output;
});

export function createApp(deps: { schedulers: Collection<Scheduler> }): Hono {
  const app = new Hono();

  app.get(
    "/schedulers",
    async (c): Promise<OperationResponse<GetSchedulersResponses>> => {
      return c.json(await deps.schedulers.list(), 200);
    },
  );

  app.get(
    "/schedulers/:id",
    validateId,
    async (c): Promise<OperationResponse<GetSchedulersIdResponses>> => {
      const { id } = c.req.valid("param");
      const found = await deps.schedulers.get(id);
      if (found === undefined) {
        return problem(c, 404, DETAIL_NOT_FOUND);
      }
      return c.json(found, 200);
    },
  );

  app.put(
    "/schedulers/:id",
    validateId,
    validateBody,
    async (c): Promise<OperationResponse<PutSchedulersIdResponses>> => {
      const { id } = c.req.valid("param");
      const body = c.req.valid("json");
      const scheduler: Scheduler = { id, ...body };
      const { created } = await deps.schedulers.put(id, scheduler);
      return created ? c.json(scheduler, 201) : c.json(scheduler, 200);
    },
  );

  app.delete(
    "/schedulers/:id",
    validateId,
    async (c): Promise<OperationResponse<DeleteSchedulersIdResponses>> => {
      const { id } = c.req.valid("param");
      if (!(await deps.schedulers.delete(id))) {
        return problem(c, 404, DETAIL_NOT_FOUND);
      }
      return c.body(null, 204);
    },
  );

  // 例外の中身は応答に出さない。原因は onError の差し替えで消える Hono 既定の出力に代えて残す。
  // Hono の validator が壊れた JSON に投げるような 4xx の HTTPException は、原因を残さず status のまま返す。
  // 5xx の HTTPException は原因を残した上で、その status のまま返す。
  app.onError((err, c) => {
    if (err instanceof HTTPException) {
      const status = err.status;
      if (status >= 500) {
        console.error(err);
      }
      const body: Failure = {
        type: "about:blank",
        title: STATUS_CODES[status] ?? "",
        status,
      };
      return c.json(body, status, PROBLEM_JSON);
    }
    console.error(err);
    const body: Failure = {
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
    };
    return c.json(body, 500, PROBLEM_JSON);
  });

  return app;
}
