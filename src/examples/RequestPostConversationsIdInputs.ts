// OpenAPI の定義に載せる例。型は schema から付く。
import type * as v from "valibot";
import type { requestPostConversationsIdInputsSchema } from "../schemas/RequestPostConversationsIdInputs.ts";

export const RequestPostConversationsIdInputs_default = {
  text: "宿まであと何 km か教えてほしい。",
} satisfies v.InferInput<typeof requestPostConversationsIdInputsSchema>;

export const RequestPostConversationsIdInputs_withFiles = {
  text: "この地図の宿までの道のりを教えてほしい。",
  files: [{ mediaType: "image/png", data: "iVBORw0KGgoAAAANSUhEUg==" }],
} satisfies v.InferInput<typeof requestPostConversationsIdInputsSchema>;

export const RequestPostConversationsIdInputs_withCorrelationId = {
  text: "宿まであと何 km か教えてほしい。",
  correlationId: "msg-1042",
} satisfies v.InferInput<typeof requestPostConversationsIdInputsSchema>;

export const RequestPostConversationsIdInputs_withSynthetic = {
  text: "定刻になった。今日の行程を確認して。",
  synthetic: true,
} satisfies v.InferInput<typeof requestPostConversationsIdInputsSchema>;
