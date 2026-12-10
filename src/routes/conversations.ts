import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import * as v from "valibot";
import { describeRoute } from "hono-openapi";
import type { Conversations } from "../conversations/conversations.ts";
import type { Logger } from "../logging/logging.ts";
import type { ResponsesOf } from "./response.ts";
import { conversationIdSchema } from "../parameters/ConversationId.ts";
import { requestPostConversationsIdInputsSchema } from "../schemas/RequestPostConversationsIdInputs.ts";
import { requestPostConversationsIdMessagesSchema } from "../schemas/RequestPostConversationsIdMessages.ts";
import { requestPutConversationsIdSchema } from "../schemas/RequestPutConversationsId.ts";
import { responseGetConversationsIdSchema } from "../schemas/ResponseGetConversationsId.ts";
import { responsePutConversationsIdSchema } from "../schemas/ResponsePutConversationsId.ts";
import {
  RequestPostConversationsIdInputs_default,
  RequestPostConversationsIdInputs_withFiles,
  RequestPostConversationsIdInputs_withCorrelationId,
  RequestPostConversationsIdInputs_withSynthetic,
} from "../examples/RequestPostConversationsIdInputs.ts";
import { RequestPostConversationsIdMessages_default } from "../examples/RequestPostConversationsIdMessages.ts";
import {
  RequestPutConversationsId_default,
  RequestPutConversationsId_systemPrompt,
} from "../examples/RequestPutConversationsId.ts";
import {
  ResponseFailure_conversationInvalidConfig,
  ResponseFailure_conversationInvalidInputFiles,
  ResponseFailure_conversationInvalidInputCorrelationId,
  ResponseFailure_conversationInvalidInputSynthetic,
  ResponseFailure_conversationInvalidInputText,
  ResponseFailure_conversationNotFound,
  ResponseFailure_payloadTooLarge,
  ResponseFailure_serverClosing,
} from "../examples/ResponseFailure.ts";
import { ResponseGetConversationsId_default } from "../examples/ResponseGetConversationsId.ts";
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
  problemResponse,
  r500,
} from "./responses.ts";
import { problem } from "./problem.ts";
import { asRecord, requireJson, validateBody, validateId } from "./validate.ts";

const validateConversationId = (logger: Logger) =>
  validateId(conversationIdSchema, logger);
const validateConversationBody = (logger: Logger) =>
  validateBody(
    requestPutConversationsIdSchema,
    ResponseFailure_conversationInvalidConfig.detail,
    undefined,
    logger,
  );
// 入力の body の上限。files を base64 で載せるので大きく取る。
const INPUT_BODY_MAX_BYTES = 32 * 1024 * 1024;
// 超えたら 413 の HTTPException を投げ、app の onError が problem+json に直す。
const limitInputBody = bodyLimit({ maxSize: INPUT_BODY_MAX_BYTES });
// text が不正なら text の detail、files を持ち、その形が不正なら files の detail、correlationId を持ち、文字列でなければ correlationId の detail、synthetic を持ち、真偽値でなければ synthetic の detail を返す。どれでもなければ detail 無し。
const validateInputBody = (logger: Logger) =>
  validateBody(
    requestPostConversationsIdInputsSchema,
    (input) => {
      const body = asRecord(input) ?? {};
      if (
        !v.safeParse(
          requestPostConversationsIdInputsSchema.entries.text,
          body.text,
        ).success
      ) {
        return ResponseFailure_conversationInvalidInputText.detail;
      }
      if (
        "files" in body &&
        !v.safeParse(
          requestPostConversationsIdInputsSchema.entries.files,
          body.files,
        ).success
      ) {
        return ResponseFailure_conversationInvalidInputFiles.detail;
      }
      if (
        "correlationId" in body &&
        !v.safeParse(
          requestPostConversationsIdInputsSchema.entries.correlationId,
          body.correlationId,
        ).success
      ) {
        return ResponseFailure_conversationInvalidInputCorrelationId.detail;
      }
      if (
        "synthetic" in body &&
        !v.safeParse(
          requestPostConversationsIdInputsSchema.entries.synthetic,
          body.synthetic,
        ).success
      ) {
        return ResponseFailure_conversationInvalidInputSynthetic.detail;
      }
      return undefined;
    },
    undefined,
    logger,
  );

// text が不正なら text の detail、それ以外は detail 無し。
const validateMessageBody = (logger: Logger) =>
  validateBody(
    requestPostConversationsIdMessagesSchema,
    (input) => {
      const body = asRecord(input) ?? {};
      if (
        !v.safeParse(
          requestPostConversationsIdMessagesSchema.entries.text,
          body.text,
        ).success
      ) {
        return ResponseFailure_conversationInvalidInputText.detail;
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

const getConversationsIdResponses = {
  200: json("処理に成功した場合。", responseGetConversationsIdSchema, {
    default: ex(ResponseGetConversationsId_default),
  }),
  400: problemResponse("ID が不正な場合。", { invalidId }),
  404: problemResponse(
    "会話が存在しない場合。ID の形が不正な場合は、会話の有無を調べずに 400 を返す。",
    { conversationNotFound },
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
      conversationInvalidInputSynthetic: ex(
        ResponseFailure_conversationInvalidInputSynthetic,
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

const postConversationsIdMessagesResponses = {
  204: empty("文を流した場合。購読者がいなくても返す。"),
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
    .get(
      "/conversations/:id",
      validateConversationId(deps.logger),
      describeRoute({
        operationId: "getConversationsId",
        summary: "会話の取得。",
        tags: ["conversations"],
        description: operationDescription("getConversationsId"),
        responses: getConversationsIdResponses,
      }),
      async (c): Promise<ResponsesOf<typeof getConversationsIdResponses>> => {
        const { id } = c.req.valid("param");
        const found = await deps.conversations.get(id);
        if (found === undefined) {
          return problem(c, 404, ResponseFailure_conversationNotFound.detail);
        }
        return c.json(found, 200);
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
          withSynthetic: ex(RequestPostConversationsIdInputs_withSynthetic),
        }),
        responses: postConversationsIdInputsResponses,
      }),
      async (
        c,
      ): Promise<ResponsesOf<typeof postConversationsIdInputsResponses>> => {
        const { id } = c.req.valid("param");
        const { text, files, correlationId, synthetic } = c.req.valid("json");
        const result = await deps.conversations.input(
          id,
          text,
          files,
          correlationId,
          synthetic,
        );
        if (result === "notFound") {
          return problem(c, 404, ResponseFailure_conversationNotFound.detail);
        }
        if (result === "closing") {
          return problem(c, 503, ResponseFailure_serverClosing.detail);
        }
        return c.body(null, 202);
      },
    )
    .post(
      "/conversations/:id/messages",
      validateConversationId(deps.logger),
      requireJson,
      validateMessageBody(deps.logger),
      describeRoute({
        operationId: "postConversationsIdMessages",
        summary: "文の送信。",
        tags: ["conversations"],
        description: operationDescription("postConversationsIdMessages"),
        requestBody: body(requestPostConversationsIdMessagesSchema, {
          default: ex(RequestPostConversationsIdMessages_default),
        }),
        responses: postConversationsIdMessagesResponses,
      }),
      async (
        c,
      ): Promise<ResponsesOf<typeof postConversationsIdMessagesResponses>> => {
        const { id } = c.req.valid("param");
        const { text } = c.req.valid("json");
        if (!(await deps.conversations.post(id, text))) {
          return problem(c, 404, ResponseFailure_conversationNotFound.detail);
        }
        return c.body(null, 204);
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
          return problem(c, 404, ResponseFailure_conversationNotFound.detail);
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
          return problem(c, 404, ResponseFailure_conversationNotFound.detail);
        }
        return c.body(null, 204);
      },
    );
}
