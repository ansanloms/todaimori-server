import { Hono } from "hono";
import { describeRoute, validator } from "hono-openapi";
import { conversationIdSchema } from "../parameters/ConversationId.ts";
import { requestPostConversationsIdInputsSchema } from "../schemas/RequestPostConversationsIdInputs.ts";
import { requestPutConversationsIdSchema } from "../schemas/RequestPutConversationsId.ts";
import { responsePutConversationsIdSchema } from "../schemas/ResponsePutConversationsId.ts";
import { RequestPostConversationsIdInputs_default } from "../examples/RequestPostConversationsIdInputs.ts";
import {
  RequestPutConversationsId_default,
  RequestPutConversationsId_systemPrompt,
} from "../examples/RequestPutConversationsId.ts";
import {
  ResponseFailure_conversationInvalidConfig,
  ResponseFailure_conversationInvalidInputText,
  ResponseFailure_conversationNotFound,
} from "../examples/ResponseFailure.ts";
import {
  ResponsePutConversationsId_default,
  ResponsePutConversationsId_systemPrompt,
} from "../examples/ResponsePutConversationsId.ts";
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

const conversationNotFound = ex(ResponseFailure_conversationNotFound);

const putConversationsIdResponses = {
  200: json(
    "会話が既に存在する場合。設定を body の内容で置き換える。",
    responsePutConversationsIdSchema,
    {
      existing: ex(ResponsePutConversationsId_default),
      existingWithSystemPrompt: ex(ResponsePutConversationsId_systemPrompt),
    },
  ),
  201: json("会話を作成した場合。", responsePutConversationsIdSchema, {
    created: ex(ResponsePutConversationsId_default),
  }),
  400: problemResponse(
    "ID が不正な場合と、body が JSON として読めない場合と、Content-Type が `application/json` でない場合と、設定が不正な場合。",
    {
      invalidId,
      conversationInvalidConfig: ex(ResponseFailure_conversationInvalidConfig),
      invalidJson,
    },
  ),
  500: r500,
};

const postConversationsIdInputsResponses = {
  202: empty("入力を受理した場合。処理の完了は待たない。"),
  400: problemResponse(
    "ID が不正な場合と、body が JSON として読めない場合と、Content-Type が `application/json` でない場合と、body が不正な場合。",
    {
      conversationInvalidInputText: ex(
        ResponseFailure_conversationInvalidInputText,
      ),
      invalidId,
      invalidJson,
    },
  ),
  404: problemResponse(
    "会話が存在しない場合。ID が不正な場合は、会話が存在しなくても 400 を返す。body が JSON として読めない場合と、Content-Type が `application/json` でない場合と、body の形が不正な場合も、会話が存在しなくても 400 を返す。",
    { conversationNotFound },
  ),
  500: r500,
};

// 未実装。定義に parameter・requestBody・応答を出すためだけに、検査と describeRoute を置く。
export function createConversationsRoutes(): Hono {
  const app = new Hono();

  app.put(
    "/conversations/:id",
    notImplemented,
    validator("param", conversationIdSchema),
    validator("json", requestPutConversationsIdSchema),
    describeRoute({
      operationId: "putConversationsId",
      summary: "会話の作成または設定の置き換え。",
      tags: ["conversations"],
      description: operationDescription("putConversationsId"),
      requestBody: body(requestPutConversationsIdSchema, {
        default: ex(RequestPutConversationsId_default),
        systemPrompt: ex(RequestPutConversationsId_systemPrompt),
      }),
      responses: putConversationsIdResponses,
    }),
  );

  app.post(
    "/conversations/:id/inputs",
    notImplemented,
    validator("param", conversationIdSchema),
    validator("json", requestPostConversationsIdInputsSchema),
    describeRoute({
      operationId: "postConversationsIdInputs",
      summary: "入力の送信。",
      tags: ["conversations"],
      description: operationDescription("postConversationsIdInputs"),
      requestBody: body(requestPostConversationsIdInputsSchema, {
        default: ex(RequestPostConversationsIdInputs_default),
      }),
      responses: postConversationsIdInputsResponses,
    }),
  );

  app.delete(
    "/conversations/:id",
    notImplemented,
    validator("param", conversationIdSchema),
    describeRoute({
      operationId: "deleteConversationsId",
      summary: "会話の削除。",
      tags: ["conversations"],
      description: operationDescription("deleteConversationsId"),
      responses: {
        204: empty("削除した場合。"),
        400: problemResponse("ID が不正な場合。", { invalidId }),
        404: problemResponse(
          "会話が存在しない場合。ID の形が不正な場合は、会話の有無を調べずに 400 を返す。",
          { conversationNotFound },
        ),
        500: r500,
      },
    }),
  );

  app.post(
    "/conversations/:id/stop",
    notImplemented,
    validator("param", conversationIdSchema),
    describeRoute({
      operationId: "postConversationsIdStop",
      summary: "実行の停止。",
      tags: ["conversations"],
      description: operationDescription("postConversationsIdStop"),
      responses: {
        204: empty("停止した場合。何も動いていなくても返す。"),
        400: problemResponse("ID が不正な場合。", { invalidId }),
        404: problemResponse(
          "会話が存在しない場合。ID の形が不正な場合は、会話の有無を調べずに 400 を返す。",
          { conversationNotFound },
        ),
        500: r500,
      },
    }),
  );

  return app;
}
