import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import * as v from "valibot";
import { describeRoute } from "hono-openapi";
import type { Conversations } from "../conversations/conversations.ts";
import type { Logger } from "../logging/logging.ts";
import type { ResponsesOf } from "./response.ts";
import { conversationIdSchema } from "../parameters/ConversationId.ts";
import { requestPostConversationsIdInputsSchema } from "../schemas/RequestPostConversationsIdInputs.ts";
import { requestPutConversationsIdSchema } from "../schemas/RequestPutConversationsId.ts";
import { responsePutConversationsIdSchema } from "../schemas/ResponsePutConversationsId.ts";
import {
  RequestPostConversationsIdInputs_default,
  RequestPostConversationsIdInputs_withFiles,
  RequestPostConversationsIdInputs_withCorrelationId,
} from "../examples/RequestPostConversationsIdInputs.ts";
import {
  RequestPutConversationsId_default,
  RequestPutConversationsId_systemPrompt,
} from "../examples/RequestPutConversationsId.ts";
import {
  ResponseFailure_conversationInvalidConfig,
  ResponseFailure_conversationInvalidInputFiles,
  ResponseFailure_conversationInvalidInputCorrelationId,
  ResponseFailure_conversationInvalidInputText,
  ResponseFailure_conversationNotFound,
  ResponseFailure_payloadTooLarge,
  ResponseFailure_serverClosing,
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
import { problem } from "./problem.ts";
import { requireJson, validateBody, validateId } from "./validate.ts";

const DETAIL_INVALID_CONFIG = ResponseFailure_conversationInvalidConfig.detail;
const DETAIL_INVALID_INPUT_TEXT =
  ResponseFailure_conversationInvalidInputText.detail;
const DETAIL_INVALID_INPUT_FILES =
  ResponseFailure_conversationInvalidInputFiles.detail;
const DETAIL_INVALID_INPUT_CORRELATION_ID =
  ResponseFailure_conversationInvalidInputCorrelationId.detail;
const DETAIL_CONVERSATION_NOT_FOUND =
  ResponseFailure_conversationNotFound.detail;
const DETAIL_SERVER_CLOSING = ResponseFailure_serverClosing.detail;

const validateConversationId = (logger: Logger) =>
  validateId(conversationIdSchema, logger);
const validateConversationBody = (logger: Logger) =>
  validateBody(
    requestPutConversationsIdSchema,
    DETAIL_INVALID_CONFIG,
    undefined,
    logger,
  );
// 入力の body の上限。files を base64 で載せるので大きく取る。
const INPUT_BODY_MAX_BYTES = 32 * 1024 * 1024;
// 超えたら 413 の HTTPException を投げ、app の onError が problem+json に直す。
const limitInputBody = bodyLimit({ maxSize: INPUT_BODY_MAX_BYTES });
// text が不正なら text の detail、files を持ち、その形が不正なら files の detail、correlationId を持ち、文字列でなければ correlationId の detail を返す。どれでもなければ detail 無し。
const validateInputBody = (logger: Logger) =>
  validateBody(
    requestPostConversationsIdInputsSchema,
    (input) => {
      const body =
        typeof input === "object" && input !== null
          ? (input as {
              text?: unknown;
              files?: unknown;
              correlationId?: unknown;
            })
          : {};
      if (
        !v.safeParse(
          requestPostConversationsIdInputsSchema.entries.text,
          body.text,
        ).success
      ) {
        return DETAIL_INVALID_INPUT_TEXT;
      }
      if (
        "files" in body &&
        !v.safeParse(
          requestPostConversationsIdInputsSchema.entries.files,
          body.files,
        ).success
      ) {
        return DETAIL_INVALID_INPUT_FILES;
      }
      if (
        "correlationId" in body &&
        !v.safeParse(
          requestPostConversationsIdInputsSchema.entries.correlationId,
          body.correlationId,
        ).success
      ) {
        return DETAIL_INVALID_INPUT_CORRELATION_ID;
      }
      return undefined;
    },
    undefined,
    logger,
  );

const payloadTooLarge = ex(ResponseFailure_payloadTooLarge);
const conversationNotFound = ex(ResponseFailure_conversationNotFound);
const serverClosing = ex(ResponseFailure_serverClosing);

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
      conversationInvalidInputFiles: ex(
        ResponseFailure_conversationInvalidInputFiles,
      ),
      conversationInvalidInputCorrelationId: ex(
        ResponseFailure_conversationInvalidInputCorrelationId,
      ),
      invalidId,
      invalidJson,
    },
  ),
  404: problemResponse(
    "会話が存在しない場合。ID が不正な場合は、会話が存在しなくても 400 を返す。body が JSON として読めない場合と、Content-Type が `application/json` でない場合と、body の形が不正な場合も、会話が存在しなくても 400 を返す。",
    { conversationNotFound },
  ),
  413: problemResponse(
    `body の大きさが上限 (${INPUT_BODY_MAX_BYTES / 1024 / 1024} MiB) を超える場合。`,
    {
      payloadTooLarge,
    },
  ),
  503: problemResponse("server が止まる途中の場合。", { serverClosing }),
  500: r500,
};

const deleteConversationsIdResponses = {
  204: empty("削除した場合。"),
  400: problemResponse("ID が不正な場合。", { invalidId }),
  404: problemResponse(
    "会話が存在しない場合。ID の形が不正な場合は、会話の有無を調べずに 400 を返す。",
    { conversationNotFound },
  ),
  500: r500,
};

const postConversationsIdStopResponses = {
  204: empty("停止した場合。何も動いていなくても返す。"),
  400: problemResponse("ID が不正な場合。", { invalidId }),
  404: problemResponse(
    "会話が存在しない場合。ID の形が不正な場合は、会話の有無を調べずに 400 を返す。",
    { conversationNotFound },
  ),
  500: r500,
};

export function createConversationsRoutes(deps: {
  conversations: Conversations;
  logger: Logger;
}) {
  return new Hono()
    .put(
      "/conversations/:id",
      validateConversationId(deps.logger),
      requireJson,
      validateConversationBody(deps.logger),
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
      async (c): Promise<ResponsesOf<typeof putConversationsIdResponses>> => {
        const { id } = c.req.valid("param");
        const { config } = c.req.valid("json");
        const { conversation, created } = await deps.conversations.put(
          id,
          config,
        );
        return created ? c.json(conversation, 201) : c.json(conversation, 200);
      },
    )
    .post(
      "/conversations/:id/inputs",
      validateConversationId(deps.logger),
      requireJson,
      limitInputBody,
      validateInputBody(deps.logger),
      describeRoute({
        operationId: "postConversationsIdInputs",
        summary: "入力の送信。",
        tags: ["conversations"],
        description: operationDescription("postConversationsIdInputs"),
        requestBody: body(requestPostConversationsIdInputsSchema, {
          default: ex(RequestPostConversationsIdInputs_default),
          withFiles: ex(RequestPostConversationsIdInputs_withFiles),
          withCorrelationId: ex(
            RequestPostConversationsIdInputs_withCorrelationId,
          ),
        }),
        responses: postConversationsIdInputsResponses,
      }),
      async (
        c,
      ): Promise<ResponsesOf<typeof postConversationsIdInputsResponses>> => {
        const { id } = c.req.valid("param");
        const { text, files, correlationId } = c.req.valid("json");
        const result = await deps.conversations.input(
          id,
          text,
          files,
          correlationId,
        );
        if (result === "notFound") {
          return problem(c, 404, DETAIL_CONVERSATION_NOT_FOUND);
        }
        if (result === "closing") {
          return problem(c, 503, DETAIL_SERVER_CLOSING);
        }
        return c.body(null, 202);
      },
    )
    .delete(
      "/conversations/:id",
      validateConversationId(deps.logger),
      describeRoute({
        operationId: "deleteConversationsId",
        summary: "会話の削除。",
        tags: ["conversations"],
        description: operationDescription("deleteConversationsId"),
        responses: deleteConversationsIdResponses,
      }),
      async (
        c,
      ): Promise<ResponsesOf<typeof deleteConversationsIdResponses>> => {
        const { id } = c.req.valid("param");
        if (!(await deps.conversations.delete(id))) {
          return problem(c, 404, DETAIL_CONVERSATION_NOT_FOUND);
        }
        return c.body(null, 204);
      },
    )
    .post(
      "/conversations/:id/stop",
      validateConversationId(deps.logger),
      describeRoute({
        operationId: "postConversationsIdStop",
        summary: "実行の停止。",
        tags: ["conversations"],
        description: operationDescription("postConversationsIdStop"),
        responses: postConversationsIdStopResponses,
      }),
      async (
        c,
      ): Promise<ResponsesOf<typeof postConversationsIdStopResponses>> => {
        const { id } = c.req.valid("param");
        if (!(await deps.conversations.stop(id))) {
          return problem(c, 404, DETAIL_CONVERSATION_NOT_FOUND);
        }
        return c.body(null, 204);
      },
    );
}
