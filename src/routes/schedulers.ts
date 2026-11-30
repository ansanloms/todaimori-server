import { Hono } from "hono";
import { describeRoute, validator } from "hono-openapi";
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
  json,
  operationDescription,
  problem as problemResponse,
  r500,
} from "./responses.ts";
import { notImplemented } from "./problem.ts";

const notFound = problemResponse(
  "定期実行が存在しない場合。ID の形が不正な場合は、定期実行の有無を調べずに 400 を返す。",
  { schedulerNotFound: ex(ResponseFailure_schedulerNotFound) },
);

const getSchedulersResponses = {
  200: json("処理に成功した場合。", responseGetSchedulersSchema, {
    default: ex(ResponseGetSchedulers_default),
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

// 未実装。定義に parameter・requestBody・応答を出すためだけに、検査と describeRoute を置く。
export function createSchedulersRoutes(): Hono {
  const app = new Hono();

  app.get(
    "/schedulers",
    notImplemented,
    describeRoute({
      operationId: "getSchedulers",
      summary: "定期実行の一覧。",
      tags: ["schedulers"],
      description: operationDescription("getSchedulers"),
      responses: getSchedulersResponses,
    }),
  );

  app.get(
    "/schedulers/:id",
    notImplemented,
    validator("param", schedulerIdSchema),
    describeRoute({
      operationId: "getSchedulersId",
      summary: "定期実行の取得。",
      tags: ["schedulers"],
      description: operationDescription("getSchedulersId"),
      responses: getSchedulersIdResponses,
    }),
  );

  app.put(
    "/schedulers/:id",
    notImplemented,
    validator("param", schedulerIdSchema),
    validator("json", requestPutSchedulersIdSchema),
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
  );

  app.delete(
    "/schedulers/:id",
    notImplemented,
    validator("param", schedulerIdSchema),
    describeRoute({
      operationId: "deleteSchedulersId",
      summary: "定期実行の削除。",
      tags: ["schedulers"],
      description: operationDescription("deleteSchedulersId"),
      responses: deleteSchedulersIdResponses,
    }),
  );

  app.post(
    "/schedulers/:id/trigger",
    notImplemented,
    validator("param", schedulerIdSchema),
    describeRoute({
      operationId: "postSchedulersIdTrigger",
      summary: "定期実行の手での発火。",
      tags: ["schedulers"],
      description: operationDescription("postSchedulersIdTrigger"),
      responses: postSchedulersIdTriggerResponses,
    }),
  );

  return app;
}
