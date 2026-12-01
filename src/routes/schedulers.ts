import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import type { EventHub } from "../events/events.ts";
import type { Logger } from "../logging/logging.ts";
import type { ResponsesOf } from "./response.ts";
import { isValidSchedule } from "../scheduling/scheduling.ts";
import type { Scheduling } from "../scheduling/scheduling.ts";
import type { Scheduler } from "../schemas/Scheduler.ts";
import type { Collection } from "../store/collection.ts";
import { requestPutSchedulersIdSchema } from "../schemas/RequestPutSchedulersId.ts";
import { responseGetSchedulersIdSchema } from "../schemas/ResponseGetSchedulersId.ts";
import { responseGetSchedulersSchema } from "../schemas/ResponseGetSchedulers.ts";
import { responsePutSchedulersIdSchema } from "../schemas/ResponsePutSchedulersId.ts";
import { schedulerIdSchema } from "../parameters/SchedulerId.ts";
import { RequestPutSchedulersId_default } from "../examples/RequestPutSchedulersId.ts";
import {
  ResponseFailure_schedulerInvalidBody,
  ResponseFailure_schedulerInvalidSchedule,
  ResponseFailure_schedulerNotFound,
} from "../examples/ResponseFailure.ts";
import { ResponseGetSchedulers_default } from "../examples/ResponseGetSchedulers.ts";
import { ResponseGetSchedulersId_default } from "../examples/ResponseGetSchedulersId.ts";
import { ResponsePutSchedulersId_default } from "../examples/ResponsePutSchedulersId.ts";
import {
  body,
  empty,
  ex,
  invalidId,
  invalidJson,
  invalidQuery,
  json,
  operationDescription,
  problem as problemResponse,
  r500,
} from "./responses.ts";
import { paginate } from "./page.ts";
import { problem } from "./problem.ts";
import {
  requireJson,
  validateBody,
  validateId,
  validatePageWith,
} from "./validate.ts";

const DETAIL_INVALID_SCHEDULE = ResponseFailure_schedulerInvalidSchedule.detail;
const DETAIL_INVALID_BODY = ResponseFailure_schedulerInvalidBody.detail;
const DETAIL_NOT_FOUND = ResponseFailure_schedulerNotFound.detail;

const validateSchedulerId = (logger: Logger) =>
  validateId(schedulerIdSchema, logger);
const validateSchedulerBody = (logger: Logger) =>
  validateBody(
    requestPutSchedulersIdSchema,
    DETAIL_INVALID_BODY,
    (body) =>
      isValidSchedule(body.schedule) ? undefined : DETAIL_INVALID_SCHEDULE,
    logger,
  );

const notFound = problemResponse(
  "定期実行が存在しない場合。ID の形が不正な場合は、定期実行の有無を調べずに 400 を返す。",
  { schedulerNotFound: ex(ResponseFailure_schedulerNotFound) },
);

const getSchedulersResponses = {
  200: json("処理に成功した場合。", responseGetSchedulersSchema, {
    default: ex(ResponseGetSchedulers_default),
  }),
  400: problemResponse("`limit` または `offset` が不正な場合。", {
    invalidQuery,
  }),
  500: r500,
};

const getSchedulersIdResponses = {
  200: json("処理に成功した場合。", responseGetSchedulersIdSchema, {
    default: ex(ResponseGetSchedulersId_default),
  }),
  400: problemResponse("ID が不正な場合。", { invalidId }),
  404: notFound,
  500: r500,
};

const putSchedulersIdResponses = {
  200: json("既にある定義を置き換えた場合。", responsePutSchedulersIdSchema, {
    replaced: ex(ResponsePutSchedulersId_default),
  }),
  201: json("定義を作成した場合。", responsePutSchedulersIdSchema, {
    created: ex(ResponsePutSchedulersId_default),
  }),
  400: problemResponse(
    "ID が不正な場合と、body が JSON として読めない場合と、Content-Type が `application/json` でない場合と、body が不正な場合。",
    {
      schedulerInvalidSchedule: ex(ResponseFailure_schedulerInvalidSchedule),
      schedulerInvalidBody: ex(ResponseFailure_schedulerInvalidBody),
      invalidId,
      invalidJson,
    },
  ),
  500: r500,
};

const deleteSchedulersIdResponses = {
  204: empty("削除した場合。"),
  400: problemResponse("ID が不正な場合。", { invalidId }),
  404: notFound,
  500: r500,
};

const postSchedulersIdTriggerResponses = {
  204: empty("知らせを流した場合。"),
  400: problemResponse("ID が不正な場合。", { invalidId }),
  404: notFound,
  500: r500,
};

export function createSchedulersRoutes(deps: {
  schedulers: Collection<Scheduler>;
  scheduling: Scheduling;
  events: EventHub;
  logger: Logger;
}) {
  return new Hono()
    .get(
      "/schedulers",
      validatePageWith(deps.logger),
      describeRoute({
        operationId: "getSchedulers",
        summary: "定期実行の一覧。",
        tags: ["schedulers"],
        description: operationDescription("getSchedulers"),
        responses: getSchedulersResponses,
      }),
      async (c): Promise<ResponsesOf<typeof getSchedulersResponses>> => {
        return c.json(
          paginate(await deps.schedulers.list(), c.req.valid("query")),
          200,
        );
      },
    )
    .get(
      "/schedulers/:id",
      validateSchedulerId(deps.logger),
      describeRoute({
        operationId: "getSchedulersId",
        summary: "定期実行の取得。",
        tags: ["schedulers"],
        description: operationDescription("getSchedulersId"),
        responses: getSchedulersIdResponses,
      }),
      async (c): Promise<ResponsesOf<typeof getSchedulersIdResponses>> => {
        const { id } = c.req.valid("param");
        const found = await deps.schedulers.get(id);
        if (found === undefined) {
          return problem(c, 404, DETAIL_NOT_FOUND);
        }
        return c.json(found, 200);
      },
    )
    .put(
      "/schedulers/:id",
      validateSchedulerId(deps.logger),
      requireJson,
      validateSchedulerBody(deps.logger),
      describeRoute({
        operationId: "putSchedulersId",
        summary: "定期実行の登録と置き換え。",
        tags: ["schedulers"],
        description: operationDescription("putSchedulersId"),
        requestBody: body(requestPutSchedulersIdSchema, {
          default: ex(RequestPutSchedulersId_default),
        }),
        responses: putSchedulersIdResponses,
      }),
      async (c): Promise<ResponsesOf<typeof putSchedulersIdResponses>> => {
        const { id } = c.req.valid("param");
        const body = c.req.valid("json");
        const scheduler: Scheduler = { id, ...body };
        const { created } = await deps.schedulers.put(id, scheduler);
        deps.scheduling.set(scheduler);
        deps.logger.debug("定期実行の定義を置いた。", {
          "todaimori.scheduler.id": id,
          "todaimori.scheduler.schedule": scheduler.schedule,
          "todaimori.scheduler.once": scheduler.once,
        });
        return created ? c.json(scheduler, 201) : c.json(scheduler, 200);
      },
    )
    .delete(
      "/schedulers/:id",
      validateSchedulerId(deps.logger),
      describeRoute({
        operationId: "deleteSchedulersId",
        summary: "定期実行の削除。",
        tags: ["schedulers"],
        description: operationDescription("deleteSchedulersId"),
        responses: deleteSchedulersIdResponses,
      }),
      async (c): Promise<ResponsesOf<typeof deleteSchedulersIdResponses>> => {
        const { id } = c.req.valid("param");
        if (!(await deps.schedulers.delete(id))) {
          return problem(c, 404, DETAIL_NOT_FOUND);
        }
        deps.scheduling.remove(id);
        deps.logger.debug("定期実行の定義を消した。", {
          "todaimori.scheduler.id": id,
        });
        return c.body(null, 204);
      },
    )
    .post(
      "/schedulers/:id/trigger",
      validateSchedulerId(deps.logger),
      describeRoute({
        operationId: "postSchedulersIdTrigger",
        summary: "定期実行の手での発火。",
        tags: ["schedulers"],
        description: operationDescription("postSchedulersIdTrigger"),
        responses: postSchedulersIdTriggerResponses,
      }),
      async (
        c,
      ): Promise<ResponsesOf<typeof postSchedulersIdTriggerResponses>> => {
        const { id } = c.req.valid("param");
        const found = await deps.schedulers.get(id);
        if (found === undefined) {
          return problem(c, 404, DETAIL_NOT_FOUND);
        }
        // 定義は変えない。once が true でも消さない。
        // 繋がっている接続へ書き込みを渡した時点で 204 を返す。届いたかは確かめない。
        deps.logger.info("定期実行を手で発火した。", {
          "todaimori.scheduler.id": id,
          "todaimori.scheduler.trigger": "manual",
        });
        deps.events.publish({
          type: "scheduler.triggered",
          scheduler: found,
          trigger: "manual",
        });
        return c.body(null, 204);
      },
    );
}
