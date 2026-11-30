import { Hono } from "hono";
import * as v from "valibot";
import type {
  PostConversationsIdInputsResponses,
  PutConversationsIdResponses,
} from "../generated/types/index.ts";
import {
  conversationConfigSchema,
  postConversationsIdInputsBodySchema,
  putConversationsIdPathSchema,
} from "../generated/valibot/index.ts";
import type { Conversations } from "../conversations.ts";
import type { OperationResponse } from "../response.ts";
import { problem } from "./problem.ts";
import { requireJson, validateBody, validateId } from "./validate.ts";

const DETAIL_INVALID_CONFIG = "config に受け付けられない値または項目がある。";
const DETAIL_INVALID_INPUT_TEXT =
  "text は 1 文字以上の空白以外の文字を含む文字列で指定する。";
const DETAIL_CONVERSATION_NOT_FOUND = "指定した会話が存在しない。";

const validateConversationId = validateId(putConversationsIdPathSchema);
// 生成された schema は config を未知の項目を落とす object で出す。定義は未知の項目を弾くので、
// 生成された config の項目をそのまま使い、strictObject で組み直す。
const putConversationBodySchema = v.strictObject({
  config: v.strictObject(conversationConfigSchema.pipe[0].entries),
});
const validateConversationBody = validateBody(
  putConversationBodySchema,
  DETAIL_INVALID_CONFIG,
);
const validateInputBody = validateBody(
  postConversationsIdInputsBodySchema,
  DETAIL_INVALID_INPUT_TEXT,
);

export function createConversationsRoutes(deps: {
  conversations: Conversations;
}): Hono {
  const app = new Hono();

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

  return app;
}
