// OpenAPI の定義に載せる例。型は schema から付く。
import type * as v from "valibot";
import type { requestPutConversationsIdSchema } from "../schemas/RequestPutConversationsId.ts";

export const RequestPutConversationsId_default = {
  config: {
    model: "opus",
    effort: "high",
  },
} satisfies v.InferInput<typeof requestPutConversationsIdSchema>;
export const RequestPutConversationsId_systemPrompt = {
  config: {
    model: "opus",
    effort: "high",
    systemPrompt: "回答は日本語で、結論から先に書く。",
    permissionMode: "acceptEdits",
  },
} satisfies v.InferInput<typeof requestPutConversationsIdSchema>;
