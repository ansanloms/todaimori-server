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
  PostConversationsIdInputsResponses,
  PostSchedulersIdTriggerResponses,
  PutConversationsIdResponses,
  PutSchedulersIdResponses,
  Scheduler,
  ServerEvent,
} from "./generated/types/index.ts";
import {
  conversationConfigSchema,
  postConversationsIdInputsBodySchema,
  putConversationsIdPathSchema,
  putSchedulersIdBodySchema,
  putSchedulersIdPathSchema,
} from "./generated/valibot/index.ts";
import type { Conversations } from "./conversations.ts";
import { isValidEffort } from "./engine.ts";
import type { EventHub } from "./events.ts";
import type { OperationResponse } from "./response.ts";
import { isValidSchedule } from "./schedule.ts";
import type { Scheduling } from "./scheduling.ts";
import type { Collection } from "./store/collection.ts";

const PROBLEM_JSON = { "Content-Type": "application/problem+json" };

const DETAIL_INVALID_ID =
  "id は英数字で始まり、英数字と . _ : - だけを含む 128 文字以内の文字列で指定する。";
const DETAIL_INVALID_SCHEDULE =
  "schedule は cron の書式 (分・時・日・月・曜日の 5 欄) で指定する。";
const DETAIL_INVALID_BODY = "body が定義に合わない。";
const DETAIL_INVALID_CONFIG = "config に受け付けられない値または項目がある。";
const DETAIL_INVALID_INPUT_TEXT =
  "text は 1 文字以上の空白以外の文字を含む文字列で指定する。";
const DETAIL_NOT_FOUND = "指定した定期実行が存在しない。";
const DETAIL_CONVERSATION_NOT_FOUND = "指定した会話が存在しない。";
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

// path の id は、定期実行も会話も同じ形である。schema は route の operation のものを渡す。
function validateId(schema: v.GenericSchema<unknown, { id: string }>) {
  return validator("param", (value, c) => {
    const parsed = v.safeParse(schema, value);
    if (!parsed.success) {
      return problem(c, 400, DETAIL_INVALID_ID);
    }
    return parsed.output;
  });
}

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

// schema に合わなければ detail を付けて 400 を返す。check は schema の外の検査で、問題があれば detail を返す。
function validateBody<Output>(
  schema: v.GenericSchema<unknown, Output>,
  detail: string,
  check?: (body: Output) => string | undefined,
) {
  return validator("json", (value, c) => {
    const parsed = v.safeParse(schema, value);
    if (!parsed.success) {
      return problem(c, 400, detail);
    }
    const problemDetail = check?.(parsed.output);
    if (problemDetail !== undefined) {
      return problem(c, 400, problemDetail);
    }
    return parsed.output;
  });
}

const validateSchedulerId = validateId(putSchedulersIdPathSchema);
const validateConversationId = validateId(putConversationsIdPathSchema);
const validateSchedulerBody = validateBody(
  putSchedulersIdBodySchema,
  DETAIL_INVALID_BODY,
  (body) =>
    isValidSchedule(body.schedule) ? undefined : DETAIL_INVALID_SCHEDULE,
);
// 生成された schema は config を未知の項目を落とす object で出す。定義は未知の項目を弾くので、
// 生成された config の項目をそのまま使い、strictObject で組み直す。
const putConversationBodySchema = v.strictObject({
  config: v.strictObject(conversationConfigSchema.pipe[0].entries),
});
const validateConversationBody = validateBody(
  putConversationBodySchema,
  DETAIL_INVALID_CONFIG,
  (body) =>
    isValidEffort(body.config.effort) ? undefined : DETAIL_INVALID_CONFIG,
);
const validateInputBody = validateBody(
  postConversationsIdInputsBodySchema,
  DETAIL_INVALID_INPUT_TEXT,
);

export function createApp(deps: {
  schedulers: Collection<Scheduler>;
  events: EventHub;
  scheduling: Scheduling;
  conversations: Conversations;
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
    validateSchedulerId,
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
    validateSchedulerId,
    requireJson,
    validateSchedulerBody,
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
    validateSchedulerId,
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
    validateSchedulerId,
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

  app.put(
    "/conversations/:id",
    validateConversationId,
    requireJson,
    validateConversationBody,
    async (c): Promise<OperationResponse<PutConversationsIdResponses>> => {
      const { id } = c.req.valid("param");
      const { config } = c.req.valid("json");
      const { conversation, created } = await deps.conversations.put(
        id,
        config,
      );
      return created ? c.json(conversation, 201) : c.json(conversation, 200);
    },
  );

  app.post(
    "/conversations/:id/inputs",
    validateConversationId,
    requireJson,
    validateInputBody,
    async (
      c,
    ): Promise<OperationResponse<PostConversationsIdInputsResponses>> => {
      const { id } = c.req.valid("param");
      const { text } = c.req.valid("json");
      if (!(await deps.conversations.input(id, text))) {
        return problem(c, 404, DETAIL_CONVERSATION_NOT_FOUND);
      }
      return c.body(null, 202);
    },
  );

  // Last-Event-ID は読まない。event・id・retry は使わず、data だけを流す。
  // 接続直後に、実行中の会話の conversation.running を流す (承認・質問の実装はまだ無い)。
  // scheduler.triggered は再現に含めない。
  // 再現と購読の間でイベントを取りこぼさないよう、先に購読して再現を書き終えるまで溜め、その後に溜めた分を流す。
  // Hono は HEAD を GET の handler で処理して body を捨てる。stream は cancel されず
  // onAbort も呼ばれないので、HEAD では購読も timer も作らず body 無しで返す。
  app.get("/events", (c) => {
    if (c.req.method === "HEAD") {
      return c.body(null, 200, { "Content-Type": "text/event-stream" });
    }
    return streamSSE(c, async (stream) => {
      // 書き込みは待たない。読まない client が 1 つあっても、他の client と発火の応答を止めない。
      const write = (event: ServerEvent) => {
        void stream.writeSSE({ data: JSON.stringify(event) });
      };
      let buffered: ServerEvent[] | undefined = [];
      const unsubscribe = deps.events.subscribe((event) => {
        if (buffered === undefined) {
          write(event);
        } else {
          buffered.push(event);
        }
      });
      const timer = setInterval(() => {
        void stream.write(": keep-alive\n\n");
      }, KEEP_ALIVE_INTERVAL_MS);
      const cleanup = () => {
        unsubscribe();
        clearInterval(timer);
      };

      // 切断まで callback を終えない。終えると stream が閉じる。
      const aborted = new Promise<void>((resolve) => {
        stream.onAbort(() => {
          cleanup();
          resolve();
        });
      });

      try {
        for (const conversation of await deps.conversations.running()) {
          write({ type: "conversation.running", conversation });
        }
      } catch (err) {
        // 再現できなければ、切断だけで伝える。
        cleanup();
        throw err;
      }
      const pending = buffered;
      buffered = undefined;
      for (const event of pending) {
        write(event);
      }
      await aborted;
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
