import { Hono } from "hono";
import { describeRoute, validator } from "hono-openapi";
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
import { notImplemented } from "./problem.ts";
import {
  body,
  empty,
  ex,
  invalidJson,
  json,
  operationDescription,
  problem,
  r500,
} from "./responses.ts";

// 未実装。定義に parameter・requestBody・応答を出すためだけに、検査と describeRoute を置く。
export function createApprovalsRoutes() {
  return new Hono()

    .get(
      "/approvals",
      notImplemented,
      describeRoute({
        operationId: "getApprovals",
        summary: "待っている承認の一覧。",
        tags: ["approvals"],
        description: operationDescription("getApprovals"),
        responses: {
          200: json("処理に成功した場合。", responseGetApprovalsSchema, {
            default: ex(ResponseGetApprovals_default),
          }),
          500: r500,
        },
      }),
    )

    .post(
      "/approvals/:id/answer",
      notImplemented,
      validator("param", approvalIdSchema),
      validator("json", requestPostApprovalsIdAnswerSchema),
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
        responses: {
          204: empty("答えを受け付けた場合。"),
          400: problem(
            "body が JSON として読めない場合。Content-Type が `application/json` でない場合。body が不正な場合。`rules` を持たない承認に `allowAlways` で答えた場合。`deny` 以外の答えに `comment` を付けた場合。",
            {
              approvalInvalidAnswer: ex(ResponseFailure_approvalInvalidAnswer),
              approvalRulesMissing: ex(ResponseFailure_approvalRulesMissing),
              approvalCommentNotAllowed: ex(
                ResponseFailure_approvalCommentNotAllowed,
              ),
              invalidJson,
            },
          ),
          404: problem(
            "承認が存在しない場合。答えが出た承認、期限が過ぎた承認、打ち切られた承認も含む。body が JSON として読めない場合と Content-Type が `application/json` でない場合と body の形が不正な場合は、承認が存在しなくても 400 を返す。",
            { approvalNotFound: ex(ResponseFailure_approvalNotFound) },
          ),
          500: r500,
        },
      }),
    );
}
