// docs/api/examples の例を TypeScript に写したもの。型は schema から付く。
import type * as v from "valibot";
import type { requestPostApprovalsIdAnswerSchema } from "../schemas/RequestPostApprovalsIdAnswer.ts";

export const RequestPostApprovalsIdAnswer_allow = {
  answer: "allow",
} satisfies v.InferInput<typeof requestPostApprovalsIdAnswerSchema>;
export const RequestPostApprovalsIdAnswer_allowAlways = {
  answer: "allowAlways",
} satisfies v.InferInput<typeof requestPostApprovalsIdAnswerSchema>;
export const RequestPostApprovalsIdAnswer_deny = {
  answer: "deny",
} satisfies v.InferInput<typeof requestPostApprovalsIdAnswerSchema>;
export const RequestPostApprovalsIdAnswer_denyWithComment = {
  answer: "deny",
  comment: "dist は消さずに、ビルドだけ実行してくれ。",
} satisfies v.InferInput<typeof requestPostApprovalsIdAnswerSchema>;
