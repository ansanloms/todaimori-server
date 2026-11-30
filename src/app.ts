import { STATUS_CODES } from "node:http";
import { Hono } from "hono";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { streamSSE } from "hono/streaming";
import { validator } from "hono/validator";
import * as v from "valibot";
import type {
  DeleteSchedulersIdResponses,
  Failure,
  GetSchedulersIdResponses,
  GetSchedulersResponses,
  PostSchedulersIdTriggerResponses,
  PutSchedulersIdResponses,
  Scheduler,
} from "./generated/types/index.ts";
import {
  putSchedulersIdBodySchema,
  putSchedulersIdPathSchema,
} from "./generated/valibot/index.ts";
import type { EventHub } from "./events.ts";
import type { OperationResponse } from "./response.ts";
import { isValidSchedule } from "./schedule.ts";
import type { Scheduling } from "./scheduling.ts";
import type { Collection } from "./store/collection.ts";

const PROBLEM_JSON = { "Content-Type": "application/problem+json" };

const DETAIL_INVALID_ID =
  "id は英数字で始まり、英数字と . _ : - だけを含む 128 文字以内の文字列で指定する。";
const DETAIL_INVALID_SCHEDULE =
  "schedule は cron の書式 (分・時・日・月・曜日の 5 欄。数値・*・範囲・列挙・ステップだけ) で、発火する時刻のある式を指定する。";
const DETAIL_INVALID_BODY = "body が定義に合わない。";
const DETAIL_NOT_FOUND = "指定した定期実行が存在しない。";
// イベントを流さない間も、この間隔でコメント行を流す。
const KEEP_ALIVE_INTERVAL_MS = 15_000;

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

const validateId = validator("param", (value, c) => {
  const parsed = v.safeParse(putSchedulersIdPathSchema, value);
  if (!parsed.success) {
    return problem(c, 400, DETAIL_INVALID_ID);
  }
  return parsed.output;
});

// body を取る route で、body の検査の前に Content-Type のメディアタイプを見る。
// Hono の json の検証は application/*+json も JSON として受けるので、定義どおり application/json に絞る。
// パラメータ (charset 等) は許し、メディアタイプの大文字小文字は区別しない。
const requireJson = createMiddleware(async (c, next) => {
  const mediaType = c.req.header("Content-Type")?.split(";")[0]?.trim();
  if (mediaType?.toLowerCase() !== "application/json") {
    return problem(c, 400);
  }
  await next();
});

const validateBody = validator("json", (value, c) => {
  const parsed = v.safeParse(putSchedulersIdBodySchema, value);
  if (!parsed.success) {
    // schedule が文字列で、pattern だけが合わないときに限り、専用の detail を返す。
    // schedule が無い・文字列でない・空文字の body は、他の body と同じ detail にする。
    const onlySchedule = parsed.issues.every(
      (issue) =>
        issue.path?.[0]?.key === "schedule" &&
        issue.kind === "validation" &&
        issue.type === "regex",
    );
    return problem(
      c,
      400,
      onlySchedule ? DETAIL_INVALID_SCHEDULE : DETAIL_INVALID_BODY,
    );
  }
  if (!isValidSchedule(parsed.output.schedule)) {
    return problem(c, 400, DETAIL_INVALID_SCHEDULE);
  }
  return parsed.output;
});

export function createApp(deps: {
  schedulers: Collection<Scheduler>;
  events: EventHub;
  scheduling: Scheduling;
}): Hono {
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
    requireJson,
    validateBody,
    async (c): Promise<OperationResponse<PutSchedulersIdResponses>> => {
      const { id } = c.req.valid("param");
      const body = c.req.valid("json");
      const scheduler: Scheduler = { id, ...body };
      const { created } = await deps.schedulers.put(id, scheduler);
      deps.scheduling.set(scheduler);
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
      deps.scheduling.remove(id);
      return c.body(null, 204);
    },
  );

  app.post(
    "/schedulers/:id/trigger",
    validateId,
    async (c): Promise<OperationResponse<PostSchedulersIdTriggerResponses>> => {
      const { id } = c.req.valid("param");
      const found = await deps.schedulers.get(id);
      if (found === undefined) {
        return problem(c, 404, DETAIL_NOT_FOUND);
      }
      // 定義は変えない。once が true でも消さない。
      // 繋がっている接続へ書き込みを渡した時点で 204 を返す。届いたかは確かめない。
      deps.events.publish({
        type: "scheduler.triggered",
        scheduler: found,
        trigger: "manual",
      });
      return c.body(null, 204);
    },
  );

  // Last-Event-ID は読まない。event・id・retry は使わず、data だけを流す。
  // 接続直後の状態の再現は、流すものが無い (会話・承認・質問の実装がまだ無い)。
  // scheduler.triggered は再現に含めない。
  // Hono は HEAD を GET の handler で処理して body を捨てる。stream は cancel されず
  // onAbort も呼ばれないので、HEAD では購読も timer も作らず body 無しで返す。
  app.get("/events", (c) => {
    if (c.req.method === "HEAD") {
      return c.body(null, 200, { "Content-Type": "text/event-stream" });
    }
    return streamSSE(c, async (stream) => {
      // 書き込みは待たない。読まない client が 1 つあっても、他の client と発火の応答を止めない。
      const unsubscribe = deps.events.subscribe((event) => {
        void stream.writeSSE({ data: JSON.stringify(event) });
      });
      const timer = setInterval(() => {
        void stream.write(": keep-alive\n\n");
      }, KEEP_ALIVE_INTERVAL_MS);

      // 切断まで callback を終えない。終えると stream が閉じる。
      await new Promise<void>((resolve) => {
        stream.onAbort(() => {
          unsubscribe();
          clearInterval(timer);
          resolve();
        });
      });
    });
  });

  // 定義に無い path と、path は在るがメソッドが違う要求は、どちらもここに落ちる。
  app.notFound((c) => problem(c, 404));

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
