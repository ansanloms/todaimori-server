import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import type { Conversations } from "../conversations/conversations.ts";
import type { Logger } from "../logging/logging.ts";
import type { ResponsesOf } from "./response.ts";
import { questionIdSchema } from "../parameters/QuestionId.ts";
import { requestPostQuestionsIdAnswerSchema } from "../schemas/RequestPostQuestionsIdAnswer.ts";
import { responseGetQuestionsSchema } from "../schemas/ResponseGetQuestions.ts";
import {
  RequestPostQuestionsIdAnswer_decline,
  RequestPostQuestionsIdAnswer_declineWithComment,
  RequestPostQuestionsIdAnswer_reply,
  RequestPostQuestionsIdAnswer_replyMultiSelect,
  RequestPostQuestionsIdAnswer_replyText,
} from "../examples/RequestPostQuestionsIdAnswer.ts";
import {
  ResponseFailure_questionAnswersCountMismatch,
  ResponseFailure_questionAnswersMissing,
  ResponseFailure_questionAnswersNotAllowed,
  ResponseFailure_questionCommentNotAllowed,
  ResponseFailure_questionInvalidAnswer,
  ResponseFailure_questionLabelUnknown,
  ResponseFailure_questionNotFound,
  ResponseFailure_questionSelectionInvalid,
} from "../examples/ResponseFailure.ts";
import { ResponseGetQuestions_default } from "../examples/ResponseGetQuestions.ts";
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

// body の形の違反の detail。定義の例の文言に合わせ、例に当たらない違反は detail を付けない。
// answer が reply・decline のどれでもない場合 (無い、object でない body を含む) は answer の文言にする。
// reply に answers が無い場合、reply に comment を付けた場合、decline に answers を付けた場合も例に当たる。
function invalidAnswerDetail(input: unknown): string | undefined {
  const object =
    typeof input === "object" && input !== null ? input : undefined;
  const answer =
    object !== undefined && "answer" in object ? object.answer : undefined;
  if (object === undefined || (answer !== "reply" && answer !== "decline")) {
    return ResponseFailure_questionInvalidAnswer.detail;
  }
  if (answer === "reply") {
    if (!("answers" in object)) {
      return ResponseFailure_questionAnswersMissing.detail;
    }
    if ("comment" in object) {
      return ResponseFailure_questionCommentNotAllowed.detail;
    }
  }
  if (answer === "decline" && "answers" in object) {
    return ResponseFailure_questionAnswersNotAllowed.detail;
  }
  return undefined;
}

const validateQuestionId = (logger: Logger) =>
  validateIssuedId(questionIdSchema, logger);
const validateAnswerBody = (logger: Logger) =>
  validateBody(
    requestPostQuestionsIdAnswerSchema,
    invalidAnswerDetail,
    undefined,
    logger,
  );

const getQuestionsResponses = {
  200: json("処理に成功した場合。", responseGetQuestionsSchema, {
    default: ex(ResponseGetQuestions_default),
  }),
  400: problemResponse("`limit` または `offset` が不正な場合。", {
    invalidQuery,
  }),
  500: r500,
};

const postQuestionsIdAnswerResponses = {
  204: empty("答えを受け付けた場合。"),
  400: problemResponse(
    "body が JSON として読めない場合と、Content-Type が `application/json` でない場合と、body が不正な場合。`reply` に `answers` が無い場合。`answers` の個数が `questions` と違う場合。その質問の `options` に無い `label` を選んだ場合。`multiSelect` が `false` の質問に 2 つ以上の `labels` を選んだ場合や `labels` と `text` の両方を付けた場合。`decline` に `answers` を付けた場合。`reply` に `comment` を付けた場合。",
    {
      questionInvalidAnswer: ex(ResponseFailure_questionInvalidAnswer),
      questionAnswersMissing: ex(ResponseFailure_questionAnswersMissing),
      questionAnswersCountMismatch: ex(
        ResponseFailure_questionAnswersCountMismatch,
      ),
      questionLabelUnknown: ex(ResponseFailure_questionLabelUnknown),
      questionSelectionInvalid: ex(ResponseFailure_questionSelectionInvalid),
      questionAnswersNotAllowed: ex(ResponseFailure_questionAnswersNotAllowed),
      questionCommentNotAllowed: ex(ResponseFailure_questionCommentNotAllowed),
      invalidJson,
    },
  ),
  404: problemResponse(
    "質問が存在しない場合。答えが出た質問、期限が過ぎた質問、打ち切られた質問も含む。body が JSON として読めない場合と Content-Type が `application/json` でない場合と body の形が不正な場合は、質問が存在しなくても 400 を返す。",
    { questionNotFound: ex(ResponseFailure_questionNotFound) },
  ),
  500: r500,
};

const INVALID_REPLY_DETAIL = {
  countMismatch: ResponseFailure_questionAnswersCountMismatch.detail,
  labelUnknown: ResponseFailure_questionLabelUnknown.detail,
  selectionInvalid: ResponseFailure_questionSelectionInvalid.detail,
};

export function createQuestionsRoutes(deps: {
  conversations: Conversations;
  logger: Logger;
}) {
  return new Hono()
    .get(
      "/questions",
      validatePageWith(deps.logger),
      describeRoute({
        operationId: "getQuestions",
        summary: "待っている質問の一覧。",
        tags: ["questions"],
        description: operationDescription("getQuestions"),
        responses: getQuestionsResponses,
      }),
      async (c): Promise<ResponsesOf<typeof getQuestionsResponses>> =>
        c.json(
          paginate(await deps.conversations.questions(), c.req.valid("query")),
          200,
        ),
    )
    .post(
      "/questions/:id/answer",
      validateQuestionId(deps.logger),
      requireJson,
      validateAnswerBody(deps.logger),
      describeRoute({
        operationId: "postQuestionsIdAnswer",
        summary: "質問への答え。",
        tags: ["questions"],
        description: operationDescription("postQuestionsIdAnswer"),
        requestBody: body(requestPostQuestionsIdAnswerSchema, {
          reply: ex(RequestPostQuestionsIdAnswer_reply),
          replyMultiSelect: ex(RequestPostQuestionsIdAnswer_replyMultiSelect),
          replyText: ex(RequestPostQuestionsIdAnswer_replyText),
          decline: ex(RequestPostQuestionsIdAnswer_decline),
          declineWithComment: ex(
            RequestPostQuestionsIdAnswer_declineWithComment,
          ),
        }),
        responses: postQuestionsIdAnswerResponses,
      }),
      async (
        c,
      ): Promise<ResponsesOf<typeof postQuestionsIdAnswerResponses>> => {
        const { id } = c.req.valid("param");
        const result = await deps.conversations.answerQuestion(
          id,
          c.req.valid("json"),
        );
        switch (result.status) {
          case "notFound":
            return problem(c, 404, ResponseFailure_questionNotFound.detail);
          case "invalid":
            return problem(c, 400, INVALID_REPLY_DETAIL[result.reason]);
          case "answered":
            return c.body(null, 204);
        }
      },
    );
}
