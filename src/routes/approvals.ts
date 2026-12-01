import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import type { Conversations } from "../conversations/conversations.ts";
import type { Logger } from "../logging/logging.ts";
import type { ResponsesOf } from "./response.ts";
import { approvalIdSchema } from "../parameters/ApprovalId.ts";
import { requestPostApprovalsIdAnswerSchema } from "../schemas/RequestPostApprovalsIdAnswer.ts";
import { responseGetApprovalsSchema } from "../schemas/ResponseGetApprovals.ts";
import {
  RequestPostApprovalsIdAnswer_allow,
  RequestPostApprovalsIdAnswer_allowAlways,
  RequestPostApprovalsIdAnswer_deny,
  RequestPostApprovalsIdAnswer_denyWithComment,
} from "../examples/RequestPostApprovalsIdAnswer.ts";
import {
  ResponseFailure_approvalCommentNotAllowed,
  ResponseFailure_approvalInvalidAnswer,
  ResponseFailure_approvalNotFound,
  ResponseFailure_approvalRulesMissing,
} from "../examples/ResponseFailure.ts";
import { ResponseGetApprovals_default } from "../examples/ResponseGetApprovals.ts";
import {
  body,
  empty,
  ex,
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
  validateIssuedId,
  validatePageWith,
} from "./validate.ts";

// body の形の違反の detail。定義の例の文言に合わせる。
// 例に当たらない違反は detail を付けない。
// answer が allow・allowAlways・deny のどれでもない場合 (無い、object でない body を含む) は answer の文言にする。
// answer が allow・allowAlways で comment のキーがある場合は comment の文言にする。
function invalidAnswerDetail(input: unknown): string | undefined {
  const object =
    typeof input === "object" && input !== null ? input : undefined;
  const answer =
    object !== undefined && "answer" in object ? object.answer : undefined;
  if (answer === "allow" || answer === "allowAlways") {
    return object !== undefined && "comment" in object
      ? ResponseFailure_approvalCommentNotAllowed.detail
      : undefined;
  }
  if (answer === "deny") {
    return undefined;
  }
  return ResponseFailure_approvalInvalidAnswer.detail;
}

const validateApprovalId = (logger: Logger) =>
  validateIssuedId(approvalIdSchema, logger);
const validateAnswerBody = (logger: Logger) =>
  validateBody(
    requestPostApprovalsIdAnswerSchema,
    invalidAnswerDetail,
    undefined,
    logger,
  );

const getApprovalsResponses = {
  200: json("処理に成功した場合。", responseGetApprovalsSchema, {
    default: ex(ResponseGetApprovals_default),
  }),
  400: problemResponse("`limit` または `offset` が不正な場合。", {
    invalidQuery,
  }),
  500: r500,
};

const postApprovalsIdAnswerResponses = {
  204: empty("答えを受け付けた場合。"),
  400: problemResponse(
    "body が JSON として読めない場合。Content-Type が `application/json` でない場合。body が不正な場合。`rules` を持たない承認に `allowAlways` で答えた場合。`deny` 以外の答えに `comment` を付けた場合。",
    {
      approvalInvalidAnswer: ex(ResponseFailure_approvalInvalidAnswer),
      approvalRulesMissing: ex(ResponseFailure_approvalRulesMissing),
      approvalCommentNotAllowed: ex(ResponseFailure_approvalCommentNotAllowed),
      invalidJson,
    },
  ),
  404: problemResponse(
    "承認が存在しない場合。答えが出た承認、期限が過ぎた承認、打ち切られた承認も含む。body が JSON として読めない場合と Content-Type が `application/json` でない場合と body の形が不正な場合は、承認が存在しなくても 400 を返す。",
    { approvalNotFound: ex(ResponseFailure_approvalNotFound) },
  ),
  500: r500,
};

export function createApprovalsRoutes(deps: {
  conversations: Conversations;
  logger: Logger;
}) {
  return new Hono()
    .get(
      "/approvals",
      validatePageWith(deps.logger),
      describeRoute({
        operationId: "getApprovals",
        summary: "待っている承認の一覧。",
        tags: ["approvals"],
        description: operationDescription("getApprovals"),
        responses: getApprovalsResponses,
      }),
      async (c): Promise<ResponsesOf<typeof getApprovalsResponses>> =>
        c.json(
          paginate(await deps.conversations.approvals(), c.req.valid("query")),
          200,
        ),
    )
    .post(
      "/approvals/:id/answer",
      validateApprovalId(deps.logger),
      requireJson,
      validateAnswerBody(deps.logger),
      describeRoute({
        operationId: "postApprovalsIdAnswer",
        summary: "承認への答え。",
        tags: ["approvals"],
        description: operationDescription("postApprovalsIdAnswer"),
        requestBody: body(requestPostApprovalsIdAnswerSchema, {
          allow: ex(RequestPostApprovalsIdAnswer_allow),
          allowAlways: ex(RequestPostApprovalsIdAnswer_allowAlways),
          deny: ex(RequestPostApprovalsIdAnswer_deny),
          denyWithComment: ex(RequestPostApprovalsIdAnswer_denyWithComment),
        }),
        responses: postApprovalsIdAnswerResponses,
      }),
      async (
        c,
      ): Promise<ResponsesOf<typeof postApprovalsIdAnswerResponses>> => {
        const { id } = c.req.valid("param");
        const result = await deps.conversations.answerApproval(
          id,
          c.req.valid("json"),
        );
        switch (result.status) {
          case "notFound":
            return problem(c, 404, ResponseFailure_approvalNotFound.detail);
          case "rulesMissing":
            return problem(c, 400, ResponseFailure_approvalRulesMissing.detail);
          case "answered":
            return c.body(null, 204);
        }
      },
    );
}
