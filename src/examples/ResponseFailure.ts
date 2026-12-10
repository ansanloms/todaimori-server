// OpenAPI の定義に載せる例。型は schema から付く。
import type * as v from "valibot";
import type { responseFailureSchema } from "../schemas/ResponseFailure.ts";

export const ResponseFailure_approvalCommentNotAllowed = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "comment は answer が deny のときだけ付けられる。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_approvalInvalidAnswer = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "answer は allow・allowAlways・deny のいずれかで指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_approvalNotFound = {
  type: "about:blank",
  title: "Not Found",
  status: 404,
  detail:
    "指定した承認が存在しない。答えが出た承認、期限が過ぎた承認、打ち切られた承認は消える。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_approvalRulesMissing = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "この承認は規則を持たないので、allowAlways では答えられない。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_conversationInvalidConfig = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "config に受け付けられない値または項目がある。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_conversationInvalidInputFiles = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail:
    "files は mediaType と data を文字列で持つ要素の配列で指定する。どちらも 1 文字以上にする。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_conversationInvalidInputCorrelationId = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "correlationId は文字列で指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_conversationInvalidInputSynthetic = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "synthetic は真偽値で指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_conversationInvalidInputText = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "text は 1 文字以上の空白以外の文字を含む文字列で指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_conversationNotFound = {
  type: "about:blank",
  title: "Not Found",
  status: 404,
  detail: "指定した会話が存在しない。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_default = {
  type: "about:blank",
  title: "Internal Server Error",
  status: 500,
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_invalidId = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail:
    "id は英数字で始まり、英数字と . _ : - だけを含む 128 文字以内の文字列で指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_invalidJson = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_invalidQuery = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "limit と offset は 0 以上の整数で指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_payloadTooLarge = {
  type: "about:blank",
  title: "Payload Too Large",
  status: 413,
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_questionAnswersCountMismatch = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "answers の個数が questions と違う。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_questionAnswersMissing = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "reply には answers を付ける。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_questionAnswersNotAllowed = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "answers は answer が reply のときだけ付けられる。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_questionCommentNotAllowed = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "comment は answer が decline のときだけ付けられる。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_questionInvalidAnswer = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "answer は reply・decline のいずれかで指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_questionLabelUnknown = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "選んだ label が、その質問の options に無い。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_questionNotFound = {
  type: "about:blank",
  title: "Not Found",
  status: 404,
  detail:
    "指定した質問が存在しない。答えが出た質問、期限が過ぎた質問、打ち切られた質問は消える。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_questionSelectionInvalid = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail:
    "multiSelect が false の質問には、labels を 1 つだけか text だけを指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_schedulerInvalidBody = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "body が定義に合わない。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_schedulerInvalidSchedule = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "schedule は cron の書式 (分・時・日・月・曜日の 5 欄) で指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_schedulerNotFound = {
  type: "about:blank",
  title: "Not Found",
  status: 404,
  detail: "指定した定期実行が存在しない。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
export const ResponseFailure_serverClosing = {
  type: "about:blank",
  title: "Service Unavailable",
  status: 503,
  detail: "server が止まる途中である。",
} satisfies v.InferOutput<typeof responseFailureSchema>;
