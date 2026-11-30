import { Hono } from "hono";
import { describeRoute, validator } from "hono-openapi";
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
  ResponseFailure_questionLabelUnknown,
  ResponseFailure_questionNotFound,
  ResponseFailure_questionSelectionInvalid,
} from "../examples/ResponseFailure.ts";
import { ResponseGetQuestions_default } from "../examples/ResponseGetQuestions.ts";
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
export function createQuestionsRoutes() {
  return new Hono()

    .get(
      "/questions",
      notImplemented,
      describeRoute({
        operationId: "getQuestions",
        summary: "待っている質問の一覧。",
        tags: ["questions"],
        description: operationDescription("getQuestions"),
        responses: {
          200: json("処理に成功した場合。", responseGetQuestionsSchema, {
            default: ex(ResponseGetQuestions_default),
          }),
          500: r500,
        },
      }),
    )

    .post(
      "/questions/:id/answer",
      notImplemented,
      validator("param", questionIdSchema),
      validator("json", requestPostQuestionsIdAnswerSchema),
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
        responses: {
          204: empty("答えを受け付けた場合。"),
          400: problem(
            "body が JSON として読めない場合と、Content-Type が `application/json` でない場合と、body が不正な場合。`reply` に `answers` が無い場合。`answers` の個数が `questions` と違う場合。その質問の `options` に無い `label` を選んだ場合。`multiSelect` が `false` の質問に 2 つ以上の `labels` を選んだ場合や `labels` と `text` の両方を付けた場合。`decline` に `answers` を付けた場合。`reply` に `comment` を付けた場合。",
            {
              questionAnswersMissing: ex(
                ResponseFailure_questionAnswersMissing,
              ),
              questionAnswersCountMismatch: ex(
                ResponseFailure_questionAnswersCountMismatch,
              ),
              questionLabelUnknown: ex(ResponseFailure_questionLabelUnknown),
              questionSelectionInvalid: ex(
                ResponseFailure_questionSelectionInvalid,
              ),
              questionAnswersNotAllowed: ex(
                ResponseFailure_questionAnswersNotAllowed,
              ),
              questionCommentNotAllowed: ex(
                ResponseFailure_questionCommentNotAllowed,
              ),
              invalidJson,
            },
          ),
          404: problem(
            "質問が存在しない場合。答えが出た質問、期限が過ぎた質問、打ち切られた質問も含む。body が JSON として読めない場合と Content-Type が `application/json` でない場合と body の形が不正な場合は、質問が存在しなくても 400 を返す。",
            { questionNotFound: ex(ResponseFailure_questionNotFound) },
          ),
          500: r500,
        },
      }),
    );
}
