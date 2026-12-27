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

// 入力の body の上限。files を base64 で載せるので大きく取る。
const INPUT_BODY_MAX_BYTES = 32 * 1024 * 1024;
// 超えたら 413 の HTTPException を投げ、app の onError が problem+json に直す。
const limitInputBody = bodyLimit({ maxSize: INPUT_BODY_MAX_BYTES });
// 不正な field のうち、details の並びで最初のものの detail を返す。どれでもなければ detail 無し。
const detailByField =
  <E extends v.ObjectEntries>(
    entries: E,
    details: Partial<Record<keyof E, string>>,
  ) =>
  (input: unknown): string | undefined => {
    const body = asRecord(input) ?? {};
    return Object.entries<string | undefined>(details).find(
      ([key]) => !v.is(entries[key], body[key]),
    )?.[1];
  };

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
  const validateConversationId = validateId(conversationIdSchema, deps.logger);

  return new Hono()
    .put(
      "/conversations/:id",
      validateConversationId,
      requireJson(deps.logger),
      validateBody(
        requestPutConversationsIdSchema,
        ResponseFailure_conversationInvalidConfig.detail,
        deps.logger,
      ),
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
      (c): ResponsesOf<typeof putConversationsIdResponses> => {
        const { id } = c.req.valid("param");
        const { config } = c.req.valid("json");
        const { conversation, created } = deps.conversations.put(id, config);
        return created ? c.json(conversation, 201) : c.json(conversation, 200);
      },
    )
    .get(
      "/conversations/:id",
      validateConversationId,
      describeRoute({
        operationId: "getConversationsId",
        summary: "会話の取得。",
        tags: ["conversations"],
        description: operationDescription("getConversationsId"),
        responses: getConversationsIdResponses,
      }),
      (c): ResponsesOf<typeof getConversationsIdResponses> => {
        const { id } = c.req.valid("param");
        const found = deps.conversations.get(id);
        if (found === undefined) {
          return problem(c, 404, ResponseFailure_conversationNotFound.detail);
        }
        return c.json(found, 200);
      },
    )
    .post(
      "/conversations/:id/inputs",
      validateConversationId,
      requireJson(deps.logger),
      limitInputBody,
      validateBody(
        requestPostConversationsIdInputsSchema,
        detailByField(requestPostConversationsIdInputsSchema.entries, {
          text: ResponseFailure_conversationInvalidInputText.detail,
          files: ResponseFailure_conversationInvalidInputFiles.detail,
          correlationId:
            ResponseFailure_conversationInvalidInputCorrelationId.detail,
          synthetic: ResponseFailure_conversationInvalidInputSynthetic.detail,
        }),
        deps.logger,
      ),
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
      (c): ResponsesOf<typeof postConversationsIdInputsResponses> => {
        const { id } = c.req.valid("param");
        const result = deps.conversations.input(id, c.req.valid("json"));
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
      validateConversationId,
      requireJson(deps.logger),
      validateBody(
        requestPostConversationsIdMessagesSchema,
        detailByField(requestPostConversationsIdMessagesSchema.entries, {
          text: ResponseFailure_conversationInvalidInputText.detail,
        }),
        deps.logger,
      ),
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
      (c): ResponsesOf<typeof postConversationsIdMessagesResponses> => {
        const { id } = c.req.valid("param");
        const { text } = c.req.valid("json");
        if (!deps.conversations.post(id, text)) {
          return problem(c, 404, ResponseFailure_conversationNotFound.detail);
        }
        return c.body(null, 204);
      },
    )
    .delete(
      "/conversations/:id",
      validateConversationId,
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
      validateConversationId,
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
