// docs/api/examples の例を TypeScript に写したもの。型は schema から付く。
import type * as v from "valibot";
import type { responsePutSchedulersIdSchema } from "../schemas/ResponsePutSchedulersId.ts";

export const ResponsePutSchedulersId_default = {
  id: "discord:morning-brief",
  input: "今日の予定を教えてほしい。",
  schedule: "0 8 * * *",
  once: false,
} satisfies v.InferOutput<typeof responsePutSchedulersIdSchema>;
