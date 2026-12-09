// OpenAPI の定義に載せる例。型は schema から付く。
import type * as v from "valibot";
import type { requestPostConversationsIdMessagesSchema } from "../schemas/RequestPostConversationsIdMessages.ts";

export const RequestPostConversationsIdMessages_default = {
  text: "宿に着いたら声をかけてほしい。",
} satisfies v.InferInput<typeof requestPostConversationsIdMessagesSchema>;
