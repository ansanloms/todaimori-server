// OpenAPI の定義に載せる例。型は schema から付く。
import type * as v from "valibot";
import type { responsePutConversationsIdSchema } from "../schemas/ResponsePutConversationsId.ts";

export const ResponsePutConversationsId_default = {
  id: "c-0001",
  config: {
    model: "opus",
    effort: "high",
  },
} satisfies v.InferOutput<typeof responsePutConversationsIdSchema>;
export const ResponsePutConversationsId_systemPrompt = {
  id: "c-0001",
  config: {
    model: "opus",
    effort: "high",
    systemPrompt: "回答は日本語で、結論から先に書く。",
    permissionMode: "acceptEdits",
  },
} satisfies v.InferOutput<typeof responsePutConversationsIdSchema>;
