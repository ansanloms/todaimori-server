// OpenAPI の定義に載せる例。型は schema から付く。
import type * as v from "valibot";
import type { responseGetConversationsIdSchema } from "../schemas/ResponseGetConversationsId.ts";

export const ResponseGetConversationsId_default = {
  id: "c-0001",
  config: {
    model: "opus",
    effort: "high",
  },
} satisfies v.InferOutput<typeof responseGetConversationsIdSchema>;
