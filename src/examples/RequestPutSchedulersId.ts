// docs/api/examples の例を TypeScript に写したもの。型は schema から付く。
import type * as v from "valibot";
import type { requestPutSchedulersIdSchema } from "../schemas/RequestPutSchedulersId.ts";

export const RequestPutSchedulersId_default = {
  input: "今日の予定を教えてほしい。",
  schedule: "0 8 * * *",
  once: false,
} satisfies v.InferInput<typeof requestPutSchedulersIdSchema>;
