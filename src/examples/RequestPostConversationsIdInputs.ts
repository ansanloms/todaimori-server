// docs/api/examples の例を TypeScript に写したもの。型は schema から付く。
import type * as v from "valibot";
import type { requestPostConversationsIdInputsSchema } from "../schemas/RequestPostConversationsIdInputs.ts";

export const RequestPostConversationsIdInputs_default = {
  text: "宿まであと何 km か教えてほしい。",
} satisfies v.InferInput<typeof requestPostConversationsIdInputsSchema>;
